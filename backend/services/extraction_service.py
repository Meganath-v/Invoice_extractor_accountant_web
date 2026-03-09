import re
import dateparser
import requests
from datetime import datetime

def get_exchange_rate(base='USD', target='INR'):
    try:
        url = f"https://open.er-api.com/v6/latest/{base}"
        response = requests.get(url, timeout=5)
        data = response.json()
        if data and 'rates' in data:
            return data['rates'].get(target, 86.0) # Fallback to 86 if key missing
    except Exception as e:
        print(f"Error fetching exchange rate: {e}")
    return 86.0 # Fallback rate

def detect_currency(text):
    if '₹' in text or 'INR' in text or 'Rs.' in text:
        return 'INR'
    return 'USD'

def extract_vendor(lines):
    # Excluded keywords that might appear at the top but aren't vendor names
    excluded_keywords = [
        "TAX INVOICE", "INVOICE", "BILL TO", "SHIP TO", "DATE", "INVOICE NO", 
        "GSTIN", "PAN NO", "ORIGINAL FOR RECIPIENT", "DUPLICATE FOR TRANSPORTER",
        "ADDRESS", "STREET", "CITY", "STATE", "PIN", "PHONE", "EMAIL", "WEBSITE",
        "BILL FROM" # Added BILL FROM to excluded list
    ]
    
    for i, line in enumerate(lines):
        line_upper = line.upper()
        
        # Special check for "Bill From:" or "Vendor:" to look ahead
        # We do this BEFORE simple exclusion check to ensure we catch the label + next line pattern
        if "BILL FROM" in line_upper or "VENDOR" in line_upper or "FROM:" in line_upper:
             # Check if the line has content after the label
             clean_line = re.sub(r'(BILL FROM|VENDOR|FROM)[:\s]*', '', line_upper).strip()
             if len(clean_line) < 3 and i + 1 < len(lines):
                return lines[i+1].strip()
             # If it has content, use it (e.g. "Vendor: ABC Corp")
             if len(clean_line) >= 3:
                 return clean_line

        # Skip if line contains excluded keywords
        if any(keyword in line_upper for keyword in excluded_keywords):
            continue
        
        # Heuristic: First non-excluded line is likely the vendor
        return line
        
    return None
# Keywords that trigger an invoice number look-up.
# NOTE: 'bill' alone is excluded — only 'bill number/no/#' matches — to avoid 'Bill From:', 'Bill To:'
_INV_LABEL = re.compile(
    r'\b(?:'
    r'invoice\s*(?:number|no\.?|num\.?|#)?|'   # invoice / invoice number / invoice no / invoice #
    r'inv\.?\s*(?:number|no\.?|num\.?|#)?|'    # inv / inv. / inv no
    r'bill\s*(?:number|no\.?|#)|'              # bill number/no/# ONLY (NOT bare 'bill')
    r'receipt\s*(?:number|no\.?|#)|'           # receipt number/no/#
    r'ref(?:erence)?\s*(?:no\.?|#)|'           # ref no / reference no
    r'order\s*(?:number|no\.?|#)'              # order number/no/#
    r')\s*[:#]?\s*',
    re.IGNORECASE
)

# Patterns that look like genuine invoice numbers (must contain at least one non-space character that is alpha OR length >= 3)
_STRONG_INV_PATTERN = re.compile(
    r'\b((?:[A-Za-z]+[-/]?\d{2,}|\d{2,}[-/][A-Za-z\d]+|#\d{2,}|INV[-\s]?\w+|'
    r'[A-Za-z]{1,5}\d{4,}|\d{4,}[A-Za-z]+))\b',
    re.IGNORECASE
)

