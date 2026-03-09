
import sys
import os
from extensions import db
from models import Invoice, Vendor
from flask import Flask
from config import Config
from services.ocr_service import extract_text
from services.extraction_service import extract_data

def create_app():
    app = Flask(__name__)
    app.config.from_object(Config)
    db.init_app(app)
    return app

def debug_specific_file():
    filename = "healthverse-0000001-1771322882.pdf"
    file_path = os.path.join(os.getcwd(), 'uploads', filename)
    
    print(f"Debugging File: {filename}")
    print(f"Path: {file_path}")
    
    if os.path.exists(file_path):
        print(f"\nFile exists. Extracting text...")
        text = extract_text(file_path)
        print("-" * 40)
        print("RAW TEXT START")
        print(text)
        print("-" * 40)
        
        print("\nExtracting Data...")
        data = extract_data(text)
        print(f"Vendor: {data.get('vendor_name')}")
        print(f"Invoice Number: {data.get('invoice_number')}")
        print(f"Date: {data.get('date')}")
        print(f"Total Amount: {data.get('total_amount')}")
        print(f"Currency: {data.get('currency')}")
    else:
        print(f"File not found at {file_path}")

if __name__ == "__main__":
    # Redirect stdout to a file to avoid encoding issues
    with open("debug_result.txt", "w", encoding="utf-8") as f:
        original_stdout = sys.stdout
        sys.stdout = f
        try:
            debug_specific_file()
        finally:
            sys.stdout = original_stdout
            print("Debug finished. Check debug_result.txt")
