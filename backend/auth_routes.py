"""
Auth Blueprint – POST /api/auth/register, /login, /logout, /me
Uses JWT stored in Authorization header (Bearer token).
"""
from flask import Blueprint, request, jsonify
from flask_jwt_extended import (
    JWTManager, create_access_token,
    jwt_required, get_jwt_identity, get_jwt
)
from extensions import db
from models import User
from datetime import timedelta

auth_bp = Blueprint('auth', __name__)

# Token blocklist (in-memory for simplicity; swap with Redis/DB for production)
_BLOCKLIST: set = set()


def init_jwt(app):
    """Initialize JWT and attach token-blocklist check."""
    jwt = JWTManager(app)

    @jwt.token_in_blocklist_loader
    def check_blocklist(jwt_header, jwt_payload):
        return jwt_payload['jti'] in _BLOCKLIST

    @jwt.unauthorized_response
    def unauth(reason):
        return jsonify({'error': 'Authentication required', 'detail': str(reason)}), 401

    @jwt.invalid_token_loader
    def invalid(reason):
        return jsonify({'error': 'Invalid token', 'detail': str(reason)}), 422

    return jwt


# ── Register ──────────────────────────────────────────────────────────────────
@auth_bp.route('/api/auth/register', methods=['POST'])
def register():
    data = request.get_json(silent=True) or {}
    name  = (data.get('name')  or '').strip()
    email = (data.get('email') or '').strip().lower()
    password = data.get('password', '')

    if not name or not email or not password:
        return jsonify({'error': 'Name, email, and password are required.'}), 400
    if len(password) < 6:
        return jsonify({'error': 'Password must be at least 6 characters.'}), 400
    if User.query.filter_by(email=email).first():
        return jsonify({'error': 'An account with this email already exists.'}), 409

    user = User(name=name, email=email)
    user.set_password(password)
    db.session.add(user)
    db.session.commit()

    token = create_access_token(
        identity=str(user.id),
        additional_claims={'role': user.role, 'name': user.name},
        expires_delta=timedelta(days=7)
    )
    return jsonify({'user': user.to_dict(), 'token': token}), 201


# ── Login ─────────────────────────────────────────────────────────────────────
@auth_bp.route('/api/auth/login', methods=['POST'])
def login():
    data = request.get_json(silent=True) or {}
    email    = (data.get('email')    or '').strip().lower()
    password = (data.get('password') or '')

    if not email or not password:
        return jsonify({'error': 'Email and password are required.'}), 400

    user = User.query.filter_by(email=email).first()
    if not user or not user.check_password(password):
        return jsonify({'error': 'Invalid email or password.'}), 401
    if not user.is_active:
        return jsonify({'error': 'Your account has been deactivated.'}), 403

    token = create_access_token(
        identity=str(user.id),
        additional_claims={'role': user.role, 'name': user.name},
        expires_delta=timedelta(days=7)
    )
    return jsonify({'user': user.to_dict(), 'token': token}), 200


# ── Me ────────────────────────────────────────────────────────────────────────
@auth_bp.route('/api/auth/me', methods=['GET'])
@jwt_required()
def me():
    uid  = get_jwt_identity()
    user = User.query.get_or_404(int(uid))
    return jsonify(user.to_dict())


# ── Update Profile ─────────────────────────────────────────────────────────────
@auth_bp.route('/api/auth/profile', methods=['PUT'])
@jwt_required()
def update_profile():
    uid  = get_jwt_identity()
    user = User.query.get_or_404(int(uid))
    data = request.get_json(silent=True) or {}

    if 'name' in data and data['name'].strip():
        user.name = data['name'].strip()
    if 'password' in data and data['password']:
        if len(data['password']) < 6:
            return jsonify({'error': 'Password must be at least 6 characters.'}), 400
        user.set_password(data['password'])

    db.session.commit()
    return jsonify(user.to_dict())


# ── Logout ────────────────────────────────────────────────────────────────────
@auth_bp.route('/api/auth/logout', methods=['POST'])
@jwt_required()
def logout():
    jti = get_jwt()['jti']
    _BLOCKLIST.add(jti)
    return jsonify({'message': 'Logged out successfully.'}), 200
