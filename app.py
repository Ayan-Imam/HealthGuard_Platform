"""HealthGuard local educational API. No measurements are persisted."""
from pathlib import Path
from functools import lru_cache
import math, pickle, socket
import pandas as pd
import sklearn
from flask import Flask, jsonify, request, send_from_directory, redirect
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
def heart(): return redirect('http://localhost:5000/', code=302)
@app.get('/kidney')
def kidney(): return send_from_directory(ROOT/'frontend','kidney.html')

@app.get('/api/metadata/<module>')
def metadata(module):
    if module not in ['kidney','cancer']: return jsonify(error='Unknown module'),404
    try: data = artifact(module)
    except (OSError, RuntimeError): return jsonify(error='Model unavailable; run training script.'),503
    return jsonify({k:data.get(k,{}) for k in ['input_features','features','defaults','reference','categories','metrics']})
DISCRETE = {'sg':[1.005,1.010,1.015,1.020,1.025],'al':list(range(6)),'su':list(range(6))}

def validated(data, payload, module):
    if not isinstance(data,dict): raise ValueError('Expected a JSON object.')
    fields = payload.get('input_features',payload['features'])
    if set(data) - set(fields): raise ValueError('Unknown input fields.')
    result = {}
    for name in fields:
        value = data.get(name)
        if value is None or value == '': raise ValueError(f'Missing measurement: {name}')
        choices = payload.get('categories',{}).get(name)
        if choices:
            if value not in choices: raise ValueError(f'Invalid category: {name}')
            result[name] = choices.index(value)
        else:
            if isinstance(value,bool) or not isinstance(value,(int,float,str)): raise ValueError(f'Invalid number: {name}')
            try: number = float(value)
            except (ValueError,TypeError): raise ValueError(f'Invalid number: {name}') from None
            if not math.isfinite(number) or number < 0 or number > 1000000: raise ValueError(f'Out-of-range number: {name}')
            if name == 'age' and number > 120: raise ValueError('Age must be between 0 and 120.')
            if module == 'kidney' and name in DISCRETE and number not in DISCRETE[name]: raise ValueError(f'Invalid option: {name}')
            result[name] = number
    return result
def predict(module):
    try: payload = artifact(module)
    except (OSError,RuntimeError): return jsonify(error='Model unavailable; run training script.'),503
    try: values = validated(request.get_json(),payload,module)
    except ValueError as error: return jsonify(error=str(error)),400
    vector = dict(payload.get('means',{})); vector.update(values)
    frame = pd.DataFrame([vector],columns=payload['features'])
    model = payload['model']
    prediction = int(model.predict(frame)[0])
    disease_class = 1 if module == 'kidney' else 0
    probability = float(model.predict_proba(frame)[0][list(model.classes_).index(disease_class)])*100
    forest = model.named_steps['randomforestclassifier'] if hasattr(model,'named_steps') else model
    labels = {0:'No CKD',1:'CKD'} if module == 'kidney' else {0:'Malignant',1:'Benign'}
    return jsonify(prediction=prediction, probability=round(probability,2),label=labels[prediction],feature_importances=dict(zip(payload['features'],forest.feature_importances_.tolist())), reference=payload['reference'],metrics=payload['metrics'],disclaimer='Educational model vote score, not a clinical diagnosis or calibrated disease probability.')

@app.post('/predict-kidney')
def predict_kidney(): return predict('kidney')
@app.get('/cancer')
def cancer(): return send_from_directory(ROOT/'frontend','cancer.html')

@app.post('/predict-cancer')
def predict_cancer(): return predict('cancer')
@app.get('/api/status')
def status():
    result = {}
    for module in ['kidney','cancer']:
        try: result[module] = {'ready':True,**artifact(module)['metrics']}
        except (OSError,RuntimeError): result[module] = {'ready':False}
    try:
        with socket.create_connection(('127.0.0.1',5000),timeout=.3): connected = True
    except OSError: connected = False
    result['heart'] = {'port_open':connected, 'note':'Port reachability only; imported model not independently evaluated.'}
    return jsonify(result)

if __name__ == '__main__':
    app.run(host='127.0.0.1',port=8000,debug=False)

