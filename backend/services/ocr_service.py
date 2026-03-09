try:
    from PIL import Image, ImageOps, ImageFilter, ImageEnhance
except ImportError:
    import Image

import pytesseract
from flask import current_app
import os
import pypdf
from pdf2image import convert_from_path

def preprocess_image(image_path_or_img):
    """
    Reads image using Pillow (or accepts a PIL Image), applies:
      - Grayscale conversion
      - Contrast enhancement (x2)
      - Sharpening
      - Light auto-level (normalize)
    Returns processed PIL Image.
    """
    try:
        if isinstance(image_path_or_img, str):
            img = Image.open(image_path_or_img)
        else:
            img = image_path_or_img

        # 1. Grayscale
        gray = ImageOps.grayscale(img)

        # 2. Boost contrast significantly for better OCR
        enhancer = ImageEnhance.Contrast(gray)
        gray = enhancer.enhance(2.0)

        # 3. Sharpen to improve edge clarity
        sharpener = ImageEnhance.Sharpness(gray)
        gray = sharpener.enhance(2.5)

        # 4. Auto-level (equalize histogram) to normalize uneven lighting
        gray = ImageOps.autocontrast(gray, cutoff=1)

        return gray
    except Exception as e:
        print(f"Preprocessing Error: {e}")
        return None


def extract_text_from_pdf(pdf_path):
    text = ""
    try:
        # 1. Try digital extraction first (pypdf)
        reader = pypdf.PdfReader(pdf_path)
        for page in reader.pages:
            extracted = page.extract_text()
            if extracted:
                text += extracted + "\n"

        # If sufficient text found, return it
        if len(text.strip()) > 50:
            return text

        # 2. If empty or too little text (likely scanned), use OCR (pdf2image)
        print("PDF appears scanned. Switching to OCR...")
        images = convert_from_path(pdf_path, dpi=300)  # Higher DPI for better OCR

        ocr_text = ""
        tess_cmd = current_app.config.get('TESSERACT_CMD')
        if tess_cmd:
            pytesseract.pytesseract.tesseract_cmd = tess_cmd

        custom_config = r'--oem 3 --psm 6 -c preserve_interword_spaces=1'

        for image in images:
            processed = preprocess_image(image)
            if processed is None:
                processed = ImageOps.grayscale(image)
            page_text = pytesseract.image_to_string(processed, config=custom_config)
            ocr_text += page_text + "\n"

        return ocr_text

    except Exception as e:
        print(f"PDF Extraction Error: {e}")
        return text


def extract_text(file_path):
    """
    Main function to extract text from a file (Image or PDF).
    """
    try:
        if not os.path.exists(file_path):
            return ""

        _, ext = os.path.splitext(file_path)
        ext = ext.lower()

        if ext == '.pdf':
            return extract_text_from_pdf(file_path)

        # Image Handling
        tess_cmd = current_app.config.get('TESSERACT_CMD')
        if tess_cmd:
            pytesseract.pytesseract.tesseract_cmd = tess_cmd

        processed_img = preprocess_image(file_path)
        if not processed_img:
            from PIL import Image as PILImage
            processed_img = ImageOps.grayscale(PILImage.open(file_path))

        custom_config = r'--oem 3 --psm 6 -c preserve_interword_spaces=1'
        text = pytesseract.image_to_string(processed_img, config=custom_config)

        return text
    except Exception as e:
        print(f"OCR Main Error: {e}")
        return ""
