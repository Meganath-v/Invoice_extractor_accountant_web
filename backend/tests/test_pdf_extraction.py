
import sys
import os
from unittest.mock import MagicMock, patch

# Add backend to sys.path
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from services.ocr_service import extract_text

from flask import Flask

def create_test_app():
    app = Flask(__name__)
    app.config['TESSERACT_CMD'] = '/usr/bin/tesseract'
    return app

def test_digital_pdf_extraction():
    print("Testing Digital PDF Extraction (pypdf)...")
    
    app = create_test_app()
    with app.app_context():
        with patch('services.ocr_service.pypdf.PdfReader') as MockReader:
            # Mock behavior
            mock_page = MagicMock()
            mock_page.extract_text.return_value = "This is a digital PDF content."
            
            mock_reader_instance = MagicMock()
            mock_reader_instance.pages = [mock_page]
            MockReader.return_value = mock_reader_instance
            
            # Mock os.path.exists and splitext
            with patch('os.path.exists', return_value=True):
                with patch('os.path.splitext', return_value=('files/test', '.pdf')):
                     result = extract_text('files/test.pdf')
                     
    print(f"Result: {result}")
    assert "Digital PDF content" in result
    print("PASS")

def test_scanned_pdf_fallback():
    print("\nTesting Scanned PDF Fallback (pdf2image + ocr)...")
    
    app = create_test_app()
    with app.app_context():
        with patch('services.ocr_service.pypdf.PdfReader') as MockReader:
            # Mock empty digital content
            mock_page = MagicMock()
            mock_page.extract_text.return_value = ""
            
            mock_reader_instance = MagicMock()
            mock_reader_instance.pages = [mock_page]
            MockReader.return_value = mock_reader_instance
            
            # Mock pdf2image and pytesseract
            with patch('services.ocr_service.convert_from_path') as MockConvert:
                # Return dummy image object
                MockConvert.return_value = [MagicMock()] 
                
                with patch('services.ocr_service.pytesseract.image_to_string') as MockOCR:
                    MockOCR.return_value = "Scanned Content Found"
                    
                    with patch('os.path.exists', return_value=True):
                        with patch('services.ocr_service.ImageOps.grayscale') as MockGray:
                             with patch('os.path.splitext', return_value=('files/test', '.pdf')):
                                 result = extract_text('files/test.pdf')

    print(f"Result: {result}")
    assert "Scanned Content Found" in result
    print("PASS")

if __name__ == "__main__":
    print("Running Tests...")
    try:
        test_digital_pdf_extraction()
        print("Digital PDF Test - SUCCESS")
    except Exception as e:
        print(f"Digital PDF Test - FAILED: {e}")

    try:
        test_scanned_pdf_fallback()
        print("Scanned PDF Test - SUCCESS")
    except Exception as e:
        print(f"Scanned PDF Test - FAILED: {e}")