def _is_valid_invoice_number(candidate: str) -> bool:
    """
    Returns False for candidates that are clearly OCR noise:
    - Only whitespace or empty
    - Pure zeros ('0', '00', '0.00') or other pure numeric noise from table rows
    - Only 1 character
    - Looks like a plain decimal/price (e.g. '0.00', '10.50', '415.00')
    - Common label words
    - Starts with a decimal point
    """
    if not candidate:
        return False
    c = candidate.strip()
    if len(c) < 2:
        return False
    # Reject if it looks like a price/quantity (digits only with possible decimal)
    if re.match(r'^\d+(\.\d+)?$', c):
        # Allow only if it's 4+ pure digits (common invoice numbers like 1001, 20240117)
        if re.match(r'^\d{4,}$', c):
            return True
        return False  # e.g. '0', '1', '415.00', '0.00', etc.
    # Reject label words
    label_words = {'no', 'number', 'num', 'inv', 'invoice', 'ref', 'date', 'total',
                   'amount', 'subtotal', 'tax', 'bill', 'receipt', 'description'}
    if c.lower() in label_words:
        return False
    # Reject multi-word candidates (likely captured a full sentence)
    if len(c.split()) > 3:
        return False
    return True


def _extract_invoice_number(lines: list) -> str | None:
    """
    Multi-strategy invoice number extractor.

    Strategy 1 – Label + same-line value
      Look for lines that contain a recognized label (Invoice No:, Inv #, etc.)
      and extract the value that follows on the SAME line.

    Strategy 2 – Label-only line → look at next non-empty line
      If the label line has no value after it, look at the next line.
      Apply strict validation so table row noise (e.g., '0 1 0.00') is rejected.

    Strategy 3 – Global scan for strong standalone patterns
      Scan all lines for things that look like invoice numbers even without a label:
      INV-001, #10023, ABC-2024-001, etc.
    """
    # ── Strategy 1 & 2: label-driven ────────────────────────────────────
    for i, line in enumerate(lines):
        m = _INV_LABEL.search(line)
        if not m:
            continue

        # Value is whatever follows the label on the same line
        inline_value = line[m.end():].strip()

        if inline_value:
            # Remove any leading special chars
            inline_value = re.sub(r'^[:\s#]+', '', inline_value).strip()
            # Take first token only (avoid capturing trailing junk)
            token = inline_value.split()[0] if inline_value.split() else ''
            if _is_valid_invoice_number(token):
                return token
        else:
            # Strategy 2: look at following lines (up to 3) for the value
            for j in range(i + 1, min(i + 4, len(lines))):
                next_line = lines[j].strip()
                if not next_line:
                    continue
                # If next line looks like another label/header skip it
                if _INV_LABEL.search(next_line):
                    break
                # Take first token and validate
                token = next_line.split()[0] if next_line.split() else ''
                if _is_valid_invoice_number(token):
                    return token
                # If it's total noise (e.g. "0 1 0.00"), stop looking
                break

    # ── Strategy 3: global strong-pattern scan ────────────────────────────
    # Skip lines that are clearly amounts, addresses, or address/header noise
    amount_line = re.compile(r'^\s*[\d,. ]+\s*$')
    # Lines to skip in global scan (they contain real words but aren't invoice numbers)
    _S3_BLOCKLIST = re.compile(
        r'^(?:bill\s*(from|to)|ship\s*(from|to)|address|phone|email|website|gstin|pan|'
        r'description|rate|qty|quantity|total|subtotal|tax|due|amount|date|from|to|'
        r'india|state|city|pin|street|road|nagar|district)\b',
        re.IGNORECASE
    )
    for line in lines:
        if amount_line.match(line):
            continue
        if _S3_BLOCKLIST.match(line):
            continue
        m = _STRONG_INV_PATTERN.search(line)
        if m:
            candidate = m.group(1).strip()
            if _is_valid_invoice_number(candidate):
                return candidate

    return None  # Prefer None over garbage


