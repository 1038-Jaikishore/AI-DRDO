from flask import Flask, request, jsonify, send_from_directory, Response
from flask_cors import CORS
import os
import uuid
import json
import csv
import io
from datetime import datetime
from werkzeug.utils import secure_filename
import magic
from PIL import Image
import sqlite3
from ocr_engine import ocr_engine, text_normalizer
from verification_engine import verification_engine
import numpy as np

app = Flask(__name__)
CORS(app)

# Configuration
UPLOAD_FOLDER = 'uploads'
ALLOWED_EXTENSIONS = {'pdf', 'png', 'jpg', 'jpeg'}
MAX_FILE_SIZE = 10 * 1024 * 1024  # 10MB
DATABASE = 'candidates.db'

# Ensure upload directory exists
os.makedirs(UPLOAD_FOLDER, exist_ok=True)

# Initialize database
def init_db():
    conn = sqlite3.connect(DATABASE)
    cursor = conn.cursor()
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS candidates (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            email TEXT NOT NULL,
            phone TEXT,
            roll_number TEXT,
            aadhar_id TEXT,
            caste TEXT,
            gate_score REAL,
            tenth_mark REAL,
            twelfth_mark REAL,
            pwd_certificate TEXT,
            ews_certificate TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ''')
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS documents (
            id TEXT PRIMARY KEY,
            candidate_id TEXT NOT NULL,
            filename TEXT NOT NULL,
            original_filename TEXT NOT NULL,
            file_type TEXT NOT NULL,
            file_size INTEGER NOT NULL,
            upload_timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            file_path TEXT NOT NULL,
            metadata TEXT,
            ocr_status TEXT DEFAULT 'pending',
            ocr_result TEXT,
            ocr_timestamp TIMESTAMP,
            verification_status TEXT DEFAULT 'pending',
            verification_result TEXT,
            verification_timestamp TIMESTAMP,
            FOREIGN KEY (candidate_id) REFERENCES candidates (id)
        )
    ''')
    conn.commit()
    conn.close()

def allowed_file(filename):
    return '.' in filename and \
           filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

def validate_file(file):
    """Validate uploaded file for security and format"""
    errors = []
    
    # Check file extension
    if not allowed_file(file.filename):
        errors.append(f"File type not allowed. Allowed types: {', '.join(ALLOWED_EXTENSIONS)}")
    
    # Check file size
    file.seek(0, 2)  # Seek to end
    file_size = file.tell()
    file.seek(0)  # Reset to beginning
    
    if file_size > MAX_FILE_SIZE:
        errors.append(f"File too large. Maximum size: {MAX_FILE_SIZE // (1024*1024)}MB")
    
    # Check MIME type for security
    file_content = file.read(1024)
    file.seek(0)  # Reset to beginning
    mime_type = magic.from_buffer(file_content, mime=True)
    
    allowed_mimes = {
        'application/pdf',
        'image/png',
        'image/jpeg',
        'image/jpg'
    }
    
    if mime_type not in allowed_mimes:
        errors.append(f"Invalid file type detected: {mime_type}")
    
    # Additional validation for images
    if mime_type.startswith('image/'):
        try:
            img = Image.open(file)
            img.verify()
            file.seek(0)  # Reset after verification
        except Exception as e:
            errors.append(f"Invalid image file: {str(e)}")
    
    return errors

