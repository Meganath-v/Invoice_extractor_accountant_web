from flask import Blueprint, request, jsonify, current_app, send_from_directory, Response
from werkzeug.utils import secure_filename
import os
import csv
import io
from extensions import db
from models import Invoice, Vendor, InvoiceItem, ProcessingLog
from services.ocr_service import extract_text
from services.extraction_service import extract_data
from services.validation_service import ValidationService
from datetime import datetime
from sqlalchemy import func

main_bp = Blueprint('main', __name__)

def allowed_file(filename):
    return '.' in filename and \
           filename.rsplit('.', 1)[1].lower() in current_app.config['ALLOWED_EXTENSIONS']

def log_event(invoice_id, event, message, level='INFO'):
    try:
        entry = ProcessingLog(invoice_id=invoice_id, event=event, message=message, level=level)
        db.session.add(entry)
        db.session.commit()
    except Exception:
        pass

def _process_invoice_file(file, filename=None):
    """Core processing logic — runs OCR, extraction, validation. Returns (invoice, validation_result)."""
    if filename is None:
        filename = secure_filename(file.filename)

    upload_path = os.path.join(current_app.config['UPLOAD_FOLDER'], filename)
    file.save(upload_path)

    # Duplicate invoice number check (warn, not block)
    duplicate_warning = None

    new_invoice = Invoice(original_filename=filename, file_path=upload_path, status='PROCESSING')
    db.session.add(new_invoice)
    db.session.commit()
    log_event(new_invoice.id, 'UPLOADED', f'File {filename} uploaded.')

    # OCR
    raw_text = extract_text(upload_path)
    log_event(new_invoice.id, 'OCR_COMPLETE', f'Extracted {len(raw_text)} characters.')

    # Extraction
    extracted_data = extract_data(raw_text)
    log_event(new_invoice.id, 'EXTRACTED',
              f'Vendor={extracted_data.get("vendor_name")}, '
              f'Total={extracted_data.get("total_amount")}, '
              f'InvNo={extracted_data.get("invoice_number")}')

    # Duplicate detection
    inv_no = extracted_data.get('invoice_number')
    if inv_no:
        existing = Invoice.query.filter_by(invoice_number=inv_no).filter(Invoice.id != new_invoice.id).first()
        if existing:
            duplicate_warning = f'Invoice number {inv_no} already exists (Invoice #{existing.id})'
            log_event(new_invoice.id, 'DUPLICATE_DETECTED', duplicate_warning, level='WARNING')

    # Validation
    validation_result = ValidationService.validate_invoice(extracted_data)
    if duplicate_warning:
        validation_result['warnings'].append(duplicate_warning)
    if validation_result['warnings']:
        log_event(new_invoice.id, 'VALIDATED',
                  f'Warnings: {"; ".join(validation_result["warnings"])}', level='WARNING')
    else:
        log_event(new_invoice.id, 'VALIDATED', 'No validation issues.')

    # Populate invoice record
    new_invoice.invoice_number = extracted_data.get('invoice_number')
    new_invoice.date = extracted_data.get('date')
    new_invoice.total_amount = extracted_data.get('total_amount')
    new_invoice.tax_amount = extracted_data.get('tax_amount')
    new_invoice.subtotal = extracted_data.get('subtotal')
    new_invoice.currency = extracted_data.get('currency', 'INR')

    # Vendor
    vendor_name = extracted_data.get('vendor_name')
    if vendor_name:
        vendor = Vendor.query.filter_by(name=vendor_name).first()
        if not vendor:
            vendor = Vendor(name=vendor_name)
            db.session.add(vendor)
            db.session.commit()
        new_invoice.vendor_id = vendor.id

    new_invoice.status = 'REVIEW_REQUIRED' if validation_result['warnings'] else 'PROCESSED'

    # Save line items
    for item_data in extracted_data.get('line_items', []):
        item = InvoiceItem(
            invoice_id=new_invoice.id,
            description=item_data.get('description'),
            quantity=item_data.get('quantity'),
            unit_price=item_data.get('unit_price'),
            total_price=item_data.get('total_price')
        )
        db.session.add(item)

    db.session.commit()
    return new_invoice, validation_result, extracted_data


# ── Single Upload ──────────────────────────────────────────────────────────
@main_bp.route('/api/upload', methods=['POST'])
def upload_file():
    if 'file' not in request.files:
        return jsonify({'error': 'No file part'}), 400
    file = request.files['file']
    if file.filename == '':
        return jsonify({'error': 'No selected file'}), 400
    if not allowed_file(file.filename):
        return jsonify({'error': 'File type not allowed. Supported: PNG, JPG, JPEG, PDF'}), 400

    try:
        inv, validation, extracted = _process_invoice_file(file)
        return jsonify({
            'message': 'File processed successfully',
            'invoice': inv.to_dict(),
            'validation': validation,
            'extraction_meta': {
                'conversion_rate': extracted.get('conversion_rate'),
                'original_total_amount': extracted.get('original_total_amount'),
                'line_items_count': len(extracted.get('line_items', [])),
            }
        }), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500