def extract_data(raw_text):

    """
    Parses raw text to extract structured fields:
    - Invoice Number
    - Date
    - Amounts (Total, Subtotal, Tax)
    - Vendor
    """
    data = {
        "invoice_number": None,
        "date": None,
        "vendor_name": None,
        "total_amount": 0.0,
        "tax_amount": 0.0,
        "subtotal": 0.0,
        "currency": "USD",
        "conversion_rate": 1.0,
        "original_total_amount": 0.0
    }

    lines = raw_text.split('\n')
    cleaned_lines = [line.strip() for line in lines if line.strip()]

    # 1. Vendor Name
    data["vendor_name"] = extract_vendor(cleaned_lines)

    # 2. Invoice Number — multi-strategy with strict validation
    data["invoice_number"] = _extract_invoice_number(cleaned_lines)

    # 3. Date
    # Try finding exact "Invoice Date" or "Inv Date" first
    explicit_date_pattern = re.compile(r'(?:Invoice|Inv)\s+(?:Date|Dated)\s*[:]?\s*(.*)', re.IGNORECASE)
    date_pattern = re.compile(r'(?:Date|Dated)\s*[:]?\s*(.*)', re.IGNORECASE)
    
    # Pass 1: Look for Explicit Invoice Date
    for i, line in enumerate(cleaned_lines):
        match = explicit_date_pattern.search(line)
        if match:
            date_str = match.group(1).strip()
            if date_str:
                parsed_date = dateparser.parse(date_str)
                if parsed_date:
                    data["date"] = parsed_date.date()
                    break
            if not date_str and i + 1 < len(cleaned_lines):
                parsed_date = dateparser.parse(cleaned_lines[i+1])
                if parsed_date:
                    data["date"] = parsed_date.date()
                    break

    # Pass 2: Look for Generic Date
    if not data["date"]:
        for i, line in enumerate(cleaned_lines):
            # Exclude Order Date, Due Date etc if possible, but keep it simple
            if 'order' in line.lower() or 'due' in line.lower():
                continue
            match = date_pattern.search(line)
            if match:
                date_str = match.group(1).strip()
                if date_str:
                    parsed_date = dateparser.parse(date_str)
                    if parsed_date:
                        data["date"] = parsed_date.date()
                        break
                
                # If "Date:" found but empty value, check NEXT line
                if not date_str and i + 1 < len(cleaned_lines):
                    next_line = cleaned_lines[i+1]
                    parsed_date = dateparser.parse(next_line)
                    if parsed_date:
                        data["date"] = parsed_date.date()
                        break
    
    # Fallback: scan for any date-like string if explicit "Date" field not found
    if not data["date"]:
        for line in cleaned_lines:
            # Simple regex for common formats to pass to dateparser
            potential_dates = re.findall(r'\b\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b|\b\d{4}[/-]\d{1,2}[/-]\d{1,2}\b', line)
            for d in potential_dates:
                parsed = dateparser.parse(d)
                if parsed:
                    data["date"] = parsed.date()
                    break
            if data["date"]: break

    # 4. Amounts
    # Look for "Total", "Balance Due", "Amount"
    # Updated to handle Rs. prefix and INR, and various number formats
    money_pattern = re.compile(r'(?:Rs\.?|INR|[$€£₹])?\s*(\d+(?:,\d+)*(?:\.\d+)?)', re.IGNORECASE)
    
    # Heuristics for Total
    # Search from bottom up as Total is usually at the end
    total_keywords = ['Grand Total', 'Balance Due', 'Amount Due', 'Total']
    
    # Iterate backwards by index to allow look-ahead (which is look-next-line, i.e., I+1)
    for i in range(len(cleaned_lines) - 1, -1, -1):
        line = cleaned_lines[i]
        found_keyword = False
        for keyword in total_keywords:
            if keyword.lower() in line.lower():
                # Avoid matching "Subtotal" or "Tax" when looking for generic "Total"
                lower_line = line.lower()
                if "subtotal" in lower_line:
                    continue
                if "tax" in lower_line and "total" not in keyword.lower():
                     continue

                found_keyword = True
                
                # 1. Try finding amount on the same line
                matches = money_pattern.findall(line)
                if matches:
                    try:
                        amount_str = matches[-1].replace(',', '')
                        data["total_amount"] = float(amount_str)
                    except:
                        pass
                
                # 2. If not found, check the NEXT line (i + 1)
                if not data["total_amount"] and i + 1 < len(cleaned_lines):
                    next_line = cleaned_lines[i+1]
                    matches = money_pattern.findall(next_line)
                    if matches:
                        try:
                            # Usually the amount is the only thing or first thing on next line
                            amount_str = matches[0].replace(',', '') 
                            data["total_amount"] = float(amount_str)
                        except:
                            pass
                break
        
        if found_keyword and data["total_amount"]:
            break

    # Tax
    tax_keywords = ['Tax', 'GST', 'VAT', 'IGST', 'CGST', 'SGST']
    for line in cleaned_lines:
        for keyword in tax_keywords:
            if keyword.lower() in line.lower() and 'total' not in line.lower(): # avoid "Total Tax" if it duplicates
                matches = money_pattern.findall(line)
                if matches:
                    try:
                        amount_str = matches[-1].replace(',', '')
                        val = float(amount_str)
                        # Tax generally smaller than total
                        if data["total_amount"] and val < data["total_amount"]:
                            data["tax_amount"] = val
                    except:
                        pass
                break
        if data["tax_amount"]: break
        
    # Subtotal
    subtotal_keywords = ['Subtotal', 'Net Amount']
    for line in cleaned_lines:
        for keyword in subtotal_keywords:
            if keyword.lower() in line.lower():
                matches = money_pattern.findall(line)
                if matches:
                    try:
                        amount_str = matches[-1].replace(',', '')
                        data["subtotal"] = float(amount_str)
                    except:
                        pass
                break

    # Calculate subtotal if missing
    if not data["subtotal"] and data["total_amount"] and data["tax_amount"]:
        data["subtotal"] = data["total_amount"] - data["tax_amount"]

    # 5. Currency Detection & Conversion
    detected_currency = detect_currency(raw_text)
    data["currency"] = detected_currency

    if detected_currency == 'USD':
        rate = get_exchange_rate('USD', 'INR')
        data["conversion_rate"] = rate
        data["original_total_amount"] = data["total_amount"]

        # Convert all amounts to INR
        data["total_amount"] = round(data["total_amount"] * rate, 2)
        if data["tax_amount"]:
            data["tax_amount"] = round(data["tax_amount"] * rate, 2)
        if data["subtotal"]:
            data["subtotal"] = round(data["subtotal"] * rate, 2)

        data["currency"] = 'INR'
    else:
        data["currency"] = 'INR'

    # 6. Line Items
    data["line_items"] = extract_line_items(lines)

    # 7. Fallback Subtotal and Tax from Line Items
    if not data["subtotal"] and data["line_items"]:
        computed_sub = sum((item.get('unit_price') or 0) * (item.get('quantity') or 1) for item in data["line_items"])
        if computed_sub > 0:
            data["subtotal"] = computed_sub

    if not data["tax_amount"] and data["line_items"]:
        computed_tax = sum(item.get('tax_amount') or 0 for item in data["line_items"])
        if computed_tax > 0:
             data["tax_amount"] = computed_tax
             
    # Final sanity check on Subtotal/Tax/Total
    if not data["tax_amount"] and data["total_amount"] and data["subtotal"]:
        data["tax_amount"] = round(data["total_amount"] - data["subtotal"], 2)
    elif not data["subtotal"] and data["total_amount"] and data["tax_amount"]:
        data["subtotal"] = round(data["total_amount"] - data["tax_amount"], 2)

    return data


