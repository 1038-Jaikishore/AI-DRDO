#!/usr/bin/env python3

import os
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

class Config:
    """Configuration settings for the AI-DRDO application"""
    
    # OpenAI Configuration
    OPENAI_API_KEY = os.getenv('OPENAI_API_KEY')
    OPENAI_MODEL = os.getenv('OPENAI_MODEL', 'gpt-3.5-turbo')
    ENABLE_OPENAI = os.getenv('ENABLE_OPENAI', 'true').lower() == 'true'
    
    # Database Configuration
    DATABASE = 'instance/app.db'
    
    # Upload Configuration
    UPLOAD_FOLDER = 'uploads'
    MAX_CONTENT_LENGTH = 16 * 1024 * 1024  # 16MB max file size
    ALLOWED_EXTENSIONS = {'png', 'jpg', 'jpeg', 'pdf'}
    
    # OCR Configuration
    OCR_CONFIDENCE_THRESHOLD = 0.6
    ENABLE_OPENAI_ENHANCEMENT = True
    
    # Verification Configuration
    SIMILARITY_THRESHOLD = 0.8
    FRAUD_DETECTION_ENABLED = True
    
    @classmethod
    def is_openai_available(cls):
        """Check if OpenAI is properly configured"""
        return cls.OPENAI_API_KEY and cls.ENABLE_OPENAI
    
    @classmethod
    def get_openai_config(cls):
        """Get OpenAI configuration"""
        return {
            'api_key': cls.OPENAI_API_KEY,
            'model': cls.OPENAI_MODEL,
            'enabled': cls.is_openai_available()
        }
