"""Regression checks for API contracts, mapping, and malformed inputs."""
import unittest
from pathlib import Path
import sys
import numpy as np
import pandas as pd
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from app import app, artifact

class PlatformTests(unittest.TestCase):
    def setUp(self):
        self.client=app.test_client()

    def values(self,module):
        data=artifact(module)
        values=dict(data['defaults'])
        for key,options in data.get('categories',{}).items(): values[key]=options[round(values[key])]
        return values

    def test_pages_and_assets(self):
        for route in ['/','/dashboard','/kidney','/cancer','/assets/style.css','/assets/script.js']:
            with self.subTest(route=route):
                with self.client.get(route) as response: self.assertEqual(response.status_code,200)
        self.assertEqual(self.client.get('/assets/../app.py').status_code,404)

    def test_heart_opens_full_predictor_directly(self):
        response = self.client.get('/heart')
        self.assertEqual(response.status_code, 200)
        self.assertIn(b'/heart/assets/style.css', response.data)
        response.close()
        with self.client.get('/heart/assets/script.js') as script:
            self.assertIn(b'fetch("/predict-heart",', script.data)
        with self.client.get('/heart/assets/style.css') as style:
            self.assertEqual(style.status_code, 200)
        values = dict(zip(['age','sex','cp','trestbps','chol','fbs','restecg','thalach','exang','oldpeak','slope','ca','thal'], [55,1,0,130,240,0,1,150,0,1,1,0,2]))
        result = self.client.post('/predict-heart', json=values)
        self.assertEqual(result.status_code, 200)
        self.assertEqual(len(result.json['feature_importances']), 13)
        self.assertEqual(self.client.post('/predict-heart', json={}).status_code, 400)

    def test_heart_rejects_invalid_categories_and_missing_model(self):
        from unittest.mock import patch
        values = dict(zip(['age','sex','cp','trestbps','chol','fbs','restecg','thalach','exang','oldpeak','slope','ca','thal'], [55,1,0,130,240,0,1,150,0,1,1,0,2]))
        for field in ['sex','cp','fbs','restecg','exang','slope','ca','thal']:
            invalid = dict(values); invalid[field] = 9
            self.assertEqual(self.client.post('/predict-heart', json=invalid).status_code, 400)
        with patch('app.heart_model', side_effect=FileNotFoundError):
            response = self.client.post('/predict-heart', json=values)
            self.assertEqual(response.status_code, 503)
            self.assertIn('error', response.json)

    def test_predictions_match_models_and_disease_class(self):
        for module in ['kidney','cancer']:
            payload=artifact(module); values=self.values(module)
            response=self.client.post('/predict-'+module,json=values)
            self.assertEqual(response.status_code,200,response.json)
            result=response.json
            numeric=dict(values)
            for key,options in payload.get('categories',{}).items(): numeric[key]=options.index(values[key])
            vector=dict(payload.get('means',{}));vector.update(numeric)
            frame=pd.DataFrame([vector],columns=payload['features'])
            model=payload['model']; disease=1 if module=='kidney' else 0
            expected=model.predict_proba(frame)[0][list(model.classes_).index(disease)]*100
            self.assertAlmostEqual(result['probability'],expected,places=2)
            self.assertEqual(result['prediction'],int(model.predict(frame)[0]))
            self.assertAlmostEqual(sum(result['feature_importances'].values()),1)
            self.assertEqual(len(result['feature_importances']),24 if module=='kidney' else 30)
            self.assertEqual(response.headers['Cache-Control'],'no-store')

    def test_invalid_requests(self):
        for module in ['kidney','cancer']:
            route='/predict-'+module; values=self.values(module); key=next(iter(values))
            for invalid in [None,[],{},'text',True]:
                response=self.client.post(route,json=invalid)
                self.assertIn(response.status_code,[400,415])
            for bad in [None,'',True,[],{},'NaN','Infinity',-1,1000001]:
                data=dict(values);data[key]=bad
                with self.subTest(module=module,bad=bad): self.assertEqual(self.client.post(route,json=data).status_code,400)
            data=dict(values);data['unknown']=1
            self.assertEqual(self.client.post(route,json=data).status_code,400)
            self.assertEqual(self.client.post(route,data='{',content_type='application/json').status_code,400)
            self.assertEqual(self.client.post(route,data='x'*40000,content_type='application/json').status_code,413)

    def test_kidney_categories(self):
        values=self.values('kidney')
        for key,value in [('sg',1.1),('al',6),('rbc','unknown'),('age',121)]:
            data=dict(values);data[key]=value
            self.assertEqual(self.client.post('/predict-kidney',json=data).status_code,400)

    def test_metadata_and_status(self):
        for module in ['kidney','cancer']:
            response=self.client.get('/api/metadata/'+module)
            self.assertEqual(response.status_code,200)
            self.assertNotIn('model',response.json)
        self.assertEqual(self.client.get('/api/metadata/unknown').status_code,404)
        data=self.client.get('/api/status').json
        self.assertTrue(data['kidney']['ready']);self.assertTrue(data['cancer']['ready'])

    def test_missing_model_returns_service_unavailable(self):
        from unittest.mock import patch
        with patch('app.artifact',side_effect=FileNotFoundError):
            self.assertEqual(self.client.post('/predict-kidney',json={}).status_code,503)
            self.assertEqual(self.client.get('/api/metadata/cancer').status_code,503)
            self.assertFalse(self.client.get('/api/status').json['kidney']['ready'])

    def test_source_heart_copy_identical(self):
        root=Path(__file__).resolve().parents[1]
        original=root.parent/'Heart_Disease_Classification'
        if not original.exists():self.skipTest('Original project not on this machine')
        for relative in ['app.py','data/heart.csv']+[str(p.relative_to(original)) for directory in ['frontend','src'] for p in (original/directory).glob('*') if p.is_file()]:
            self.assertEqual((original/relative).read_bytes(),(root/'modules/heart_disease'/relative).read_bytes(),relative)

if __name__=='__main__':unittest.main()
