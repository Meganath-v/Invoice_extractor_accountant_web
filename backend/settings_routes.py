"""
Settings Blueprint – GET/PUT /api/settings
Stores key-value pairs in the SQLite app_settings table.
Default values are seeded on first startup.
"""
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required
from extensions import db
from models import AppSettings

settings_bp = Blueprint('settings', __name__)

# Default settings with metadata for the UI
DEFAULTS = {
    'ocr_dpi':             ('300',        'int',    'DPI used when converting scanned PDFs'),
    'ocr_contrast':        ('2.0',        'float',  'Contrast enhancement factor (1.0 = no change)'),
    'ocr_sharpen':         ('2.5',        'float',  'Sharpening factor (1.0 = no change)'),
    'default_currency':    ('INR',        'string', 'Default currency for new invoices'),
    'auto_approve':        ('false',      'bool',   'Auto-approve invoices with no validation warnings'),
    'delete_confirm':      ('true',       'bool',   'Show confirmation dialog before deleting'),
    'items_per_page':      ('50',         'int',    'Number of invoices shown per page'),
    'fallback_rate':       ('86.0',       'float',  'Fallback USD→INR rate when API is unavailable'),
    'company_name':        ('Invoicify',  'string', 'Company name shown in exports and headers'),
    'company_email':       ('',           'string', 'Company contact email'),
    'csv_include_items':   ('false',      'bool',   'Include line items when exporting CSV'),
    'theme':               ('light',      'string', 'UI theme: light | dark'),
    'notify_review':       ('true',       'bool',   'Show toast notification for review-required invoices'),
}


def seed_defaults():
    """Insert defaults that do not yet exist in the DB."""
    for key, (val, _, _) in DEFAULTS.items():
        if not AppSettings.query.filter_by(key=key).first():
            db.session.add(AppSettings(key=key, value=val))
    db.session.commit()


@settings_bp.route('/api/settings', methods=['GET'])
def get_settings():
    rows = {r.key: r.value for r in AppSettings.query.all()}
    result = {}
    for key, (default, dtype, description) in DEFAULTS.items():
        result[key] = {
            'value':       rows.get(key, default),
            'type':        dtype,
            'description': description,
            'default':     default,
        }
    return jsonify(result)


@settings_bp.route('/api/settings', methods=['PUT'])
def update_settings():
    data = request.get_json(silent=True) or {}
    updated = []
    for key, value in data.items():
        if key not in DEFAULTS:
            continue   # ignore unknown keys
        AppSettings.upsert(key, value)
        updated.append(key)
    return jsonify({'updated': updated, 'count': len(updated)})


@settings_bp.route('/api/settings/<key>', methods=['GET'])
def get_setting(key):
    if key not in DEFAULTS:
        return jsonify({'error': 'Unknown setting key'}), 404
    val = AppSettings.get(key, DEFAULTS[key][0])
    return jsonify({'key': key, 'value': val})
