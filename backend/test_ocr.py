import sys
import os
sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from services.ocr_service import extract_text
from services.extraction_service import extract_data

image_path = sys.argv[1]
print(f"Extracting text from {image_path}...")
text = extract_text(image_path)
print("--- RAW TEXT ---")
print(text)
print("--- EXTRACTION ---")
data = extract_data(text)
import json
print(json.dumps(data, indent=2, default=str))