# ── Batch Upload ───────────────────────────────────────────────────────────
@main_bp.route('/api/upload/batch', methods=['POST'])
def upload_batch():
    """Upload multiple invoice files in one request."""
    if 'files' not in request.files:
        return jsonify({'error': 'No files in request'}), 400

    files = request.files.getlist('files')
    if not files:
        return jsonify({'error': 'No files provided'}), 400

    results = []
    errors = []

    for file in files:
        if file.filename == '' or not allowed_file(file.filename):
            errors.append({'filename': file.filename, 'error': 'Invalid or unsupported file'})
            continue
        try:
            inv, validation, extracted = _process_invoice_file(file)
            results.append({
                'filename': file.filename,
                'invoice': inv.to_dict(),
                'validation': validation,
            })
        except Exception as e:
            errors.append({'filename': file.filename, 'error': str(e)})

    return jsonify({
        'processed': len(results),
        'failed': len(errors),
        'results': results,
        'errors': errors,
    }), 200


# ── Invoices CRUD ──────────────────────────────────────────────────────────
@main_bp.route('/api/invoices', methods=['GET'])
def get_invoices():
    status_filter = request.args.get('status')
    vendor_filter = request.args.get('vendor_id')
    date_from = request.args.get('date_from')
    date_to = request.args.get('date_to')
    search = request.args.get('search', '').strip()
    page = int(request.args.get('page', 1))
    per_page = int(request.args.get('per_page', 50))

    query = Invoice.query.order_by(Invoice.created_at.desc())

    if status_filter and status_filter != 'ALL':
        query = query.filter_by(status=status_filter)
    if vendor_filter:
        query = query.filter_by(vendor_id=vendor_filter)
    if date_from:
        try:
            query = query.filter(Invoice.date >= datetime.fromisoformat(date_from).date())
        except Exception:
            pass
    if date_to:
        try:
            query = query.filter(Invoice.date <= datetime.fromisoformat(date_to).date())
        except Exception:
            pass
    if search:
        query = query.join(Vendor, isouter=True).filter(
            db.or_(
                Invoice.invoice_number.ilike(f'%{search}%'),
                Vendor.name.ilike(f'%{search}%')
            )
        )

    total = query.count()
    invoices = query.offset((page - 1) * per_page).limit(per_page).all()
    return jsonify({
        'invoices': [inv.to_dict() for inv in invoices],
        'total': total,
        'page': page,
        'per_page': per_page,
        'pages': (total + per_page - 1) // per_page,
    })


@main_bp.route('/api/invoices/<int:id>', methods=['GET'])
def get_invoice(id):
    invoice = Invoice.query.get_or_404(id)
    return jsonify(invoice.to_dict())


@main_bp.route('/api/invoices/<int:id>', methods=['PUT'])
def update_invoice(id):
    invoice = Invoice.query.get_or_404(id)
    data = request.json

    if 'invoice_number' in data:
        invoice.invoice_number = data['invoice_number']
    if 'total_amount' in data:
        invoice.total_amount = data['total_amount']
    if 'subtotal' in data:
        invoice.subtotal = data['subtotal']
    if 'tax_amount' in data:
        invoice.tax_amount = data['tax_amount']
    if 'currency' in data:
        invoice.currency = data['currency']
    if 'date' in data:
        try:
            invoice.date = datetime.fromisoformat(data['date'].split('T')[0]).date() if data['date'] else None
        except Exception:
            pass
    if 'vendor_name' in data:
        vendor_name = data.get('vendor_name')
        if vendor_name:
            vendor = Vendor.query.filter_by(name=vendor_name).first()
            if not vendor:
                vendor = Vendor(name=vendor_name)
                db.session.add(vendor)
                db.session.commit()
            invoice.vendor_id = vendor.id
    if 'status' in data:
        invoice.status = data['status']
    if 'notes' in data:
        invoice.notes = data['notes']

    db.session.commit()
    log_event(invoice.id, 'APPROVED', f'Manually reviewed. Status={invoice.status}')
    return jsonify(invoice.to_dict())


