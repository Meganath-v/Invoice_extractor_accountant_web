
import sys
import os

# Add backend to sys.path
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from services.extraction_service import extract_data

def test_vendor_extraction_rz():
    print("Testing Vendor Extraction (RZ Electronics)...")
    raw_text = """
TAX INVOICE
INVOICE NO : 1234
DATE : 0507-2024
ADDRESS: 123 Fake St, Some City
RZ ELECTRONICS
132 Street, City, State, PIN
GSTIN: AAA213465
Total Amount (₹ - In Words):
Grand Total 11,800.00
    """
    data = extract_data(raw_text)
    print(f"Vendor: {data['vendor_name']}")
    print(f"Currency: {data['currency']}")
    print(f"Total: {data['total_amount']}")
    
    assert data['vendor_name'] == 'RZ ELECTRONICS', f"Expected 'RZ ELECTRONICS', got '{data['vendor_name']}'"
    # It might detect INR if ₹ is present
    # assert data['currency'] == 'INR' 

def test_usd_conversion():
    print("\nTesting USD Conversion...")
    raw_text = """
INVOICE
Vendor: US Tech Store
Date: 2023-10-27
Total: $100.00
    """
    data = extract_data(raw_text)
    print(f"Vendor: {data['vendor_name']}")
    print(f"Currency: {data['currency']}")
    print(f"Total: {data['total_amount']}")
    print(f"Original Total: {data['original_total_amount']}")
    print(f"Rate: {data['conversion_rate']}")

    assert data['currency'] == 'INR', "Should be converted to INR"
    assert data['original_total_amount'] == 100.0
    assert data['total_amount'] > 8000, "Should be converted to > 8000 INR"

if __name__ == "__main__":
    try:
        test_vendor_extraction_rz()
        test_usd_conversion()
        print("\nAll tests passed!")
    except AssertionError as e:
        print(f"\nTest Failed: {e}")
    except Exception as e:
        print(f"\nAn error occurred: {e}")
