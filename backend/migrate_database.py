#!/usr/bin/env python3
"""
Database migration script to add new columns to existing candidates table
"""

import sqlite3
import os

DATABASE = "candidates.db"

def migrate_database():
    """Add new columns to the candidates table"""
    try:
        conn = sqlite3.connect(DATABASE)
        cursor = conn.cursor()
        
        # Check if new columns already exist
        cursor.execute("PRAGMA table_info(candidates)")
        columns = [column[1] for column in cursor.fetchall()]
        
        new_columns = [
            ('aadhar_id', 'TEXT'),
            ('caste', 'TEXT'),
            ('gate_score', 'REAL'),
            ('tenth_mark', 'REAL'),
            ('twelfth_mark', 'REAL'),
            ('pwd_certificate', 'BOOLEAN'),
            ('ews_certificate', 'BOOLEAN')
        ]
        
        for column_name, column_type in new_columns:
            if column_name not in columns:
                print(f"Adding column: {column_name}")
                cursor.execute(f"ALTER TABLE candidates ADD COLUMN {column_name} {column_type}")
            else:
                print(f"Column {column_name} already exists")
        
        conn.commit()
        conn.close()
        
        print("✅ Database migration completed successfully!")
        return True
        
    except Exception as e:
        print(f"❌ Database migration failed: {e}")
        return False

if __name__ == "__main__":
    migrate_database()
