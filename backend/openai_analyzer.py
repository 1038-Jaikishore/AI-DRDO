#!/usr/bin/env python3

import os
import json
import logging
from typing import Dict, List, Any, Optional
from openai import OpenAI
from config import Config

# Configure logging
logger = logging.getLogger(__name__)

class OpenAITextAnalyzer:
    """OpenAI-powered text analysis for OCR results"""
    
    def __init__(self):
        """Initialize OpenAI client"""
        self.client = None
        self.api_key = Config.OPENAI_API_KEY
        self.model = Config.OPENAI_MODEL
        
        if Config.is_openai_available():
            try:
                self.client = OpenAI(api_key=self.api_key)
                logger.info("✅ OpenAI client initialized successfully")
            except Exception as e:
                logger.error(f"❌ Failed to initialize OpenAI client: {e}")
                self.client = None
        else:
            logger.warning("⚠️ OpenAI not configured - set OPENAI_API_KEY environment variable")
    
    def is_available(self) -> bool:
        """Check if OpenAI API is available"""
        return self.client is not None
    
    def clean_and_analyze_text(self, ocr_text: str, document_type: str = "general") -> Dict[str, Any]:
        """
        Clean and analyze OCR text using OpenAI
        
        Args:
            ocr_text: Raw OCR extracted text
            document_type: Type of document (aadhar, passport, certificate, etc.)
        
        Returns:
            Dictionary with cleaned text and extracted information
        """
        if not self.is_available():
            logger.warning("OpenAI API not available, returning original text")
            return {
                'cleaned_text': ocr_text,
                'extracted_info': {},
                'confidence': 0.5,
                'analysis_status': 'openai_unavailable'
            }
        
        try:
            # Create a comprehensive prompt for text analysis
            prompt = self._create_analysis_prompt(ocr_text, document_type)
            
            # Call OpenAI API
            response = self.client.chat.completions.create(
                model=self.model,
                messages=[
                    {"role": "system", "content": "You are an expert document analysis AI that extracts and cleans information from OCR text. Always respond with valid JSON."},
                    {"role": "user", "content": prompt}
                ],
                temperature=0.1,
                max_tokens=2000
            )
            
            # Parse the response
            analysis_result = json.loads(response.choices[0].message.content)
            
            logger.info("✅ OpenAI text analysis completed successfully")
            return {
                'cleaned_text': analysis_result.get('cleaned_text', ocr_text),
                'extracted_info': analysis_result.get('extracted_info', {}),
                'confidence': analysis_result.get('confidence', 0.8),
                'analysis_status': 'success',
                'openai_model': self.model
            }
            
        except json.JSONDecodeError as e:
            logger.error(f"Failed to parse OpenAI response as JSON: {e}")
            return self._fallback_analysis(ocr_text)
        except Exception as e:
            logger.error(f"OpenAI API call failed: {e}")
            return self._fallback_analysis(ocr_text)
    
    def _create_analysis_prompt(self, ocr_text: str, document_type: str) -> str:
        """Create a detailed prompt for OpenAI analysis"""
        
        base_prompt = f"""
Analyze the following OCR text from a {document_type} document and extract structured information.

OCR Text:
{ocr_text}

Please provide a JSON response with the following structure:
{{
    "cleaned_text": "Cleaned and corrected version of the OCR text",
    "extracted_info": {{
        "name": "Full name if found",
        "aadhar_id": "12-digit Aadhar number if found",
        "date_of_birth": "Date of birth in DD/MM/YYYY format",
        "phone": "Phone number if found",
        "email": "Email address if found",
        "address": "Full address if found",
        "caste": "Caste category if found",
        "gate_score": "GATE score if found",
        "tenth_mark": "10th standard marks if found",
        "twelfth_mark": "12th standard marks if found",
        "pwd_certificate": "true/false if PWD certificate mentioned",
        "ews_certificate": "true/false if EWS certificate mentioned",
        "roll_number": "Roll number if found",
        "institution": "Educational institution if found",
        "qualification": "Educational qualification if found"
    }},
    "confidence": 0.0-1.0,
    "corrections_made": ["List of corrections made to the text"],
    "missing_information": ["List of expected information that was not found"]
}}

Instructions:
1. Clean up OCR errors, typos, and formatting issues
2. Extract all relevant information accurately
3. Convert dates to DD/MM/YYYY format
4. Ensure Aadhar numbers are exactly 12 digits
5. Convert boolean fields to true/false
6. Set confidence based on text quality and completeness
7. If information is not found, use null or empty string
8. Be conservative with confidence scores
"""
        
        if document_type.lower() == "aadhar":
            base_prompt += """

For Aadhar cards specifically, look for:
- Aadhar Number (12 digits)
- Name (as it appears on the card)
- Date of Birth
- Address
- Gender
- Father's Name (if visible)
"""
        elif document_type.lower() == "certificate":
            base_prompt += """

For certificates specifically, look for:
- Candidate Name
- Roll Number
- Marks/Grades
- Institution Name
- Course/Qualification
- Year of passing
- Caste category (if mentioned)
- PWD/EWS certificates
"""
        
        return base_prompt
    
    def _fallback_analysis(self, ocr_text: str) -> Dict[str, Any]:
        """Fallback analysis when OpenAI is not available"""
        return {
            'cleaned_text': ocr_text,
            'extracted_info': {},
            'confidence': 0.3,
            'analysis_status': 'fallback',
            'error': 'OpenAI API unavailable'
        }
    
    def extract_specific_field(self, ocr_text: str, field_name: str, document_type: str = "general") -> Optional[str]:
        """
        Extract a specific field from OCR text using OpenAI
        
        Args:
            ocr_text: Raw OCR text
            field_name: Name of the field to extract
            document_type: Type of document
        
        Returns:
            Extracted field value or None
        """
        if not self.is_available():
            return None
        
        try:
            prompt = f"""
Extract the {field_name} from the following OCR text from a {document_type} document.

OCR Text:
{ocr_text}

Return only the {field_name} value, or "NOT_FOUND" if not found.
Be precise and accurate.
"""
            
            response = self.client.chat.completions.create(
                model=self.model,
                messages=[
                    {"role": "system", "content": "You are an expert at extracting specific information from documents. Return only the requested value."},
                    {"role": "user", "content": prompt}
                ],
                temperature=0.1,
                max_tokens=100
            )
            
            result = response.choices[0].message.content.strip()
            return result if result != "NOT_FOUND" else None
            
        except Exception as e:
            logger.error(f"Failed to extract {field_name}: {e}")
            return None
    
    def improve_text_quality(self, ocr_text: str) -> str:
        """
        Improve the quality of OCR text using OpenAI
        
        Args:
            ocr_text: Raw OCR text
        
        Returns:
            Improved text
        """
        if not self.is_available():
            return ocr_text
        
        try:
            prompt = f"""
Clean up and improve the following OCR text. Fix spelling errors, correct formatting, and make it more readable while preserving all important information.

OCR Text:
{ocr_text}

Return only the cleaned text.
"""
            
            response = self.client.chat.completions.create(
                model=self.model,
                messages=[
                    {"role": "system", "content": "You are an expert at cleaning and improving OCR text quality."},
                    {"role": "user", "content": prompt}
                ],
                temperature=0.1,
                max_tokens=1000
            )
            
            return response.choices[0].message.content.strip()
            
        except Exception as e:
            logger.error(f"Failed to improve text quality: {e}")
            return ocr_text

# Global instance
openai_analyzer = OpenAITextAnalyzer()