def process_document_ocr(document_id, file_path, file_type, candidate_id):
    """Process document with OCR"""
    try:
        # Update status to processing
        conn = sqlite3.connect(DATABASE)
        cursor = conn.cursor()
        cursor.execute('''
            UPDATE documents 
            SET ocr_status = 'processing', ocr_timestamp = CURRENT_TIMESTAMP
            WHERE id = ?
        ''', (document_id,))
        conn.commit()
        conn.close()
        
        # Process based on file type
        if file_type.lower() in ['png', 'jpg', 'jpeg']:
            # Image OCR
            ocr_result = ocr_engine.extract_text(file_path)
        elif file_type.lower() == 'pdf':
            # PDF OCR
            ocr_result = ocr_engine.extract_text_from_pdf(file_path)
        else:
            ocr_result = {
                'success': False,
                'error': f'Unsupported file type: {file_type}',
                'timestamp': datetime.now().isoformat()
            }
        
        # Enhance OCR result with OpenAI if successful
        if ocr_result.get('success', False):
            # Determine document type for better analysis
            document_type = "aadhar" if "aadhar" in file_path.lower() else "general"
            
            # Debug: Check if method exists and log file path
            print(f"🔍 DEBUG: file_path = {file_path}")
            print(f"🔍 DEBUG: document_type = {document_type}")
            print(f"🔍 DEBUG: ocr_result success = {ocr_result.get('success')}")
            
            if hasattr(ocr_engine, 'enhance_with_openai'):
                print(f"✅ enhance_with_openai method found in backend!")
                # Enhance with OpenAI
                ocr_result = ocr_engine.enhance_with_openai(ocr_result, document_type)
                print(f"✅ OpenAI enhancement completed!")
            else:
                print(f"❌ enhance_with_openai method NOT found in backend!")
                print(f"Available methods: {[m for m in dir(ocr_engine) if not m.startswith('_')]}")
        
        # Update database with OCR result
        conn = sqlite3.connect(DATABASE)
        cursor = conn.cursor()
        
        # Convert numpy types to Python types for JSON serialization
        def convert_numpy_types(obj):
            if isinstance(obj, np.integer):
                return int(obj)
            elif isinstance(obj, np.floating):
                return float(obj)
            elif isinstance(obj, np.ndarray):
                return obj.tolist()
            return obj
        
        # Clean OCR result for JSON serialization
        clean_ocr_result = json.loads(json.dumps(ocr_result, default=convert_numpy_types))
        
        cursor.execute('''
            UPDATE documents 
            SET ocr_status = ?, ocr_result = ?, ocr_timestamp = CURRENT_TIMESTAMP
            WHERE id = ?
        ''', (
            'completed' if ocr_result['success'] else 'failed',
            json.dumps(clean_ocr_result),
            document_id
        ))
        conn.commit()
        conn.close()
        
        print(f"OCR processing completed for {document_id}: {ocr_result['success']}")
        
        # Start verification process if OCR was successful
        if ocr_result['success']:
            try:
                process_document_verification(document_id, candidate_id)
            except Exception as e:
                print(f"Verification processing failed for {document_id}: {e}")
        
    except Exception as e:
        # Update status to failed
        conn = sqlite3.connect(DATABASE)
        cursor = conn.cursor()
        error_result = {'success': False, 'error': str(e)}
        cursor.execute('''
            UPDATE documents 
            SET ocr_status = 'failed', ocr_result = ?, ocr_timestamp = CURRENT_TIMESTAMP
            WHERE id = ?
        ''', (json.dumps(error_result), document_id))
        conn.commit()
        conn.close()
        
        print(f"OCR processing failed for {document_id}: {e}")

def process_document_verification(document_id, candidate_id):
    """Process document verification after OCR completion"""
    try:
        # Get candidate data
        conn = sqlite3.connect(DATABASE)
        cursor = conn.cursor()
        cursor.execute('SELECT name, email, phone, roll_number, aadhar_id, caste, gate_score, tenth_mark, twelfth_mark, pwd_certificate, ews_certificate FROM candidates WHERE id = ?', (candidate_id,))
        candidate = cursor.fetchone()
        
        if not candidate:
            conn.close()
            print(f"Candidate not found for verification: {candidate_id}")
            return
        
        # Get OCR result
        cursor.execute('SELECT ocr_result FROM documents WHERE id = ?', (document_id,))
        ocr_result = cursor.fetchone()
        
        if not ocr_result or not ocr_result[0]:
            conn.close()
            print(f"No OCR result found for verification: {document_id}")
            return
        
        conn.close()
        
        # Update verification status to processing
        conn = sqlite3.connect(DATABASE)
        cursor = conn.cursor()
        cursor.execute('''
            UPDATE documents 
            SET verification_status = 'processing', verification_timestamp = CURRENT_TIMESTAMP
            WHERE id = ?
        ''', (document_id,))
        conn.commit()
        conn.close()
        
        # Prepare candidate data for verification
        candidate_data = {
            'name': candidate[0],
            'email': candidate[1],
            'phone': candidate[2],
            'roll_number': candidate[3],
            'aadhar_id': candidate[4],
            'caste': candidate[5],
            'gate_score': candidate[6],
            'tenth_mark': candidate[7],
            'twelfth_mark': candidate[8],
            'pwd_certificate': candidate[9],
            'ews_certificate': candidate[10]
        }
        
        # Parse OCR result
        ocr_data = json.loads(ocr_result[0])
        
        # Run verification
        verification_result = verification_engine.verify_document(candidate_data, ocr_data)
        
        # Update database with verification result
        conn = sqlite3.connect(DATABASE)
        cursor = conn.cursor()
        cursor.execute('''
            UPDATE documents 
            SET verification_status = 'completed', 
                verification_result = ?, 
                verification_timestamp = CURRENT_TIMESTAMP
            WHERE id = ?
        ''', (json.dumps(verification_result), document_id))
        conn.commit()
        conn.close()
        
        print(f"Verification completed for {document_id}: {verification_result['overall_status']}")
        
    except Exception as e:
        # Update verification status to failed
        conn = sqlite3.connect(DATABASE)
        cursor = conn.cursor()
        cursor.execute('''
            UPDATE documents 
            SET verification_status = 'failed', 
                verification_result = ?, 
                verification_timestamp = CURRENT_TIMESTAMP
            WHERE id = ?
        ''', (json.dumps({'error': str(e), 'status': 'failed'}), document_id))
        conn.commit()
        conn.close()
        
        print(f"Verification failed for {document_id}: {e}")