# ──────────────────────────────────────────────────────────────────────────────
# LINE-ITEM EXTRACTION
# ──────────────────────────────────────────────────────────────────────────────

# Pattern for a table row parsing backward from the end
# Handles rows ending with 3 or 4 amounts (e.g., Qty Price Total OR Rate Qty Tax Total)
_LINE_ROW = re.compile(
    r'^(.+?)\s+'                          # description
    r'([\d,]+(?:\.\d+)?)\s+'              # val 1
    r'([\d,]+(?:\.\d+)?)\s+'              # val 2
    r'(?:([\d,]+(?:\.\d+)?)\s+)?'         # val 3 (optional)
    r'([\d,]+(?:\.\d+)?)\s*$',            # val 4
    re.IGNORECASE
)

# Simpler fallback: "description qty @ price = total" or just a description + single price
_SIMPLE_ROW = re.compile(
    r'^(.+?)\s+([\d,]+(?:\.\d+)?)\s*$',
    re.IGNORECASE
)

# Header keywords to skip
_ITEM_HEADERS = re.compile(
    r'^(description|item|particulars|product|service|rate|qty|quantity|'
    r'unit\s*price|price|amount|total|tax|sno|s\.?no\.?|#)\s*$',
    re.IGNORECASE
)

# Keywords that mean we've left the items section
_SECTION_END = re.compile(
    r'^(subtotal|sub-total|grand\s*total|total|balance\s*due|'
    r'amount\s*due|tax|gst|vat|igst|cgst|sgst|discount)\b',
    re.IGNORECASE
)


