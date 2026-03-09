from datetime import datetime

class ValidationService:
    @staticmethod
    def validate_invoice(data):
        """
        Validates extracted invoice data.
        Returns a list of validation errors/warnings.
        """
        errors = []
        warnings = []

        # 1. Date Validation
        if not data.get('date'):
            warnings.append("Invoice date could not be extracted.")
        else:
            try:
                # Check if date is in the future (allow small buffer for timezone diffs)
                if isinstance(data['date'], str):
                     # Parse if string (though extraction service returns date object usually)
                     pass 
                elif data['date'] > datetime.now().date():
                    warnings.append(f"Invoice date {data['date']} is in the future.")
            except Exception as e:
                errors.append(f"Date validation error: {e}")

        # 2. Amount Validation
        total = data.get('total_amount', 0.0)
        subtotal = data.get('subtotal', 0.0)
        tax = data.get('tax_amount', 0.0)

        if total == 0:
             warnings.append("Total amount is 0 or could not be extracted.")
        
        # Check math if all present
        if total and subtotal and tax:
            calculated_total = subtotal + tax
            # Allow small float diff
            if abs(calculated_total - total) > 0.05:
                warnings.append(f"Mathematical mismatch: Subtotal ({subtotal}) + Tax ({tax}) != Total ({total})")

        # 3. Vendor Validation
        if not data.get('vendor_name'):
            warnings.append("Vendor name could not be extracted.")

        return {
            "is_valid": len(errors) == 0, # Strict validity based on critical errors
            "errors": errors,
            "warnings": warnings
        }
