
import re

def test_regex():
    # Proposed Regex: 
    # \d+(?:,\d+)*(\.\d+)? 
    # This allows:
    # 10000
    # 10,000
    # 10,00,000 (Indian)
    # 10.50
    # 10,000.50
    
    pattern = re.compile(r'[$€£₹]?\s*(\d+(?:,\d+)*(?:\.\d+)?)')
    
    test_cases = [
        ("Total: 10000", "10000"),
        ("Amount: $10,000.00", "10,000.00"),
        ("Grand Total: 10,00,000", "10,00,000"),
        ("Balance: 123.45", "123.45"),
        ("Due: ₹ 500", "500"),
        ("Value: 100", "100")
    ]
    
    print("Testing Regex...")
    for input_str, expected in test_cases:
        match = pattern.search(input_str)
        if match:
             extracted = match.group(1)
             print(f"Input: '{input_str}' -> Extracted: '{extracted}' | Expected: '{expected}'")
             assert extracted == expected, f"Failed for '{input_str}'"
        else:
             print(f"Input: '{input_str}' -> NO MATCH")
             assert False, f"No match for '{input_str}'"
             
    print("\nAll Regex Tests Passed!")

if __name__ == "__main__":
    test_regex()
