"""HealthGuard local educational API. No measurements are persisted."""
from pathlib import Path
from functools import lru_cache
import math, pickle, socket
import pandas as pd
import sklearn
from flask import Flask, jsonify, request, send_from_directory
from werkzeug.exceptions import HTTPException
ROOT = Path(__file__).resolve().parent
app = Flask(__name__, static_folder='frontend', static_url_path='/assets')
app.config['MAX_CONTENT_LENGTH'] = 32 * 1024

@lru_cache(maxsize=2)
def artifact(module):
    with (ROOT/'models'/f'{module}_model.pkl').open('rb') as stream:
        payload = pickle.load(stream)  # Only load locally generated, trusted artifacts.
    if payload['sklearn_version'] != sklearn.__version__:
        raise RuntimeError('Model version mismatch: retrain using this environment.')
    return payload

@app.errorhandler(HTTPException)
def http_error(error):
    return jsonify(error=error.description), error.code

@app.after_request
def response_headers(response):
    response.headers['X-Content-Type-Options'] = 'nosniff'
    if request.path.startswith(('/predict','/api')): response.headers['Cache-Control'] = 'no-store'
    return response
@app.get('/')
def home(): return send_from_directory(ROOT/'frontend','index.html')

@app.get('/dashboard')
def dashboard(): return send_from_directory(ROOT/'frontend','dashboard.html')

@app.get('/heart')
def heart(): return send_from_directory(ROOT/'frontend','heart.html')
@app.get('/kidney')
def kidney(): return send_from_directory(ROOT/'frontend','kidney.html')

@app.get('/api/metadata/<module>')
def metadata(module):
    if module not in ['kidney','cancer']: return jsonify(error='Unknown module'),404
    try: data = artifact(module)
    except (OSError, RuntimeError): return jsonify(error='Model unavailable; run training script.'),503
    return jsonify({k:data.get(k,{}) for k in ['input_features','features','defaults','reference','categories','metrics']})
