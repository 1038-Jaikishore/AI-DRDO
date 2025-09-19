"""
OCR Engine for Phase 2: Document Text Extraction
Supports multiple OCR engines with fallback mechanisms
"""

import os
import cv2
import numpy as np
from PIL import Image
import json
import logging
from typing import Dict, List, Tuple, Optional
import re
from datetime import datetime
import tempfile
import shutil

# PDF processing imports
try:
    from pdf2image import convert_from_path
    from PyPDF2 import PdfReader
    PDF_AVAILABLE = True
except ImportError:
    PDF_AVAILABLE = False

# OpenAI integration
try:
    from openai_analyzer import openai_analyzer
    OPENAI_AVAILABLE = True
except ImportError:
    OPENAI_AVAILABLE = False

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

class OCREngine:
    """
    Multi-engine OCR system with fallback mechanisms
    Supports PaddleOCR, Tesseract, and EasyOCR
    """
    
    def __init__(self):
        self.engines = {}
        self._initialize_engines()
    
    def _initialize_engines(self):
        """Initialize available OCR engines"""
        try:
            # Try to initialize PaddleOCR (Primary)
            from paddleocr import PaddleOCR
            self.engines['paddleocr'] = PaddleOCR(
                use_angle_cls=True, 
                lang='en'
            )
            logger.info("✅ PaddleOCR initialized successfully")
        except Exception as e:
            logger.warning(f"⚠️ PaddleOCR not available: {e}")
        
        try:
            # Try to initialize EasyOCR (Secondary)
            import easyocr
            self.engines['easyocr'] = easyocr.Reader(['en'], gpu=False)
            logger.info("✅ EasyOCR initialized successfully")
        except Exception as e:
            logger.warning(f"⚠️ EasyOCR not available: {e}")
        
        try:
            # Try to initialize Tesseract (Fallback)
            import pytesseract
            # Test if tesseract is available
            pytesseract.get_tesseract_version()
            self.engines['tesseract'] = pytesseract
            logger.info("✅ Tesseract initialized successfully")
        except Exception as e:
            logger.warning(f"⚠️ Tesseract not available: {e}")
    
    def preprocess_image(self, image_path: str) -> np.ndarray:
        """
        Preprocess image for better OCR results
        """
        try:
            # Read image
            image = cv2.imread(image_path)
            if image is None:
                raise ValueError(f"Could not read image: {image_path}")
            
            # Convert to grayscale
            gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
            
            # Apply denoising
            denoised = cv2.fastNlMeansDenoising(gray)
            
            # Apply adaptive thresholding
            thresh = cv2.adaptiveThreshold(
                denoised, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, 
                cv2.THRESH_BINARY, 11, 2
            )
            
            # Morphological operations to clean up
            kernel = np.ones((1, 1), np.uint8)
            cleaned = cv2.morphologyEx(thresh, cv2.MORPH_CLOSE, kernel)
            
            return cleaned
            
        except Exception as e:
            logger.error(f"Image preprocessing failed: {e}")
            # Return original image if preprocessing fails
            return cv2.imread(image_path, cv2.IMREAD_GRAYSCALE)
    
    def extract_text_paddleocr(self, image_path: str) -> List[Dict]:
        """Extract text using PaddleOCR"""
        try:
            if 'paddleocr' not in self.engines:
                raise Exception("PaddleOCR not available")
            
            result = self.engines['paddleocr'].ocr(image_path, cls=True)
            
            extracted_data = []
            if result and result[0]:
                for line in result[0]:
                    if line:
                        bbox, (text, confidence) = line
                    extracted_data.append({
                        'text': text.strip(),
                        'confidence': float(confidence),
                        'bbox': [[float(x), float(y)] for x, y in bbox],
                        'engine': 'paddleocr'
                    })
            
            return extracted_data
            
        except Exception as e:
            logger.error(f"PaddleOCR extraction failed: {e}")
            return []
    
    def extract_text_easyocr(self, image_path: str) -> List[Dict]:
        """Extract text using EasyOCR"""
        try:
            if 'easyocr' not in self.engines:
                raise Exception("EasyOCR not available")
            
            results = self.engines['easyocr'].readtext(image_path)
            
            extracted_data = []
            for (bbox, text, confidence) in results:
                extracted_data.append({
                    'text': text.strip(),
                    'confidence': float(confidence),
                    'bbox': [[float(x), float(y)] for x, y in bbox],
                    'engine': 'easyocr'
                })
            
            return extracted_data
            
        except Exception as e:
            logger.error(f"EasyOCR extraction failed: {e}")
            return []
    
    def extract_text_tesseract(self, image_path: str) -> List[Dict]:
        """Extract text using Tesseract"""
        try:
            if 'tesseract' not in self.engines:
                raise Exception("Tesseract not available")
            
            # Preprocess image for Tesseract
            processed_image = self.preprocess_image(image_path)
            
            # Extract text with confidence
            data = self.engines['tesseract'].image_to_data(
                processed_image, 
                output_type=self.engines['tesseract'].Output.DICT
            )
            
            extracted_data = []
            for i in range(len(data['text'])):
                text = data['text'][i].strip()
                confidence = float(data['conf'][i])
                
                if text and confidence > 30:  # Filter low confidence text
                    bbox = [
                        [data['left'][i], data['top'][i]],
                        [data['left'][i] + data['width'][i], data['top'][i]],
                        [data['left'][i] + data['width'][i], data['top'][i] + data['height'][i]],
                        [data['left'][i], data['top'][i] + data['height'][i]]
                    ]
                    
                    extracted_data.append({
                        'text': text,
                        'confidence': float(confidence) / 100.0,  # Normalize to 0-1
                        'bbox': [[float(x), float(y)] for x, y in bbox],
                        'engine': 'tesseract'
                    })
            
            return extracted_data
            
        except Exception as e:
            logger.error(f"Tesseract extraction failed: {e}")
            return []
    
    def extract_text(self, image_path: str, engine_preference: List[str] = None) -> Dict:
        """
        Extract text from image using available OCR engines
        """
        if engine_preference is None:
            engine_preference = ['paddleocr', 'easyocr', 'tesseract']
        
        logger.info(f"Starting OCR extraction for: {image_path}")
        
        # Try engines in order of preference
        for engine_name in engine_preference:
            if engine_name not in self.engines:
                logger.warning(f"Engine {engine_name} not available, skipping...")
                continue
            
            try:
                logger.info(f"Trying {engine_name}...")
                
                if engine_name == 'paddleocr':
                    extracted_data = self.extract_text_paddleocr(image_path)
                elif engine_name == 'easyocr':
                    extracted_data = self.extract_text_easyocr(image_path)
                elif engine_name == 'tesseract':
                    extracted_data = self.extract_text_tesseract(image_path)
                else:
                    continue
                
                if extracted_data:
                    logger.info(f"✅ {engine_name} extracted {len(extracted_data)} text elements")
                    
                    # Calculate overall confidence
                    total_confidence = sum(float(item['confidence']) for item in extracted_data)
                    avg_confidence = float(total_confidence) / len(extracted_data) if extracted_data else 0.0
                    
                    return {
                        'success': True,
                        'engine_used': engine_name,
                        'extracted_text': extracted_data,
                        'full_text': ' '.join([item['text'] for item in extracted_data]),
                        'confidence': avg_confidence,
                        'text_count': len(extracted_data),
                        'timestamp': datetime.now().isoformat()
                    }
                else:
                    logger.warning(f"{engine_name} returned no text")
                    
            except Exception as e:
                logger.error(f"{engine_name} failed: {e}")
                continue
        
        # If all engines failed
        logger.error("All OCR engines failed")
        return {
            'success': False,
            'error': 'All OCR engines failed to extract text',
            'timestamp': datetime.now().isoformat()
        }
    
    def extract_text_from_pdf(self, pdf_path: str) -> Dict:
        """
        Extract text from PDF using OCR on each page
        """
        try:
            if not PDF_AVAILABLE:
                logger.warning("PDF processing libraries not available")
                return {
                    'success': False,
                    'error': 'PDF processing libraries not installed',
                    'timestamp': datetime.now().isoformat()
                }
            
            # First try to extract text directly from PDF (faster)
            try:
                direct_text = self._extract_text_directly(pdf_path)
                if direct_text and len(direct_text.strip()) > 10:  # If we got meaningful text
                    logger.info("✅ Extracted text directly from PDF")
                    return {
                        'success': True,
                        'text': direct_text,
                        'full_text': direct_text,  # Add full_text for OpenAI compatibility
                        'confidence': 0.9,
                        'pages': [{'page': 1, 'text': direct_text, 'confidence': 0.9}],
                        'timestamp': datetime.now().isoformat()
                    }
            except Exception as e:
                logger.info(f"Direct text extraction failed, falling back to OCR: {e}")
            
            # Fallback to OCR on converted images
            logger.info("Converting PDF to images for OCR processing...")
            images = convert_from_path(pdf_path, dpi=300)
            
            all_text = []
            page_results = []
            total_confidence = 0
            
            for i, image in enumerate(images):
                logger.info(f"Processing page {i+1}/{len(images)}")
                
                # Convert PIL image to numpy array for OCR
                img_array = np.array(image)
                
                # Try OCR on this page
                page_result = self._extract_from_image_array(img_array)
                
                if page_result['text']:
                    all_text.append(page_result['text'])
                    page_results.append({
                        'page': i + 1,
                        'text': page_result['text'],
                        'confidence': page_result['confidence']
                    })
                    total_confidence += page_result['confidence']
            
            # Calculate average confidence
            avg_confidence = total_confidence / len(images) if images else 0
            
            return {
                'success': True,
                'text': '\n\n'.join(all_text),
                'full_text': '\n\n'.join(all_text),  # Add full_text for OpenAI compatibility
                'confidence': avg_confidence,
                'pages': page_results,
                'timestamp': datetime.now().isoformat()
            }
            
        except Exception as e:
            logger.error(f"PDF extraction failed: {e}")
            return {
                'success': False,
                'error': str(e),
                'timestamp': datetime.now().isoformat()
            }
    
    def _extract_text_directly(self, file_path: str) -> str:
        """Extract text directly from PDF without OCR"""
        try:
            reader = PdfReader(file_path)
            text = ""
            for page in reader.pages:
                text += page.extract_text() + "\n"
            return text.strip()
        except Exception as e:
            logger.warning(f"Direct text extraction failed: {e}")
            return ""
    
    def _extract_from_image_array(self, img_array: np.ndarray) -> Dict:
        """Extract text from numpy image array using available OCR engines"""
        try:
            # Convert numpy array to PIL Image
            if len(img_array.shape) == 3:
                image = Image.fromarray(img_array)
            else:
                image = Image.fromarray(img_array.astype('uint8'))
            
            # Save to temporary file for OCR processing
            with tempfile.NamedTemporaryFile(suffix='.png', delete=False) as tmp_file:
                image.save(tmp_file.name)
                tmp_path = tmp_file.name
            
            try:
                # Use the main extraction method
                result = self.extract_text(tmp_path)
                return {
                    'text': result.get('full_text', ''),
                    'confidence': result.get('confidence', 0.0),
                    'success': result.get('success', False)
                }
            finally:
                # Clean up temporary file
                if os.path.exists(tmp_path):
                    os.unlink(tmp_path)
                    
        except Exception as e:
            logger.error(f"Image array extraction failed: {e}")
            return {
                'text': '',
                'confidence': 0.0,
                'success': False
            }
    
    def enhance_with_openai(self, ocr_result: Dict, document_type: str = "general") -> Dict:
        """
        Enhance OCR results using OpenAI analysis
        
        Args:
            ocr_result: Original OCR result dictionary
            document_type: Type of document for better analysis
        
        Returns:
            Enhanced OCR result with OpenAI analysis
        """
        if not OPENAI_AVAILABLE or not openai_analyzer.is_available():
            logger.warning("OpenAI not available, returning original OCR result")
            return ocr_result
        
        try:
            # Get the original text
            original_text = ocr_result.get('full_text', '')
            if not original_text:
                logger.warning("No text found in OCR result for OpenAI analysis")
                return ocr_result
            
            # Analyze with OpenAI
            logger.info("🔍 Analyzing OCR text with OpenAI...")
            analysis_result = openai_analyzer.clean_and_analyze_text(original_text, document_type)
            
            # Enhance the OCR result
            enhanced_result = ocr_result.copy()
            enhanced_result['openai_analysis'] = analysis_result
            enhanced_result['enhanced_text'] = analysis_result.get('cleaned_text', original_text)
            enhanced_result['extracted_info'] = analysis_result.get('extracted_info', {})
            enhanced_result['openai_confidence'] = analysis_result.get('confidence', 0.5)
            enhanced_result['analysis_status'] = analysis_result.get('analysis_status', 'unknown')
            
            # Update confidence score
            original_confidence = ocr_result.get('confidence', 0.5)
            openai_confidence = analysis_result.get('confidence', 0.5)
            enhanced_result['confidence'] = max(original_confidence, openai_confidence)
            
            logger.info(f"✅ OpenAI analysis completed with confidence: {openai_confidence:.2f}")
            return enhanced_result
            
        except Exception as e:
            logger.error(f"OpenAI enhancement failed: {e}")
            return ocr_result

