from flask import Flask
from flask_cors import CORS
from flask_jwt_extended import JWTManager
from flask_talisman import Talisman
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address
import logging
from logging.handlers import RotatingFileHandler
import os
from config import Config
from extensions import db
from models import Invoice, InvoiceItem, Vendor, User, AppSettings

def create_app(config_class=Config):
    app = Flask(__name__)
    app.config.from_object(config_class)
    app.config['JWT_SECRET_KEY'] = app.config.get('SECRET_KEY', 'invoicify-jwt-secret-2024')
    app.config['JWT_ACCESS_TOKEN_EXPIRES'] = False  # Handled per-token

    # Initialize extensions
    db.init_app(app)
    
    # Security: HTTPS redirect and headers (allow local dev)
    Talisman(app, content_security_policy=None, force_https=False)
    
    # Rate Limiting
    limiter = Limiter(
        get_remote_address,
        app=app,
        default_limits=["200 per day", "50 per hour"],
        storage_uri="memory://",
    )
    
    CORS(app, resources={r"/api/*": {"origins": "*"}})
    JWTManager(app)

    # Initialize folders
    config_class.init_app(app)

    # Register blueprints
    from routes import main_bp
    from auth_routes import auth_bp
    from settings_routes import settings_bp
    app.register_blueprint(main_bp)
    app.register_blueprint(auth_bp)
    app.register_blueprint(settings_bp)

    # Logging setup
    if not app.debug:
        if not os.path.exists('logs'):
            os.mkdir('logs')
        file_handler = RotatingFileHandler('logs/invoicify.log', maxBytes=10240, backupCount=10)
        file_handler.setFormatter(logging.Formatter(
            '%(asctime)s %(levelname)s: %(message)s [in %(pathname)s:%(lineno)d]'
        ))
        file_handler.setLevel(logging.INFO)
        app.logger.addHandler(file_handler)
        app.logger.setLevel(logging.INFO)
        app.logger.info('Invoicify startup')

    return app

if __name__ == '__main__':
    app = create_app()
    with app.app_context():
        db.create_all()
        # Seed default settings
        from settings_routes import seed_defaults
        seed_defaults()
    app.run(debug=True, port=5000)