@main_bp.route('/api/invoices/<int:id>', methods=['DELETE'])
def delete_invoice(id):
    invoice = Invoice.query.get_or_404(id)
    filename = invoice.original_filename
    try:
        if invoice.file_path and os.path.exists(invoice.file_path):
            os.remove(invoice.file_path)
    except Exception as e:
        current_app.logger.warning(f'Could not remove file: {e}')

    log_event(invoice.id, 'DELETED', f'Invoice {filename} deleted.')
    db.session.delete(invoice)
    db.session.commit()
    return jsonify({'message': f'Invoice {id} deleted successfully'}), 200


# ── Duplicate Check ────────────────────────────────────────────────────────
@main_bp.route('/api/invoices/check-duplicate', methods=['GET'])
def check_duplicate():
    inv_no = request.args.get('invoice_number', '').strip()
    if not inv_no:
        return jsonify({'is_duplicate': False}), 200
    existing = Invoice.query.filter_by(invoice_number=inv_no).first()
    return jsonify({
        'is_duplicate': existing is not None,
        'existing_id': existing.id if existing else None,
    })


# ── Stats ──────────────────────────────────────────────────────────────────
@main_bp.route('/api/invoices/stats', methods=['GET'])
def get_stats():
    total = Invoice.query.count()
    processed = Invoice.query.filter_by(status='PROCESSED').count()
    review_required = Invoice.query.filter_by(status='REVIEW_REQUIRED').count()
    failed = Invoice.query.filter_by(status='FAILED').count()
    processing = Invoice.query.filter_by(status='PROCESSING').count()

    total_value_result = db.session.query(func.sum(Invoice.total_amount)).scalar()
    total_value = round(total_value_result or 0.0, 2)
    avg_result = db.session.query(func.avg(Invoice.total_amount)).scalar()
    avg_value = round(avg_result or 0.0, 2)
    vendor_count = Vendor.query.count()

    return jsonify({
        'total_invoices': total,
        'by_status': {
            'PROCESSED': processed,
            'REVIEW_REQUIRED': review_required,
            'FAILED': failed,
            'PROCESSING': processing,
        },
        'total_value_inr': total_value,
        'average_value_inr': avg_value,
        'total_vendors': vendor_count,
    })


# ── Analytics ──────────────────────────────────────────────────────────────
@main_bp.route('/api/analytics/monthly', methods=['GET'])
def analytics_monthly():
    """Monthly invoice count and total value for the past 12 months."""
    rows = db.session.query(
        func.strftime('%Y-%m', Invoice.created_at).label('month'),
        func.count(Invoice.id).label('count'),
        func.sum(Invoice.total_amount).label('total'),
    ).group_by('month').order_by('month').all()

    return jsonify([
        {'month': r.month, 'count': r.count, 'total': round(r.total or 0, 2)}
        for r in rows
    ])


@main_bp.route('/api/analytics/by-vendor', methods=['GET'])
def analytics_by_vendor():
    """Top vendors by total invoice value."""
    rows = db.session.query(
        Vendor.name,
        func.count(Invoice.id).label('invoice_count'),
        func.sum(Invoice.total_amount).label('total_value'),
    ).join(Invoice, isouter=True).group_by(Vendor.id).order_by(
        func.sum(Invoice.total_amount).desc()
    ).limit(10).all()

    return jsonify([
        {
            'vendor': r.name,
            'invoice_count': r.invoice_count,
            'total_value': round(r.total_value or 0, 2),
        }
        for r in rows
    ])


@main_bp.route('/api/analytics/by-status', methods=['GET'])
def analytics_by_status():
    """Invoice count per status (for pie chart)."""
    rows = db.session.query(
        Invoice.status,
        func.count(Invoice.id).label('count'),
        func.sum(Invoice.total_amount).label('total'),
    ).group_by(Invoice.status).all()

    return jsonify([
        {'status': r.status, 'count': r.count, 'total': round(r.total or 0, 2)}
        for r in rows
    ])


# ── Vendors ────────────────────────────────────────────────────────────────
@main_bp.route('/api/vendors', methods=['GET'])
def get_vendors():
    rows = db.session.query(
        Vendor,
        func.count(Invoice.id).label('invoice_count'),
        func.sum(Invoice.total_amount).label('total_value'),
    ).outerjoin(Invoice).group_by(Vendor.id).order_by(Vendor.name).all()

    return jsonify([
        {
            **v.to_dict(),
            'invoice_count': count,
            'total_value': round(total or 0, 2),
        }
        for v, count, total in rows
    ])


@main_bp.route('/api/vendors/<int:id>', methods=['GET'])
def get_vendor(id):
    vendor = Vendor.query.get_or_404(id)
    invoices = Invoice.query.filter_by(vendor_id=id).order_by(Invoice.created_at.desc()).all()
    return jsonify({
        **vendor.to_dict(),
        'invoices': [inv.to_dict() for inv in invoices],
    })