def _parse_money(s: str) -> float | None:
    """Parse a money string like '1,000.50' into a float."""
    try:
        return float(s.replace(',', ''))
    except Exception:
        return None


def extract_line_items(lines: list) -> list:
    """
    Extracts invoice line items from OCR text lines.

    Looks for a section that starts with a header row containing
    'description', 'item', 'particulars', 'rate', 'qty', etc.
    and then reads rows until a summary section (Subtotal / Total / GST) begins.

    Returns a list of dicts: [{ description, quantity, unit_price, total_price }]
    """
    items = []

    # Find bounds of the items table
    in_table = False
    header_keywords = {'description', 'item', 'particulars', 'product', 'service',
                       'rate', 'qty', 'quantity', 'price', 'amount', 'total',
                       'line total', 'unit price'}

    for i, line in enumerate(lines):
        stripped = line.strip()
        if not stripped:
            continue

        # Detect table header by checking how many header keywords appear in the line
        words_lc = set(re.findall(r'\w+', stripped.lower()))
        overlap = words_lc & header_keywords
        if not in_table and len(overlap) >= 2:
            in_table = True
            continue  # skip header row itself

        if not in_table:
            continue

        # Stop when we hit summary rows
        if _SECTION_END.match(stripped):
            break

        # Skip lines that are pure amounts (no description)
        if re.match(r'^[\d,.\s]+$', stripped):
            continue

        # Try full pattern: multiple trailing numbers
        m = _LINE_ROW.match(stripped)
        if m:
            desc = m.group(1).strip()
            v1 = _parse_money(m.group(2))
            v2 = _parse_money(m.group(3))
            v3 = _parse_money(m.group(4)) if m.group(4) else None
            v4 = _parse_money(m.group(5))

            total_price = v4
            
            if v3 is not None:
                # Likely Qty, Price, Tax, Total
                qty = v1
                unit_price = v2
                tax_amt = v3
            else:
                # Likely Price, Qty, Total OR Qty, Price, Total
                # Qty is usually smaller and an integer-like value
                tax_amt = 0.0
                if v1 > v2 and v2 < 100:
                    unit_price = v1
                    qty = v2
                else:
                    qty = v1
                    unit_price = v2

            if desc and len(desc) > 1 and total_price is not None:
                items.append({
                    'description': desc,
                    'quantity': qty,
                    'unit_price': unit_price,
                    'tax_amount': tax_amt,
                    'total_price': total_price,
                })
            continue

        # Try simpler pattern: description  total_price
        m2 = _SIMPLE_ROW.match(stripped)
        if m2:
            desc = m2.group(1).strip()
            price = _parse_money(m2.group(2))
            # Skip if description is just a single word that looks like a header
            if desc and len(desc) > 2 and price is not None and not _ITEM_HEADERS.match(desc):
                items.append({
                    'description': desc,
                    'quantity': None,
                    'unit_price': None,
                    'total_price': price,
                })

    return items