class TextNormalizer:
    """
    Normalize and clean extracted text
    """
    
    @staticmethod
    def normalize_date(date_text: str) -> Optional[str]:
        """Normalize date formats"""
        if not date_text:
            return None
        
        # Common date patterns
        patterns = [
            r'(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{2,4})',  # DD/MM/YYYY
            r'(\d{1,2})\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+(\d{2,4})',  # DD MMM YYYY
            r'(\d{1,2})\s+(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{2,4})'  # DD Month YYYY
        ]
        
        for pattern in patterns:
            match = re.search(pattern, date_text, re.IGNORECASE)
            if match:
                return match.group(0)
        
        return date_text.strip()
    
    @staticmethod
    def normalize_roll_number(roll_text: str) -> Optional[str]:
        """Normalize roll number formats"""
        if not roll_text:
            return None
        
        # Extract alphanumeric roll numbers
        roll_match = re.search(r'[A-Za-z0-9]{3,}', roll_text)
        if roll_match:
            return roll_match.group(0).upper()
        
        return roll_text.strip()
    
    @staticmethod
    def normalize_marks(marks_text: str) -> Optional[float]:
        """Normalize marks/percentage"""
        if not marks_text:
            return None
        
        # Extract numeric values
        marks_match = re.search(r'(\d+(?:\.\d+)?)', marks_text)
        if marks_match:
            return float(marks_match.group(1))
        
        return None
    
    @staticmethod
    def clean_text(text: str) -> str:
        """Clean and normalize text"""
        if not text:
            return ""
        
        # Remove extra whitespace
        text = re.sub(r'\s+', ' ', text)
        
        # Remove special characters but keep alphanumeric and common punctuation
        text = re.sub(r'[^\w\s\.\,\-\/\(\)]', '', text)
        
        return text.strip()

# Global OCR engine instance
ocr_engine = OCREngine()
text_normalizer = TextNormalizer()