@app.route('/api/health', methods=['GET'])
def health_check():
    return jsonify({"status": "healthy", "service": "AI-Powered DRDO IDP"})

@app.route('/api/candidates', methods=['POST'])
def create_candidate():
    """Create a new candidate profile"""
    try:
        data = request.get_json()
        
        # Validate required fields
        required_fields = ['name', 'email']
        for field in required_fields:
            if field not in data or not data[field]:
                return jsonify({"error": f"Missing required field: {field}"}), 400
        
        # Generate unique candidate ID
        candidate_id = str(uuid.uuid4())
        
        # Store candidate in database
        conn = sqlite3.connect(DATABASE)
        cursor = conn.cursor()
        cursor.execute('''
            INSERT INTO candidates (id, name, email, phone, roll_number, aadhar_id, caste, 
                                  gate_score, tenth_mark, twelfth_mark, pwd_certificate, ews_certificate)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ''', (
            candidate_id,
            data['name'],
            data['email'],
            data.get('phone', ''),
            data.get('roll_number', ''),
            data.get('aadhar_id', ''),
            data.get('caste', ''),
            data.get('gate_score', ''),
            data.get('tenth_mark', ''),
            data.get('twelfth_mark', ''),
            data.get('pwd_certificate', False),
            data.get('ews_certificate', False)
        ))
        conn.commit()
        conn.close()
        
        return jsonify({
            "candidate_id": candidate_id,
            "message": "Candidate created successfully"
        }), 201
        
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/candidates/<candidate_id>/documents', methods=['POST'])
def upload_document(candidate_id):
    """Upload document for a specific candidate"""
    try:
        # Check if candidate exists
        conn = sqlite3.connect(DATABASE)
        cursor = conn.cursor()
        cursor.execute('SELECT id FROM candidates WHERE id = ?', (candidate_id,))
        if not cursor.fetchone():
            conn.close()
            return jsonify({"error": "Candidate not found"}), 404
        conn.close()
        
        if 'file' not in request.files:
            return jsonify({"error": "No file provided"}), 400
        
        file = request.files['file']
        if file.filename == '':
            return jsonify({"error": "No file selected"}), 400
        
        # Validate file
        validation_errors = validate_file(file)
        if validation_errors:
            return jsonify({"errors": validation_errors}), 400
        
        # Generate unique filename
        file_extension = file.filename.rsplit('.', 1)[1].lower()
        unique_filename = f"{candidate_id}_{uuid.uuid4()}.{file_extension}"
        secure_name = secure_filename(unique_filename)
        file_path = os.path.join(UPLOAD_FOLDER, secure_name)
        
        # Save file
        file.save(file_path)
        
        # Get file metadata
        file.seek(0, 2)
        file_size = file.tell()
        file.seek(0)
        
        # Store document metadata in database
        document_id = str(uuid.uuid4())
        conn = sqlite3.connect(DATABASE)
        cursor = conn.cursor()
        cursor.execute('''
            INSERT INTO documents (id, candidate_id, filename, original_filename, 
                                 file_type, file_size, file_path, metadata)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ''', (
            document_id,
            candidate_id,
            secure_name,
            file.filename,
            file_extension,
            file_size,
            file_path,
            json.dumps({
                "upload_timestamp": datetime.now().isoformat(),
                "file_type": file_extension,
                "original_name": file.filename
            })
        ))
        conn.commit()
        conn.close()
        
        # Start OCR processing in background
        try:
            process_document_ocr(document_id, file_path, file_extension, candidate_id)
        except Exception as e:
            print(f"OCR processing failed for {document_id}: {e}")
        
        return jsonify({
            "document_id": document_id,
            "filename": secure_name,
            "original_filename": file.filename,
            "file_size": file_size,
            "message": "Document uploaded successfully"
        }), 201
        
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/candidates/<candidate_id>', methods=['GET'])
def get_candidate(candidate_id):
    """Get candidate information with documents"""
    try:
        conn = sqlite3.connect(DATABASE)
        cursor = conn.cursor()
        
        # Get candidate info
        cursor.execute('SELECT * FROM candidates WHERE id = ?', (candidate_id,))
        candidate = cursor.fetchone()
        
        if not candidate:
            conn.close()
            return jsonify({"error": "Candidate not found"}), 404
        
        # Get documents
        cursor.execute('SELECT * FROM documents WHERE candidate_id = ?', (candidate_id,))
        documents = cursor.fetchall()
        
        conn.close()
        
        # Format response - handle both old and new schema
        if len(candidate) >= 14:  # New schema with all fields
            candidate_data = {
                "id": candidate[0],
                "name": candidate[1],
                "email": candidate[2],
                "phone": candidate[3],
                "roll_number": candidate[4],
                "created_at": candidate[5],
                "updated_at": candidate[6],
                "aadhar_id": candidate[7],
                "caste": candidate[8],
                "gate_score": candidate[9],
                "tenth_mark": candidate[10],
                "twelfth_mark": candidate[11],
                "pwd_certificate": candidate[12],
                "ews_certificate": candidate[13],
                "documents": []
            }
        else:  # Old schema
            candidate_data = {
                "id": candidate[0],
                "name": candidate[1],
                "email": candidate[2],
                "phone": candidate[3],
                "roll_number": candidate[4],
                "aadhar_id": '',
                "caste": '',
                "gate_score": '',
                "tenth_mark": '',
                "twelfth_mark": '',
                "pwd_certificate": False,
                "ews_certificate": False,
                "created_at": candidate[5],
                "updated_at": candidate[6],
                "documents": []
            }
        
        for doc in documents:
            candidate_data["documents"].append({
                "id": doc[0],
                "filename": doc[2],
                "original_filename": doc[3],
                "file_type": doc[4],
                "file_size": doc[5],
                "upload_timestamp": doc[6],
                "metadata": json.loads(doc[8]) if doc[8] else {}
            })
        
        return jsonify(candidate_data), 200
        
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/candidates', methods=['GET'])
def list_candidates():
    """List all candidates with their document counts"""
    try:
        conn = sqlite3.connect(DATABASE)
        cursor = conn.cursor()
        
        cursor.execute('''
            SELECT c.*, COUNT(d.id) as document_count
            FROM candidates c
            LEFT JOIN documents d ON c.id = d.candidate_id
            GROUP BY c.id
            ORDER BY c.created_at DESC
        ''')
        
        candidates = cursor.fetchall()
        conn.close()
        
        result = []
        for candidate in candidates:
            if len(candidate) >= 15:  # New schema with all fields
                result.append({
                    "id": candidate[0],
                    "name": candidate[1],
                    "email": candidate[2],
                    "phone": candidate[3],
                    "roll_number": candidate[4],
                    "created_at": candidate[5],
                    "updated_at": candidate[6],
                    "aadhar_id": candidate[7],
                    "caste": candidate[8],
                    "gate_score": candidate[9],
                    "tenth_mark": candidate[10],
                    "twelfth_mark": candidate[11],
                    "pwd_certificate": candidate[12],
                    "ews_certificate": candidate[13],
                    "document_count": candidate[14]
                })
            else:  # Old schema
                result.append({
                    "id": candidate[0],
                    "name": candidate[1],
                    "email": candidate[2],
                    "phone": candidate[3],
                    "roll_number": candidate[4],
                    "aadhar_id": '',
                    "caste": '',
                    "gate_score": '',
                    "tenth_mark": '',
                    "twelfth_mark": '',
                    "pwd_certificate": False,
                    "ews_certificate": False,
                    "created_at": candidate[5],
                    "updated_at": candidate[6],
                    "document_count": candidate[7]
                })
        
        return jsonify(result), 200
        
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/documents/<document_id>', methods=['GET'])
def get_document(document_id):
    """Get document information"""
    try:
        conn = sqlite3.connect(DATABASE)
        cursor = conn.cursor()
        
        cursor.execute('SELECT * FROM documents WHERE id = ?', (document_id,))
        document = cursor.fetchone()
        
        if not document:
            conn.close()
            return jsonify({"error": "Document not found"}), 404
        
        conn.close()
        
        return jsonify({
            "id": document[0],
            "candidate_id": document[1],
            "filename": document[2],
            "original_filename": document[3],
            "file_type": document[4],
            "file_size": document[5],
            "upload_timestamp": document[6],
            "file_path": document[7],
            "metadata": json.loads(document[8]) if document[8] else {},
            "ocr_status": document[9] if len(document) > 9 else 'pending',
            "ocr_result": json.loads(document[10]) if len(document) > 10 and document[10] else None,
            "ocr_timestamp": document[11] if len(document) > 11 else None
        }), 200
        
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/documents/<document_id>/ocr', methods=['GET'])
def get_document_ocr(document_id):
    """Get OCR results for a specific document"""
    try:
        conn = sqlite3.connect(DATABASE)
        cursor = conn.cursor()
        
        cursor.execute('SELECT ocr_status, ocr_result, ocr_timestamp FROM documents WHERE id = ?', (document_id,))
        result = cursor.fetchone()
        
        if not result:
            conn.close()
            return jsonify({"error": "Document not found"}), 404
        
        conn.close()
        
        ocr_status, ocr_result, ocr_timestamp = result
        
        response_data = {
            "document_id": document_id,
            "ocr_status": ocr_status,
            "ocr_timestamp": ocr_timestamp
        }
        
        if ocr_result:
            response_data["ocr_result"] = json.loads(ocr_result)
        else:
            response_data["ocr_result"] = None
        
        return jsonify(response_data), 200
        
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/documents/<document_id>/ocr', methods=['POST'])
def reprocess_document_ocr(document_id):
    """Reprocess document with OCR"""
    try:
        conn = sqlite3.connect(DATABASE)
        cursor = conn.cursor()
        
        cursor.execute('SELECT file_path, file_type, candidate_id FROM documents WHERE id = ?', (document_id,))
        result = cursor.fetchone()
        
        if not result:
            conn.close()
            return jsonify({"error": "Document not found"}), 404
        
        file_path, file_type, candidate_id = result
        conn.close()
        
        # Process OCR
        process_document_ocr(document_id, file_path, file_type, candidate_id)
        
        return jsonify({
            "message": "OCR reprocessing started",
            "document_id": document_id
        }), 202
        
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/candidates/<candidate_id>/ocr-summary', methods=['GET'])
def get_candidate_ocr_summary(candidate_id):
    """Get OCR summary for all documents of a candidate"""
    try:
        conn = sqlite3.connect(DATABASE)
        cursor = conn.cursor()
        
        # Get candidate info
        cursor.execute('SELECT name, email FROM candidates WHERE id = ?', (candidate_id,))
        candidate = cursor.fetchone()
        
        if not candidate:
            conn.close()
            return jsonify({"error": "Candidate not found"}), 404
        
        # Get documents with OCR status
        cursor.execute('''
            SELECT id, original_filename, file_type, ocr_status, ocr_result, ocr_timestamp
            FROM documents 
            WHERE candidate_id = ?
            ORDER BY upload_timestamp DESC
        ''', (candidate_id,))
        
        documents = cursor.fetchall()
        conn.close()
        
        # Process OCR results
        ocr_summary = {
            "candidate_id": candidate_id,
            "candidate_name": candidate[0],
            "candidate_email": candidate[1],
            "total_documents": len(documents),
            "ocr_status_counts": {
                "pending": 0,
                "processing": 0,
                "completed": 0,
                "failed": 0
            },
            "documents": []
        }
        
        all_extracted_text = []
        
        for doc in documents:
            doc_id, filename, file_type, ocr_status, ocr_result, ocr_timestamp = doc
            
            ocr_summary["ocr_status_counts"][ocr_status] += 1
            
            doc_info = {
                "document_id": doc_id,
                "filename": filename,
                "file_type": file_type,
                "ocr_status": ocr_status,
                "ocr_timestamp": ocr_timestamp
            }
            
            if ocr_result:
                ocr_data = json.loads(ocr_result)
                doc_info["ocr_result"] = ocr_data
                
                if ocr_data.get('success') and ocr_data.get('full_text'):
                    all_extracted_text.append(ocr_data['full_text'])
            else:
                doc_info["ocr_result"] = None
            
            ocr_summary["documents"].append(doc_info)
        
        # Combine all extracted text
        ocr_summary["combined_text"] = " ".join(all_extracted_text)
        ocr_summary["total_text_length"] = len(ocr_summary["combined_text"])
        
        return jsonify(ocr_summary), 200
        
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/documents/<document_id>/verification', methods=['GET'])
def get_document_verification(document_id):
    """Get verification results for a specific document"""
    try:
        conn = sqlite3.connect(DATABASE)
        cursor = conn.cursor()
        
        cursor.execute('''
            SELECT verification_status, verification_result, verification_timestamp 
            FROM documents WHERE id = ?
        ''', (document_id,))
        result = cursor.fetchone()
        
        if not result:
            conn.close()
            return jsonify({"error": "Document not found"}), 404
        
        conn.close()
        
        verification_status, verification_result, verification_timestamp = result
        
        response_data = {
            "document_id": document_id,
            "verification_status": verification_status,
            "verification_timestamp": verification_timestamp
        }
        
        if verification_result:
            response_data["verification_result"] = json.loads(verification_result)
        else:
            response_data["verification_result"] = None
        
        return jsonify(response_data), 200
        
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/documents/<document_id>/verification', methods=['POST'])
def reprocess_document_verification(document_id):
    """Reprocess document verification"""
    try:
        conn = sqlite3.connect(DATABASE)
        cursor = conn.cursor()
        
        cursor.execute('SELECT candidate_id FROM documents WHERE id = ?', (document_id,))
        result = cursor.fetchone()
        
        if not result:
            conn.close()
            return jsonify({"error": "Document not found"}), 404
        
        candidate_id = result[0]
        conn.close()
        
        # Process verification
        process_document_verification(document_id, candidate_id)
        
        return jsonify({
            "message": "Verification reprocessing started",
            "document_id": document_id
        }), 202
        
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/candidates/<candidate_id>/verification-summary', methods=['GET'])
def get_candidate_verification_summary(candidate_id):
    """Get verification summary for all documents of a candidate"""
    try:
        conn = sqlite3.connect(DATABASE)
        cursor = conn.cursor()
        
        # Get candidate info with all fields
        cursor.execute('''
            SELECT name, email, aadhar_id, phone, roll_number, caste, gate_score, 
                   tenth_mark, twelfth_mark, pwd_certificate, ews_certificate
            FROM candidates WHERE id = ?
        ''', (candidate_id,))
        candidate = cursor.fetchone()
        
        if not candidate:
            conn.close()
            return jsonify({"error": "Candidate not found"}), 404
        
        # Get documents with verification status
        cursor.execute('''
            SELECT id, original_filename, file_type, verification_status, 
                   verification_result, verification_timestamp, ocr_result
            FROM documents 
            WHERE candidate_id = ?
            ORDER BY upload_timestamp DESC
        ''', (candidate_id,))
        
        documents = cursor.fetchall()
        conn.close()
        
        # Process candidate data
        candidate_data = {
            "name": candidate[0],
            "email": candidate[1],
            "aadhar_id": candidate[2],
            "phone": candidate[3],
            "roll_number": candidate[4],
            "caste": candidate[5],
            "gate_score": candidate[6],
            "tenth_mark": candidate[7],
            "twelfth_mark": candidate[8],
            "pwd_certificate": bool(candidate[9]) if candidate[9] is not None else False,
            "ews_certificate": bool(candidate[10]) if candidate[10] is not None else False
        }
        
        # Process verification results
        verification_summary = {
            "candidate_id": candidate_id,
            "candidate_data": candidate_data,
            "total_documents": len(documents),
            "verification_status_counts": {
                "pending": 0,
                "processing": 0,
                "completed": 0,
                "failed": 0
            },
            "verification_results": {
                "verified": 0,
                "partial_match": 0,
                "needs_review": 0,
                "failed": 0
            },
            "fraud_indicators": [],
            "overall_risk_score": 0.0,
            "documents": []
        }
        
        total_confidence = 0
        confidence_count = 0
        fraud_indicators = []
        
        for doc in documents:
            doc_id, filename, file_type, verification_status, verification_result, verification_timestamp, ocr_result = doc
            
            verification_summary["verification_status_counts"][verification_status] += 1
            
            doc_info = {
                "document_id": doc_id,
                "filename": filename,
                "original_filename": filename,
                "file_type": file_type,
                "verification_status": verification_status,
                "verification_timestamp": verification_timestamp
            }
            
            # Process OCR result
            if ocr_result:
                try:
                    ocr_data = json.loads(ocr_result)
                    doc_info["ocr_data"] = {
                        "extracted_text": ocr_data.get('text', ''),
                        "full_text": ocr_data.get('full_text', ''),
                        "confidence": ocr_data.get('confidence', 0),
                        "openai_enhanced": 'openai_analysis' in ocr_data,
                        "extracted_info": ocr_data.get('extracted_info', {})
                    }
                except:
                    doc_info["ocr_data"] = None
            else:
                doc_info["ocr_data"] = None
            
            # Process verification result
            if verification_result:
                verification_data = json.loads(verification_result)
                doc_info["verification_result"] = verification_data
                
                # Count verification results
                if verification_data.get('overall_status'):
                    verification_summary["verification_results"][verification_data['overall_status']] += 1
                
                # Collect fraud indicators
                if verification_data.get('fraud_indicators'):
                    fraud_indicators.extend(verification_data['fraud_indicators'])
                
                # Collect confidence scores
                if verification_data.get('confidence_score'):
                    total_confidence += verification_data['confidence_score']
                    confidence_count += 1
            else:
                doc_info["verification_result"] = None
            
            verification_summary["documents"].append(doc_info)
        
        # Calculate overall confidence score
        if confidence_count > 0:
            avg_confidence = total_confidence / confidence_count
            verification_summary["confidence_score"] = avg_confidence
            verification_summary["overall_risk_score"] = 1.0 - avg_confidence
        else:
            verification_summary["confidence_score"] = 0.0
            verification_summary["overall_risk_score"] = 1.0
        
        # Determine overall status
        if verification_summary["verification_results"]["verified"] > 0:
            verification_summary["overall_status"] = "verified"
        elif verification_summary["verification_results"]["partial_match"] > 0:
            verification_summary["overall_status"] = "partial_match"
        elif verification_summary["verification_results"]["needs_review"] > 0:
            verification_summary["overall_status"] = "needs_review"
        elif verification_summary["verification_results"]["failed"] > 0:
            verification_summary["overall_status"] = "failed"
        else:
            verification_summary["overall_status"] = "pending"
        
        # Process fraud indicators
        verification_summary["fraud_indicators"] = fraud_indicators
        
        return jsonify(verification_summary), 200
        
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/verification/analytics', methods=['GET'])
def get_verification_analytics():
    """Get overall verification analytics across all candidates"""
    try:
        conn = sqlite3.connect(DATABASE)
        cursor = conn.cursor()
        
        # Get verification statistics
        cursor.execute('''
            SELECT 
                verification_status,
                COUNT(*) as count
            FROM documents 
            WHERE verification_status IS NOT NULL
            GROUP BY verification_status
        ''')
        
        status_counts = dict(cursor.fetchall())
        
        # Get verification results statistics
        cursor.execute('''
            SELECT 
                JSON_EXTRACT(verification_result, '$.overall_status') as status,
                COUNT(*) as count
            FROM documents 
            WHERE verification_result IS NOT NULL
            GROUP BY JSON_EXTRACT(verification_result, '$.overall_status')
        ''')
        
        result_counts = {}
        for row in cursor.fetchall():
            status = row[0].strip('"') if row[0] else 'unknown'
            result_counts[status] = row[1]
        
        # Get fraud indicators count (simplified for SQLite)
        cursor.execute('''
            SELECT COUNT(*) 
            FROM documents 
            WHERE verification_result IS NOT NULL 
            AND verification_result LIKE '%fraud_indicators%'
            AND verification_result NOT LIKE '%"fraud_indicators": []%'
        ''')
        
        fraud_documents = cursor.fetchone()[0]
        
        # Get average confidence score
        cursor.execute('''
            SELECT AVG(JSON_EXTRACT(verification_result, '$.confidence_score'))
            FROM documents 
            WHERE verification_result IS NOT NULL
            AND JSON_EXTRACT(verification_result, '$.confidence_score') IS NOT NULL
        ''')
        
        avg_confidence = cursor.fetchone()[0] or 0.0
        
        conn.close()
        
        analytics = {
            "total_documents": sum(status_counts.values()),
            "verification_status_counts": status_counts,
            "verification_result_counts": result_counts,
            "documents_with_fraud_indicators": fraud_documents,
            "average_confidence_score": float(avg_confidence),
            "fraud_detection_rate": fraud_documents / max(sum(status_counts.values()), 1),
            "timestamp": datetime.now().isoformat()
        }
        
        return jsonify(analytics), 200
        
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/candidates/export', methods=['POST'])
def export_candidates():
    """Export candidates data to CSV format"""
    try:
        data = request.get_json()
        candidate_ids = data.get('candidates', [])
        export_format = data.get('format', 'csv')
        
        conn = sqlite3.connect(DATABASE)
        cursor = conn.cursor()
        
        if candidate_ids:
            placeholders = ','.join(['?' for _ in candidate_ids])
            query = f'''
                SELECT 
                    c.id, c.name, c.email, c.phone, c.roll_number, c.created_at,
                    COUNT(d.id) as document_count,
                    GROUP_CONCAT(d.original_filename) as documents,
                    AVG(CASE WHEN d.verification_status = 'completed' THEN 1 ELSE 0 END) as verification_rate
                FROM candidates c
                LEFT JOIN documents d ON c.id = d.candidate_id
                WHERE c.id IN ({placeholders})
                GROUP BY c.id, c.name, c.email, c.phone, c.roll_number, c.created_at
            '''
            cursor.execute(query, candidate_ids)
        else:
            query = '''
                SELECT 
                    c.id, c.name, c.email, c.phone, c.roll_number, c.created_at,
                    COUNT(d.id) as document_count,
                    GROUP_CONCAT(d.original_filename) as documents,
                    AVG(CASE WHEN d.verification_status = 'completed' THEN 1 ELSE 0 END) as verification_rate
                FROM candidates c
                LEFT JOIN documents d ON c.id = d.candidate_id
                GROUP BY c.id, c.name, c.email, c.phone, c.roll_number, c.created_at
            '''
            cursor.execute(query)
        
        candidates = cursor.fetchall()
        conn.close()
        
        if export_format == 'csv':
            output = io.StringIO()
            writer = csv.writer(output)
            
            # Write header
            writer.writerow([
                'ID', 'Name', 'Email', 'Phone', 'Roll Number', 'Created At',
                'Document Count', 'Documents', 'Verification Rate'
            ])
            
            # Write data
            for candidate in candidates:
                writer.writerow([
                    candidate[0],  # id
                    candidate[1],  # name
                    candidate[2],  # email
                    candidate[3] or '',  # phone
                    candidate[4] or '',  # roll_number
                    candidate[5],  # created_at
                    candidate[6],  # document_count
                    candidate[7] or '',  # documents
                    f"{(candidate[8] or 0) * 100:.1f}%"  # verification_rate
                ])
            
            output.seek(0)
            return Response(
                output.getvalue(),
                mimetype='text/csv',
                headers={'Content-Disposition': 'attachment; filename=candidates_export.csv'}
            )
        
        return jsonify({"error": "Unsupported format"}), 400
        
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/analytics/export', methods=['POST'])
def export_analytics():
    """Export system analytics to CSV format"""
    try:
        data = request.get_json()
        export_format = data.get('format', 'csv')
        
        conn = sqlite3.connect(DATABASE)
        cursor = conn.cursor()
        
        # Get verification analytics
        cursor.execute('''
            SELECT 
                COUNT(*) as total_documents,
                AVG(CASE WHEN verification_status = 'completed' THEN 1 ELSE 0 END) as verification_success_rate,
                AVG(CASE WHEN verification_result LIKE '%fraud_indicators%' AND verification_result NOT LIKE '%"fraud_indicators": []%' THEN 1 ELSE 0 END) as fraud_detection_rate,
                AVG(CASE WHEN verification_result IS NOT NULL THEN CAST(JSON_EXTRACT(verification_result, '$.confidence_score') AS REAL) ELSE NULL END) as average_confidence_score
            FROM documents
            WHERE verification_result IS NOT NULL
        ''')
        
        analytics = cursor.fetchone()
        
        # Get status breakdown
        cursor.execute('''
            SELECT 
                verification_status,
                COUNT(*) as count
            FROM documents
            WHERE verification_status IS NOT NULL
            GROUP BY verification_status
        ''')
        
        status_breakdown = cursor.fetchall()
        
        conn.close()
        
        if export_format == 'csv':
            output = io.StringIO()
            writer = csv.writer(output)
            
            # Write analytics summary
            writer.writerow(['Metric', 'Value'])
            writer.writerow(['Total Documents', analytics[0] or 0])
            writer.writerow(['Verification Success Rate', f"{(analytics[1] or 0) * 100:.1f}%"])
            writer.writerow(['Fraud Detection Rate', f"{(analytics[2] or 0) * 100:.1f}%"])
            writer.writerow(['Average Confidence Score', f"{(analytics[3] or 0) * 100:.1f}%"])
            writer.writerow([])
            
            # Write status breakdown
            writer.writerow(['Status', 'Count'])
            for status, count in status_breakdown:
                writer.writerow([status or 'Unknown', count])
            
            output.seek(0)
            return Response(
                output.getvalue(),
                mimetype='text/csv',
                headers={'Content-Disposition': 'attachment; filename=analytics_export.csv'}
            )
        
        return jsonify({"error": "Unsupported format"}), 400
        
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/candidates/bulk-action', methods=['POST'])
def bulk_action():
    """Perform bulk actions on selected candidates"""
    try:
        data = request.get_json()
        candidate_ids = data.get('candidates', [])
        action = data.get('action', '')
        
        if not candidate_ids or not action:
            return jsonify({"error": "Missing candidates or action"}), 400
        
        conn = sqlite3.connect(DATABASE)
        cursor = conn.cursor()
        
        if action == 'approve':
            # Update verification status to approved
            placeholders = ','.join(['?' for _ in candidate_ids])
            cursor.execute(f'''
                UPDATE documents 
                SET verification_status = 'approved'
                WHERE candidate_id IN ({placeholders})
            ''', candidate_ids)
            
        elif action == 'reject':
            # Update verification status to rejected
            placeholders = ','.join(['?' for _ in candidate_ids])
            cursor.execute(f'''
                UPDATE documents 
                SET verification_status = 'rejected'
                WHERE candidate_id IN ({placeholders})
            ''', candidate_ids)
            
        elif action == 'flag':
            # Update verification status to flagged
            placeholders = ','.join(['?' for _ in candidate_ids])
            cursor.execute(f'''
                UPDATE documents 
                SET verification_status = 'flagged'
                WHERE candidate_id IN ({placeholders})
            ''', candidate_ids)
        
        conn.commit()
        conn.close()
        
        return jsonify({
            "message": f"Bulk action '{action}' completed successfully",
            "affected_candidates": len(candidate_ids)
        })
        
    except Exception as e:
        return jsonify({"error": str(e)}), 500

if __name__ == '__main__':
    init_db()
    app.run(debug=True, host='0.0.0.0', port=5001)
