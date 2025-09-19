"""
AI-Based Verification & Fraud Detection Engine for Phase 3
Compares OCR-extracted data with candidate information and detects inconsistencies
"""

import re
import json
import logging
from typing import Dict, List, Tuple, Optional, Any
from datetime import datetime
import numpy as np
from fuzzywuzzy import fuzz, process
import textdistance
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
import nltk
from nltk.corpus import stopwords
from nltk.tokenize import word_tokenize
from nltk.stem import WordNetLemmatizer

# OpenAI integration
try:
    from openai_analyzer import openai_analyzer
    OPENAI_AVAILABLE = True
except ImportError:
    OPENAI_AVAILABLE = False

# Download required NLTK data
try:
    nltk.download('punkt', quiet=True)
    nltk.download('stopwords', quiet=True)
    nltk.download('wordnet', quiet=True)
    nltk.download('averaged_perceptron_tagger', quiet=True)
except:
    pass

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

class VerificationEngine:
    """
    AI-powered verification system for document authenticity and fraud detection
    """
    
    def __init__(self):
        self.lemmatizer = WordNetLemmatizer()
        self.stop_words = set(stopwords.words('english'))
        self.vectorizer = TfidfVectorizer(max_features=1000, stop_words='english')
        
        # Fraud detection patterns
        self.fraud_patterns = {
            'suspicious_phrases': [
                'fake', 'forged', 'duplicate', 'copy', 'tampered',
                'altered', 'modified', 'doctored', 'photoshopped'
            ],
            'inconsistent_formats': [
                r'\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4}',  # Date patterns
                r'[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}',  # Email patterns
                r'\+?[\d\s\-\(\)]{10,}',  # Phone patterns
            ],
            'low_quality_indicators': [
                'blurry', 'unclear', 'low resolution', 'pixelated',
                'watermark', 'stamp', 'overlay'
            ]
        }
        
        # Verification thresholds
        self.thresholds = {
            'name_similarity': 0.8,
            'email_similarity': 0.9,
            'phone_similarity': 0.85,
            'roll_number_similarity': 0.9,
            'date_similarity': 0.8,
            'text_quality': 0.7,
            'fraud_confidence': 0.6
        }
    
    def preprocess_text(self, text: str) -> str:
        """Preprocess text for better comparison"""
        if not text:
            return ""
        
        # Convert to lowercase
        text = text.lower()
        
        # Remove special characters but keep alphanumeric and spaces
        text = re.sub(r'[^\w\s]', ' ', text)
        
        # Tokenize and remove stop words
        tokens = word_tokenize(text)
        tokens = [self.lemmatizer.lemmatize(token) for token in tokens if token not in self.stop_words]
        
        return ' '.join(tokens)
    
    def extract_structured_data(self, ocr_text: str) -> Dict[str, Any]:
        """Extract structured data from OCR text"""
        data = {
            'name': None,
            'email': None,
            'phone': None,
            'roll_number': None,
            'date_of_birth': None,
            'qualification': None,
            'marks': None,
            'institution': None,
            'aadhar_id': None,
            'caste': None,
            'gate_score': None,
            'tenth_mark': None,
            'twelfth_mark': None,
            'pwd_certificate': None,
            'ews_certificate': None
        }
        
        # Extract name (look for patterns like "Name: John Doe")
        name_patterns = [
            r'name[:\s]+([A-Za-z\s\.]+)',
            r'candidate[:\s]+([A-Za-z\s\.]+)',
            r'full\s+name[:\s]+([A-Za-z\s\.]+)'
        ]
        
        for pattern in name_patterns:
            match = re.search(pattern, ocr_text, re.IGNORECASE)
            if match:
                data['name'] = match.group(1).strip()
                break
        
        # Extract email
        email_pattern = r'[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}'
        email_match = re.search(email_pattern, ocr_text)
        if email_match:
            data['email'] = email_match.group(0).strip()
        
        # Extract phone number
        phone_patterns = [
            r'phone[:\s]+([\+\d\s\-\(\)]{10,})',
            r'mobile[:\s]+([\+\d\s\-\(\)]{10,})',
            r'contact[:\s]+([\+\d\s\-\(\)]{10,})',
            r'(\+?[\d\s\-\(\)]{10,})'
        ]
        
        for pattern in phone_patterns:
            match = re.search(pattern, ocr_text, re.IGNORECASE)
            if match:
                phone = re.sub(r'[^\d]', '', match.group(1))
                if len(phone) >= 10:
                    data['phone'] = phone
                    break
        
        # Extract roll number/application ID
        roll_patterns = [
            r'roll[:\s]+([A-Za-z0-9]+)',
            r'application[:\s]+id[:\s]+([A-Za-z0-9]+)',
            r'app[:\s]+id[:\s]+([A-Za-z0-9]+)',
            r'id[:\s]+([A-Za-z0-9]+)'
        ]
        
        for pattern in roll_patterns:
            match = re.search(pattern, ocr_text, re.IGNORECASE)
            if match:
                data['roll_number'] = match.group(1).strip()
                break
        
        # Extract date of birth
        date_patterns = [
            r'date[:\s]+of[:\s]+birth[:\s]+([\d\/\-\.]+)',
            r'dob[:\s]+([\d\/\-\.]+)',
            r'born[:\s]+([\d\/\-\.]+)'
        ]
        
        for pattern in date_patterns:
            match = re.search(pattern, ocr_text, re.IGNORECASE)
            if match:
                data['date_of_birth'] = match.group(1).strip()
                break
        
        # Extract qualification
        qual_patterns = [
            r'qualification[:\s]+([A-Za-z\s\.]+)',
            r'degree[:\s]+([A-Za-z\s\.]+)',
            r'education[:\s]+([A-Za-z\s\.]+)'
        ]
        
        for pattern in qual_patterns:
            match = re.search(pattern, ocr_text, re.IGNORECASE)
            if match:
                data['qualification'] = match.group(1).strip()
                break
        
        # Extract marks/percentage
        marks_patterns = [
            r'marks[:\s]+([\d\.]+%?)',
            r'percentage[:\s]+([\d\.]+%?)',
            r'score[:\s]+([\d\.]+%?)',
            r'grade[:\s]+([A-Za-z0-9\.]+)'
        ]
        
        for pattern in marks_patterns:
            match = re.search(pattern, ocr_text, re.IGNORECASE)
            if match:
                data['marks'] = match.group(1).strip()
                break
        
        # Extract new fields using dedicated methods
        data['aadhar_id'] = self._extract_aadhar_id(ocr_text)
        data['caste'] = self._extract_caste(ocr_text)
        data['gate_score'] = self._extract_gate_score(ocr_text)
        data['tenth_mark'] = self._extract_tenth_mark(ocr_text)
        data['twelfth_mark'] = self._extract_twelfth_mark(ocr_text)
        data['pwd_certificate'] = self._extract_pwd_certificate(ocr_text)
        data['ews_certificate'] = self._extract_ews_certificate(ocr_text)
        
        return data
    
    def _extract_aadhar_id(self, ocr_text: str) -> str:
        """Extract Aadhar ID from OCR text"""
        aadhar_patterns = [
            r'aadhar\s+number[:\s]+([\d\s]{12,})',
            r'aadhar[:\s]+([\d\s]{12,})',
            r'uid[:\s]+([\d\s]{12,})',
            r'(\d{4}\s?\d{4}\s?\d{4})'
        ]
        
        for pattern in aadhar_patterns:
            match = re.search(pattern, ocr_text, re.IGNORECASE)
            if match:
                aadhar = re.sub(r'[^\d]', '', match.group(1))
                if len(aadhar) == 12:
                    return aadhar
        return ""
    
    def _extract_caste(self, ocr_text: str) -> str:
        """Extract caste category from OCR text"""
        caste_patterns = [
            r'caste[:\s]+([A-Za-z\s]+)',
            r'category[:\s]+([A-Za-z\s]+)',
            r'(general|obc|sc|st|ews)',
            r'(scheduled\s+caste|scheduled\s+tribe|other\s+backward\s+class)'
        ]
        
        for pattern in caste_patterns:
            match = re.search(pattern, ocr_text, re.IGNORECASE)
            if match:
                caste = match.group(1).strip().upper()
                if 'GENERAL' in caste:
                    return 'General'
                elif 'OBC' in caste or 'OTHER BACKWARD' in caste:
                    return 'OBC'
                elif 'SC' in caste or 'SCHEDULED CASTE' in caste:
                    return 'SC'
                elif 'ST' in caste or 'SCHEDULED TRIBE' in caste:
                    return 'ST'
                elif 'EWS' in caste or 'ECONOMICALLY WEAKER' in caste:
                    return 'EWS'
        return ""
    
    def _extract_gate_score(self, ocr_text: str) -> str:
        """Extract GATE score from OCR text"""
        gate_patterns = [
            r'gate[:\s]+score[:\s]+([\d\.]+)',
            r'gate[:\s]+([\d\.]+)',
            r'score[:\s]+([\d\.]+)'
        ]
        
        for pattern in gate_patterns:
            match = re.search(pattern, ocr_text, re.IGNORECASE)
            if match:
                score = match.group(1).strip()
                try:
                    score_val = float(score)
                    if 0 <= score_val <= 1000:
                        return score
                except ValueError:
                    continue
        return ""
    
    def _extract_tenth_mark(self, ocr_text: str) -> str:
        """Extract 10th standard marks from OCR text"""
        tenth_patterns = [
            r'10th[:\s]+([\d\.]+%?)',
            r'10th\s+standard[:\s]+([\d\.]+%?)',
            r'class\s+10[:\s]+([\d\.]+%?)',
            r'secondary[:\s]+([\d\.]+%?)'
        ]
        
        for pattern in tenth_patterns:
            match = re.search(pattern, ocr_text, re.IGNORECASE)
            if match:
                mark = match.group(1).strip()
                try:
                    mark_val = float(mark.replace('%', ''))
                    if 0 <= mark_val <= 100:
                        return mark
                except ValueError:
                    continue
        return ""
    
    def _extract_twelfth_mark(self, ocr_text: str) -> str:
        """Extract 12th standard marks from OCR text"""
        twelfth_patterns = [
            r'12th[:\s]+([\d\.]+%?)',
            r'12th\s+standard[:\s]+([\d\.]+%?)',
            r'class\s+12[:\s]+([\d\.]+%?)',
            r'higher\s+secondary[:\s]+([\d\.]+%?)'
        ]
        
        for pattern in twelfth_patterns:
            match = re.search(pattern, ocr_text, re.IGNORECASE)
            if match:
                mark = match.group(1).strip()
                try:
                    mark_val = float(mark.replace('%', ''))
                    if 0 <= mark_val <= 100:
                        return mark
                except ValueError:
                    continue
        return ""
    
    def _extract_pwd_certificate(self, ocr_text: str) -> bool:
        """Check if PWD certificate is mentioned in OCR text"""
        pwd_patterns = [
            r'pwd[:\s]+certificate',
            r'person\s+with\s+disability',
            r'disability\s+certificate',
            r'handicapped'
        ]
        
        for pattern in pwd_patterns:
            if re.search(pattern, ocr_text, re.IGNORECASE):
                return True
        return False
    
    def _extract_ews_certificate(self, ocr_text: str) -> bool:
        """Check if EWS certificate is mentioned in OCR text"""
        ews_patterns = [
            r'ews[:\s]+certificate',
            r'economically\s+weaker\s+section',
            r'income\s+certificate',
            r'poverty\s+certificate'
        ]
        
        for pattern in ews_patterns:
            if re.search(pattern, ocr_text, re.IGNORECASE):
                return True
        return False
    
    def calculate_similarity(self, text1: str, text2: str) -> float:
        """Calculate similarity between two text strings"""
        if not text1 or not text2:
            return 0.0
        
        # Preprocess texts
        text1_clean = self.preprocess_text(text1)
        text2_clean = self.preprocess_text(text2)
        
        if not text1_clean or not text2_clean:
            return 0.0
        
        # Calculate multiple similarity metrics
        fuzzy_ratio = fuzz.ratio(text1_clean, text2_clean) / 100.0
        fuzzy_partial = fuzz.partial_ratio(text1_clean, text2_clean) / 100.0
        fuzzy_token_sort = fuzz.token_sort_ratio(text1_clean, text2_clean) / 100.0
        fuzzy_token_set = fuzz.token_set_ratio(text1_clean, text2_clean) / 100.0
        
        # Jaccard similarity
        jaccard_sim = textdistance.jaccard(text1_clean.split(), text2_clean.split())
        
        # Cosine similarity
        try:
            texts = [text1_clean, text2_clean]
            tfidf_matrix = self.vectorizer.fit_transform(texts)
            cosine_sim = cosine_similarity(tfidf_matrix[0:1], tfidf_matrix[1:2])[0][0]
        except:
            cosine_sim = 0.0
        
        # Weighted average of all metrics
        similarity = (
            fuzzy_ratio * 0.25 +
            fuzzy_partial * 0.20 +
            fuzzy_token_sort * 0.20 +
            fuzzy_token_set * 0.15 +
            jaccard_sim * 0.10 +
            cosine_sim * 0.10
        )
        
        return min(similarity, 1.0)
    
    def verify_candidate_data(self, candidate_data: Dict, ocr_data: Dict) -> Dict[str, Any]:
        """Verify candidate data against OCR extracted data"""
        verification_result = {
            'overall_status': 'pending',
            'confidence_score': 0.0,
            'verification_details': {},
            'fraud_indicators': [],
            'inconsistencies': [],
            'recommendations': [],
            'timestamp': datetime.now().isoformat()
        }
        
        verification_scores = []
        
        # Verify name
        if candidate_data.get('name') and ocr_data.get('name'):
            name_similarity = self.calculate_similarity(
                candidate_data['name'], 
                ocr_data['name']
            )
            verification_result['verification_details']['name'] = {
                'candidate': candidate_data['name'],
                'ocr_extracted': ocr_data['name'],
                'similarity': name_similarity,
                'status': 'match' if name_similarity >= self.thresholds['name_similarity'] else 'mismatch'
            }
            verification_scores.append(name_similarity)
            
            if name_similarity < self.thresholds['name_similarity']:
                verification_result['inconsistencies'].append({
                    'field': 'name',
                    'issue': f'Name mismatch: "{candidate_data["name"]}" vs "{ocr_data["name"]}"',
                    'severity': 'high'
                })
        
        # Verify email
        if candidate_data.get('email') and ocr_data.get('email'):
            email_similarity = self.calculate_similarity(
                candidate_data['email'], 
                ocr_data['email']
            )
            verification_result['verification_details']['email'] = {
                'candidate': candidate_data['email'],
                'ocr_extracted': ocr_data['email'],
                'similarity': email_similarity,
                'status': 'match' if email_similarity >= self.thresholds['email_similarity'] else 'mismatch'
            }
            verification_scores.append(email_similarity)
            
            if email_similarity < self.thresholds['email_similarity']:
                verification_result['inconsistencies'].append({
                    'field': 'email',
                    'issue': f'Email mismatch: "{candidate_data["email"]}" vs "{ocr_data["email"]}"',
                    'severity': 'high'
                })
        
        # Verify phone
        if candidate_data.get('phone') and ocr_data.get('phone'):
            # Normalize phone numbers
            phone1 = re.sub(r'[^\d]', '', candidate_data['phone'])
            phone2 = re.sub(r'[^\d]', '', ocr_data['phone'])
            
            phone_similarity = self.calculate_similarity(phone1, phone2)
            verification_result['verification_details']['phone'] = {
                'candidate': candidate_data['phone'],
                'ocr_extracted': ocr_data['phone'],
                'similarity': phone_similarity,
                'status': 'match' if phone_similarity >= self.thresholds['phone_similarity'] else 'mismatch'
            }
            verification_scores.append(phone_similarity)
            
            if phone_similarity < self.thresholds['phone_similarity']:
                verification_result['inconsistencies'].append({
                    'field': 'phone',
                    'issue': f'Phone mismatch: "{candidate_data["phone"]}" vs "{ocr_data["phone"]}"',
                    'severity': 'medium'
                })
        
        # Verify roll number
        if candidate_data.get('roll_number') and ocr_data.get('roll_number'):
            roll_similarity = self.calculate_similarity(
                candidate_data['roll_number'], 
                ocr_data['roll_number']
            )
            verification_result['verification_details']['roll_number'] = {
                'candidate': candidate_data['roll_number'],
                'ocr_extracted': ocr_data['roll_number'],
                'similarity': roll_similarity,
                'status': 'match' if roll_similarity >= self.thresholds['roll_number_similarity'] else 'mismatch'
            }
            verification_scores.append(roll_similarity)
            
            if roll_similarity < self.thresholds['roll_number_similarity']:
                verification_result['inconsistencies'].append({
                    'field': 'roll_number',
                    'issue': f'Roll number mismatch: "{candidate_data["roll_number"]}" vs "{ocr_data["roll_number"]}"',
                    'severity': 'high'
                })
        
        # Verify Aadhar ID
        if candidate_data.get('aadhar_id') and ocr_data.get('aadhar_id'):
            aadhar1 = re.sub(r'[^\d]', '', candidate_data['aadhar_id'])
            aadhar2 = re.sub(r'[^\d]', '', ocr_data['aadhar_id'])
            
            aadhar_similarity = self.calculate_similarity(aadhar1, aadhar2)
            verification_result['verification_details']['aadhar_id'] = {
                'candidate': candidate_data['aadhar_id'],
                'ocr_extracted': ocr_data['aadhar_id'],
                'similarity': aadhar_similarity,
                'status': 'match' if aadhar_similarity >= 0.9 else 'mismatch'
            }
            verification_scores.append(aadhar_similarity)
            
            if aadhar_similarity < 0.9:
                verification_result['inconsistencies'].append({
                    'field': 'aadhar_id',
                    'issue': f'Aadhar ID mismatch: "{candidate_data["aadhar_id"]}" vs "{ocr_data["aadhar_id"]}"',
                    'severity': 'high'
                })
        
        # Verify caste
        if candidate_data.get('caste') and ocr_data.get('caste'):
            caste_similarity = self.calculate_similarity(
                candidate_data['caste'].lower(), 
                ocr_data['caste'].lower()
            )
            verification_result['verification_details']['caste'] = {
                'candidate': candidate_data['caste'],
                'ocr_extracted': ocr_data['caste'],
                'similarity': caste_similarity,
                'status': 'match' if caste_similarity >= 0.8 else 'mismatch'
            }
            verification_scores.append(caste_similarity)
            
            if caste_similarity < 0.8:
                verification_result['inconsistencies'].append({
                    'field': 'caste',
                    'issue': f'Caste mismatch: "{candidate_data["caste"]}" vs "{ocr_data["caste"]}"',
                    'severity': 'medium'
                })
        
        # Verify GATE score
        if candidate_data.get('gate_score') and ocr_data.get('gate_score'):
            try:
                gate1 = float(candidate_data['gate_score'])
                gate2 = float(ocr_data['gate_score'])
                gate_diff = abs(gate1 - gate2)
                gate_similarity = max(0, 1 - (gate_diff / 1000))  # Normalize by max possible score
                
                verification_result['verification_details']['gate_score'] = {
                    'candidate': candidate_data['gate_score'],
                    'ocr_extracted': ocr_data['gate_score'],
                    'similarity': gate_similarity,
                    'status': 'match' if gate_similarity >= 0.9 else 'mismatch'
                }
                verification_scores.append(gate_similarity)
                
                if gate_similarity < 0.9:
                    verification_result['inconsistencies'].append({
                        'field': 'gate_score',
                        'issue': f'GATE score mismatch: "{candidate_data["gate_score"]}" vs "{ocr_data["gate_score"]}"',
                        'severity': 'medium'
                    })
            except ValueError:
                pass
        
        # Verify 10th marks
        if candidate_data.get('tenth_mark') and ocr_data.get('tenth_mark'):
            try:
                mark1 = float(candidate_data['tenth_mark'])
                mark2 = float(ocr_data['tenth_mark'].replace('%', ''))
                mark_diff = abs(mark1 - mark2)
                mark_similarity = max(0, 1 - (mark_diff / 100))  # Normalize by max possible marks
                
                verification_result['verification_details']['tenth_mark'] = {
                    'candidate': candidate_data['tenth_mark'],
                    'ocr_extracted': ocr_data['tenth_mark'],
                    'similarity': mark_similarity,
                    'status': 'match' if mark_similarity >= 0.9 else 'mismatch'
                }
                verification_scores.append(mark_similarity)
                
                if mark_similarity < 0.9:
                    verification_result['inconsistencies'].append({
                        'field': 'tenth_mark',
                        'issue': f'10th marks mismatch: "{candidate_data["tenth_mark"]}" vs "{ocr_data["tenth_mark"]}"',
                        'severity': 'medium'
                    })
            except ValueError:
                pass
        
        # Verify 12th marks
        if candidate_data.get('twelfth_mark') and ocr_data.get('twelfth_mark'):
            try:
                mark1 = float(candidate_data['twelfth_mark'])
                mark2 = float(ocr_data['twelfth_mark'].replace('%', ''))
                mark_diff = abs(mark1 - mark2)
                mark_similarity = max(0, 1 - (mark_diff / 100))  # Normalize by max possible marks
                
                verification_result['verification_details']['twelfth_mark'] = {
                    'candidate': candidate_data['twelfth_mark'],
                    'ocr_extracted': ocr_data['twelfth_mark'],
                    'similarity': mark_similarity,
                    'status': 'match' if mark_similarity >= 0.9 else 'mismatch'
                }
                verification_scores.append(mark_similarity)
                
                if mark_similarity < 0.9:
                    verification_result['inconsistencies'].append({
                        'field': 'twelfth_mark',
                        'issue': f'12th marks mismatch: "{candidate_data["twelfth_mark"]}" vs "{ocr_data["twelfth_mark"]}"',
                        'severity': 'medium'
                    })
            except ValueError:
                pass
        
        # Verify PWD certificate
        if candidate_data.get('pwd_certificate') and ocr_data.get('pwd_certificate'):
            pwd_match = candidate_data['pwd_certificate'] == ocr_data['pwd_certificate']
            verification_result['verification_details']['pwd_certificate'] = {
                'candidate': candidate_data['pwd_certificate'],
                'ocr_extracted': ocr_data['pwd_certificate'],
                'similarity': 1.0 if pwd_match else 0.0,
                'status': 'match' if pwd_match else 'mismatch'
            }
            verification_scores.append(1.0 if pwd_match else 0.0)
            
            if not pwd_match:
                verification_result['inconsistencies'].append({
                    'field': 'pwd_certificate',
                    'issue': f'PWD certificate mismatch: candidate claims {candidate_data["pwd_certificate"]}, document shows {ocr_data["pwd_certificate"]}',
                    'severity': 'high'
                })
        
        # Verify EWS certificate
        if candidate_data.get('ews_certificate') and ocr_data.get('ews_certificate'):
            ews_match = candidate_data['ews_certificate'] == ocr_data['ews_certificate']
            verification_result['verification_details']['ews_certificate'] = {
                'candidate': candidate_data['ews_certificate'],
                'ocr_extracted': ocr_data['ews_certificate'],
                'similarity': 1.0 if ews_match else 0.0,
                'status': 'match' if ews_match else 'mismatch'
            }
            verification_scores.append(1.0 if ews_match else 0.0)
            
            if not ews_match:
                verification_result['inconsistencies'].append({
                    'field': 'ews_certificate',
                    'issue': f'EWS certificate mismatch: candidate claims {candidate_data["ews_certificate"]}, document shows {ocr_data["ews_certificate"]}',
                    'severity': 'high'
                })
        
        # Calculate overall confidence score
        if verification_scores:
            verification_result['confidence_score'] = sum(verification_scores) / len(verification_scores)
        
        # Determine overall status
        if verification_result['confidence_score'] >= 0.9:
            verification_result['overall_status'] = 'verified'
        elif verification_result['confidence_score'] >= 0.7:
            verification_result['overall_status'] = 'partial_match'
        elif verification_result['confidence_score'] >= 0.5:
            verification_result['overall_status'] = 'needs_review'
        else:
            verification_result['overall_status'] = 'failed'
        
        return verification_result
    
    def detect_fraud_indicators(self, ocr_text: str, ocr_confidence: float) -> List[Dict[str, Any]]:
        """Detect potential fraud indicators in OCR text"""
        fraud_indicators = []
        
        # Debug logging
        logger.info(f"Fraud detection - OCR text length: {len(ocr_text)}")
        logger.info(f"Fraud detection - OCR text: {repr(ocr_text[:100])}")
        
        # Check for suspicious phrases
        text_lower = ocr_text.lower()
        for phrase in self.fraud_patterns['suspicious_phrases']:
            if phrase in text_lower:
                fraud_indicators.append({
                    'type': 'suspicious_phrase',
                    'description': f'Found suspicious phrase: "{phrase}"',
                    'confidence': 0.8,
                    'severity': 'high'
                })
        
        # Check for low OCR confidence
        if ocr_confidence < 0.6:
            fraud_indicators.append({
                'type': 'low_ocr_confidence',
                'description': f'Low OCR confidence: {ocr_confidence:.2%}',
                'confidence': 0.7,
                'severity': 'medium'
            })
        
        # Check for inconsistent formatting
        for pattern in self.fraud_patterns['inconsistent_formats']:
            matches = re.findall(pattern, ocr_text)
            if len(matches) > 1:
                # Check if all matches follow the same format
                formats = [re.sub(r'\d', 'X', match) for match in matches]
                if len(set(formats)) > 1:
                    fraud_indicators.append({
                        'type': 'inconsistent_formatting',
                        'description': f'Inconsistent formatting detected in: {pattern}',
                        'confidence': 0.6,
                        'severity': 'medium'
                    })
        
        # Check for low quality indicators
        for indicator in self.fraud_patterns['low_quality_indicators']:
            if indicator in text_lower:
                fraud_indicators.append({
                    'type': 'low_quality',
                    'description': f'Low quality indicator: "{indicator}"',
                    'confidence': 0.5,
                    'severity': 'low'
                })
        
        # Check for unusual patterns
        if len(ocr_text) < 10:  # Very low threshold for testing
            fraud_indicators.append({
                'type': 'insufficient_text',
                'description': 'Very short OCR text extracted',
                'confidence': 0.6,
                'severity': 'medium'
            })
        
        # Check for repeated characters (possible OCR errors)
        repeated_chars = re.findall(r'(.)\1{3,}', ocr_text)
        if repeated_chars:
            fraud_indicators.append({
                'type': 'repeated_characters',
                'description': f'Repeated characters detected: {repeated_chars}',
                'confidence': 0.4,
                'severity': 'low'
            })
        
        return fraud_indicators
    
    def generate_recommendations(self, verification_result: Dict) -> List[str]:
        """Generate recommendations based on verification results"""
        recommendations = []
        
        if verification_result['overall_status'] == 'failed':
            recommendations.append("Manual review required - significant data mismatches detected")
            recommendations.append("Consider requesting original documents for verification")
        
        elif verification_result['overall_status'] == 'needs_review':
            recommendations.append("Review candidate data for accuracy")
            recommendations.append("Verify document authenticity")
        
        if verification_result['fraud_indicators']:
            high_severity = [f for f in verification_result['fraud_indicators'] if f['severity'] == 'high']
            if high_severity:
                recommendations.append("High fraud risk detected - immediate investigation required")
                recommendations.append("Consider additional verification steps")
        
        if verification_result['inconsistencies']:
            high_severity_inconsistencies = [i for i in verification_result['inconsistencies'] if i['severity'] == 'high']
            if high_severity_inconsistencies:
                recommendations.append("Address high-severity data inconsistencies")
        
        if verification_result['confidence_score'] < 0.7:
            recommendations.append("Low confidence score - consider reprocessing document")
        
        if not recommendations:
            recommendations.append("Document verification completed successfully")
        
        return recommendations
    
    def verify_document(self, candidate_data: Dict, ocr_result: Dict) -> Dict[str, Any]:
        """Main verification function that combines all checks"""
        logger.info("Starting document verification process")
        
        # Extract structured data from OCR
        ocr_text = ocr_result.get('full_text', '')
        ocr_confidence = ocr_result.get('confidence', 0.0)
        
        # Use OpenAI extracted information if available
        if OPENAI_AVAILABLE and 'extracted_info' in ocr_result and ocr_result['extracted_info']:
            logger.info("Using OpenAI extracted information for verification")
            extracted_data = ocr_result['extracted_info']
            # Fill in any missing fields with traditional extraction
            traditional_data = self.extract_structured_data(ocr_text)
            for key, value in traditional_data.items():
                if not extracted_data.get(key) and value:
                    extracted_data[key] = value
        else:
            logger.info("Using traditional extraction methods")
            extracted_data = self.extract_structured_data(ocr_text)
        
        # Verify candidate data
        verification_result = self.verify_candidate_data(candidate_data, extracted_data)
        
        # Detect fraud indicators
        fraud_indicators = self.detect_fraud_indicators(ocr_text, ocr_confidence)
        verification_result['fraud_indicators'] = fraud_indicators
        
        # Generate recommendations
        recommendations = self.generate_recommendations(verification_result)
        verification_result['recommendations'] = recommendations
        
        # Add metadata
        verification_result['metadata'] = {
            'ocr_confidence': ocr_confidence,
            'ocr_engine': ocr_result.get('engine_used', 'unknown'),
            'extracted_fields': list(extracted_data.keys()),
            'verification_fields': list(verification_result['verification_details'].keys())
        }
        
        logger.info(f"Verification completed with status: {verification_result['overall_status']}")
        return verification_result

# Global verification engine instance
verification_engine = VerificationEngine()
