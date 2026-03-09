import sys
import os
sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from services.extraction_service import extract_data

text = """
Flipkart
Contact us: 1800 208 9898 || cs@flipkart.com
Tax Invoice # F0P7Y02017-00242218
Tech Connect Retail Private Limited, Warehouse Address: Plot no 317 (P), 318 (P), 319 (P),Off jigani link road industrial area,Jigani Hobli,Anekal Taluk, , Bangalore, Karnataka, India - 560105

Order ID: OD307225790432423000
Order Date: 02-10-2016
Invoice Date: 06-10-2016
VAT/TIN: 29041319093
CST #:

Billing Address
Ranjan Kumar
Silver Star Appartment,Flat no.B-302,
Plot no. 50,63,64,65
Sector-18,Kamothe, .
PANVEL 410209 Maharashtra
Phone: 9769902936

Shipping Address
Ranjan Kumar
Silver Star Appartment,Flat no.B-302,
Plot no. 50,63,64,65
Sector-18,Kamothe, .
PANVEL 410209 Maharashtra
Phone: 9769902936

Product Title Qty Price (₹) Tax (₹) Total (₹)
Smartwatches FSN: SMWEF36JCZJJ4AMB Motorola Moto 360 2nd Gen (46 mm) for Men Cognac Smartwatch 1 15733.65 865.35 16599.00
Price is inclusive of Promotional Discount of Rs -4400.00, 5.50% CST

Total 1 15733.65 865.35 16599.00
Grand Total ₹ 16599.00

This is a computer generated invoice. No signature required.
"""

data = extract_data(text)
import json
with open('debug_output.json', 'w', encoding='utf-8') as f:
    json.dump(data, f, indent=2, default=str)