@main_bp.route('/api/vendors/<int:id>', methods=['DELETE'])
def delete_vendor(id):
    """
    Delete a vendor.
    Query param: ?delete_invoices=true  → also deletes all linked invoices + files.
    Default (false)                     → keeps invoices but sets vendor_id = NULL.
    """
    vendor = Vendor.query.get_or_404(id)
    vendor_name = vendor.name
    also_delete_invoices = request.args.get('delete_invoices', 'false').lower() == 'true'

    linked_invoices = Invoice.query.filter_by(vendor_id=id).all()

    if also_delete_invoices:
        for inv in linked_invoices:
            try:
                if inv.file_path and os.path.exists(inv.file_path):
                    os.remove(inv.file_path)
            except Exception as e:
                current_app.logger.warning(f'Could not remove file for invoice {inv.id}: {e}')
            db.session.delete(inv)
        db.session.flush()
    else:
        # Preserve invoices — just unlink them from this vendor
        for inv in linked_invoices:
            inv.vendor_id = None
        db.session.flush()

    db.session.delete(vendor)
    db.session.commit()

    return jsonify({
        'message': f'Vendor "{vendor_name}" deleted.',
        'invoices_deleted': len(linked_invoices) if also_delete_invoices else 0,
        'invoices_unlinked': 0 if also_delete_invoices else len(linked_invoices),
    }), 200



# ── Export ─────────────────────────────────────────────────────────────────
@main_bp.route('/api/invoices/export/csv', methods=['GET'])
def export_csv():
    invoices = Invoice.query.order_by(Invoice.created_at.desc()).all()
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow([
        'ID', 'Invoice Number', 'Date', 'Vendor', 'Subtotal (INR)',
        'Tax Amount (INR)', 'Total Amount (INR)', 'Currency', 'Status',
        'Items Count', 'Uploaded At'
    ])
    for inv in invoices:
        writer.writerow([
            inv.id,
            inv.invoice_number or '',
            inv.date.isoformat() if inv.date else '',
            inv.vendor.name if inv.vendor else '',
            inv.subtotal or 0.0,
            inv.tax_amount or 0.0,
            inv.total_amount or 0.0,
            inv.currency or 'INR',
            inv.status,
            len(inv.items),
            inv.created_at.isoformat(),
        ])
    output.seek(0)
    return Response(
        output.getvalue(),
        mimetype='text/csv',
        headers={
            'Content-Disposition': f'attachment; filename=invoices_{datetime.now().strftime("%Y%m%d_%H%M%S")}.csv'
        }
    )

@main_bp.route('/api/invoices/export/excel', methods=['GET'])
def export_excel():
    import openpyxl
    from openpyxl.utils import get_column_letter
    
    invoices = Invoice.query.order_by(Invoice.created_at.desc()).all()
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Invoices"
    
    headers = [
        'ID', 'Invoice Number', 'Date', 'Vendor', 'Subtotal (INR)',
        'Tax Amount (INR)', 'Total Amount (INR)', 'Currency', 'Status',
        'Items Count', 'Uploaded At'
    ]
    ws.append(headers)
    
    # Auto-adjust column widths initially
    for col in range(1, len(headers) + 1):
        ws.column_dimensions[get_column_letter(col)].width = 18

    for inv in invoices:
        ws.append([
            inv.id,
            inv.invoice_number or '',
            inv.date.isoformat() if inv.date else '',
            inv.vendor.name if inv.vendor else '',
            inv.subtotal or 0.0,
            inv.tax_amount or 0.0,
            inv.total_amount or 0.0,
            inv.currency or 'INR',
            inv.status,
            len(inv.items),
            inv.created_at.isoformat(),
        ])
        
    output = io.BytesIO()
    wb.save(output)
    output.seek(0)
    
    return Response(
        output.getvalue(),
        mimetype='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        headers={
            'Content-Disposition': f'attachment; filename=invoices_{datetime.now().strftime("%Y%m%d_%H%M%S")}.xlsx'
        }
    )


# ── Audit Logs ──────────────────────────────────────────────────────────────
@main_bp.route('/api/invoices/<int:id>/logs', methods=['GET'])
def get_invoice_logs(id):
    logs = ProcessingLog.query.filter_by(invoice_id=id).order_by(ProcessingLog.created_at.asc()).all()
    return jsonify([log.to_dict() for log in logs])


# ── Health ─────────────────────────────────────────────────────────────────
@main_bp.route('/uploads/<filename>')
def uploaded_file(filename):
    return send_from_directory(current_app.config['UPLOAD_FOLDER'], filename)
