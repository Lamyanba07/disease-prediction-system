from flask import Flask, request, jsonify
from flask_cors import CORS
import requests
import joblib
import json
import pandas as pd
import os
import time

app = Flask(__name__)
CORS(app)

# Configure your NextGIS Overpass endpoint in the OVERPASS_URL environment variable.
# Do not hardcode a URL containing a private API key in this file.
OVERPASS_URL = os.getenv("OVERPASS_URL", "https://overpass-api.de/api/interpreter").strip()
# ---- Load everything saved from the Kaggle notebook ----
MODEL_DIR = 'model/'

model = joblib.load(MODEL_DIR + 'lightgbm_model_v2.pkl')
le = joblib.load(MODEL_DIR + 'label_encoder_v2.pkl')
feature_structure = joblib.load(MODEL_DIR + 'feature_structure_v2.pkl')

binary_evidences = feature_structure['binary_evidences']
numeric_evidences = feature_structure['numeric_evidences']
categorical_columns = feature_structure['categorical_columns']

with open(MODEL_DIR + 'evidences_schema.json', 'r') as f:
    evidences_schema = json.load(f)

with open(MODEL_DIR + 'conditions_schema.json', 'r') as f:
    conditions_schema = json.load(f)

print(f"Model v2 loaded. {len(binary_evidences)} binary, {len(numeric_evidences)} numeric, "
      f"{len(categorical_columns)} categorical features. {len(le.classes_)} diseases.")

ALL_COLUMNS = (
    [f"bin_{c}" for c in binary_evidences] +
    [f"num_{c}" for c in numeric_evidences] +
    [f"cat_{c}_{v}" for c, v in categorical_columns]
)

categorical_by_code = {}
for code, val in categorical_columns:
    categorical_by_code.setdefault(code, []).append(val)


def get_input_type(code):
    if code in binary_evidences:
        return 'binary'
    elif code in categorical_by_code:
        return 'categorical'
    elif code in numeric_evidences:
        return 'numeric'
    return 'binary'


# Present (1) / Unknown (-1) encoding, matching how the model was trained
def encode_patient(selected_evidences):
    row = {col: -1 for col in ALL_COLUMNS}

    for ev in selected_evidences:
        if '_@_' in ev:
            code, val = ev.split('_@_')
        else:
            code, val = ev, None

        if code in binary_evidences:
            row[f"bin_{code}"] = 1
        elif code in numeric_evidences and val is not None:
            try:
                row[f"num_{code}"] = float(val)
            except ValueError:
                pass
        elif (code, val) in categorical_columns:
            row[f"cat_{code}_{val}"] = 1

    return pd.DataFrame([row], columns=ALL_COLUMNS)


condition_evidence_pools = {
    name: set(info.get('symptoms', {}).keys()) | set(info.get('antecedents', {}).keys())
    for name, info in conditions_schema.items()
}


# ---- Helpers for stopping + friendly names ----
MAX_QUESTIONS = 15
MIN_QUESTIONS = 8

def get_top_diseases(known_evidences, k=5):
    probs = model.predict_proba(encode_patient(known_evidences))[0]
    return sorted(zip(le.classes_, probs), key=lambda x: x[1], reverse=True)[:k]

DISPLAY_NAMES = {
    "URTI": "Upper Respiratory Tract Infection (common cold)",
    "PSVT": "Rapid heartbeat episode (PSVT)",
    "GERD": "Acid reflux (GERD)",
    "SLE": "Lupus (SLE)",
    "Possible NSTEMI / STEMI": "Possible heart attack (NSTEMI / STEMI)",
    "Acute COPD exacerbation / infection": "COPD flare-up",
    "Boerhaave": "Esophageal rupture (Boerhaave syndrome)",
}

def display_name(d):
    return DISPLAY_NAMES.get(d, d)


# ---- Disease descriptions ----
DISEASE_DESCRIPTIONS = {
    'URTI': 'An upper respiratory tract infection, commonly referred to as a common cold. It usually affects the nose and throat and may cause cough, congestion, sore throat and mild fever.',
    'Viral pharyngitis': 'Inflammation of the throat caused by a viral infection. It commonly causes sore throat, discomfort when swallowing and other cold-like symptoms.',
    'Anemia': 'A condition in which the blood does not have enough healthy red blood cells or hemoglobin to carry oxygen effectively. Common symptoms include tiredness, weakness and shortness of breath.',
    'HIV (initial infection)': 'The early stage of human immunodeficiency virus infection. Some people develop a flu-like illness with fever, sore throat, rash, swollen lymph nodes or fatigue.',
    'Localized edema': 'Swelling caused by an accumulation of fluid in a particular area of the body. The affected area may appear enlarged, tight or puffy.',
    'Anaphylaxis': 'A severe, rapidly developing allergic reaction that can affect breathing, circulation and multiple body systems. It requires immediate emergency medical attention.',
    'Pulmonary embolism': 'A blockage of a blood vessel in the lungs, usually caused by a blood clot that has traveled from another part of the body. It can cause sudden shortness of breath, chest pain or rapid heartbeat.',
    'Influenza': 'A contagious viral respiratory infection commonly called the flu. It often causes fever, cough, body aches, fatigue and headache.',
    'Bronchitis': 'Inflammation of the bronchial airways that carry air to and from the lungs. It commonly causes coughing and may produce mucus.',
    'Allergic sinusitis': 'Inflammation of the sinuses associated with an allergic reaction. It may cause nasal congestion, runny nose, facial pressure and sneezing.',
    'Acute otitis media': 'A sudden infection or inflammation of the middle ear, often following a respiratory infection. It can cause ear pain, pressure, fever and reduced hearing.',
    'Pneumonia': 'An infection or inflammation of the lungs that can fill the air sacs with fluid or inflammatory material. Symptoms may include cough, fever, chest discomfort and difficulty breathing.',
    'Acute dystonic reactions': 'Sudden involuntary muscle contractions that can cause abnormal movements or sustained muscle positions. They can occur as a reaction to certain medicines.',
    'Acute laryngitis': 'Inflammation of the larynx, commonly causing hoarseness or temporary loss of voice. It is often associated with viral respiratory infections or voice strain.',
    'Epiglottitis': 'A potentially serious inflammation and swelling of the epiglottis, the structure that helps protect the airway during swallowing. Breathing difficulty and severe throat symptoms require urgent medical attention.',
    'Guillain-Barré syndrome': 'A rare neurological disorder in which the immune system attacks peripheral nerves. It can cause progressive weakness, tingling and, in severe cases, breathing problems.',
    'Croup': 'A common childhood respiratory illness causing swelling around the upper airway. It often produces a distinctive barking cough, hoarseness and noisy breathing.',
    'PSVT': "Paroxysmal supraventricular tachycardia is an episode of an unusually fast heart rate originating above the heart's ventricles. Episodes may begin and end suddenly and can cause palpitations, dizziness or chest discomfort.",
    'Atrial fibrillation': 'An irregular and often rapid heart rhythm caused by disorganized electrical activity in the upper chambers of the heart. It may cause palpitations, weakness, breathlessness or dizziness.',
    'Bronchiectasis': 'A long-term condition in which parts of the airways become widened and damaged, making it harder to clear mucus. It commonly causes persistent cough and repeated respiratory infections.',
    'Chagas': 'Chagas disease is an infection caused by the parasite Trypanosoma cruzi. It can initially cause mild or nonspecific symptoms and, in some people, later affect the heart or digestive system.',
    'Scombroid food poisoning': 'A foodborne illness caused by eating fish containing high levels of histamine formed by improper storage. Symptoms can begin quickly and may include flushing, headache, rash, nausea and palpitations.',
    'Myocarditis': 'Inflammation of the heart muscle, often associated with an infection or immune response. It may cause chest pain, shortness of breath, fatigue or abnormal heart rhythms.',
    'Larygospasm': 'A sudden involuntary closure or tightening of the vocal cords that temporarily restricts airflow. It can cause abrupt difficulty breathing and noisy breathing.',
    'SLE': 'Systemic lupus erythematosus is an autoimmune disease in which the immune system can affect multiple organs and tissues. Symptoms vary and may include fatigue, joint pain, rashes and fever.',
    'Tuberculosis': 'An infectious disease caused by Mycobacterium tuberculosis, most often affecting the lungs. Pulmonary tuberculosis can cause prolonged cough, fever, night sweats, fatigue and weight loss.',
    'Unstable angina': 'A form of acute coronary syndrome in which reduced blood flow to the heart causes new, worsening or unpredictable chest discomfort. It requires prompt medical evaluation.',
    'Stable angina': 'Chest discomfort caused by reduced blood flow to the heart muscle, typically occurring with exertion or stress and improving with rest. It should be evaluated by a healthcare professional.',
    'Ebola': 'A severe viral disease that can cause fever, weakness, muscle pain, vomiting, diarrhea and bleeding. Suspected cases require urgent medical isolation and specialist care.',
    'Panic attack': 'A sudden episode of intense fear or discomfort that can produce a rapid heartbeat, sweating, trembling, chest discomfort, shortness of breath and a feeling of losing control.',
    'Bronchospasm / acute asthma exacerbation': 'A narrowing and tightening of the airways that can occur during an asthma flare or other airway reaction. It may cause wheezing, cough, chest tightness and difficulty breathing.',
    'Acute COPD exacerbation / infection': 'A sudden worsening of symptoms in chronic obstructive pulmonary disease, often triggered by infection or another irritant. Cough, sputum production and breathlessness may increase.',
    'Boerhaave': 'Boerhaave syndrome is a spontaneous rupture of the esophagus, classically associated with forceful vomiting. It is a medical emergency requiring urgent evaluation.',
    'Spontaneous pneumothorax': 'A collapsed lung caused by air entering the space around the lung without an obvious external injury. It commonly causes sudden chest pain and shortness of breath.',
    'Spontaneous rib fracture': 'A rib fracture occurring with little or no significant trauma, which may be associated with underlying bone or other medical conditions. It can cause localized chest pain, especially with movement or breathing.',
    'Inguinal hernia': 'A condition in which tissue pushes through a weak area of the abdominal wall in the groin. It may appear as a groin bulge and can cause discomfort, especially with lifting or straining.',
    'Whooping cough': 'Whooping cough, or pertussis, is a contagious bacterial respiratory infection that can cause prolonged severe coughing fits, sometimes followed by a characteristic whooping sound.',
    'Cluster headache': 'A neurological headache disorder causing repeated attacks of severe pain, usually around one eye or one side of the head. Attacks may occur in clusters over a period of time.',
    'Acute rhinosinusitis': 'Acute inflammation of the nasal passages and sinuses, often following a respiratory infection. It may cause congestion, facial pressure, nasal discharge and reduced sense of smell.',
    'Chronic rhinosinusitis': 'Long-lasting inflammation of the nose and sinuses, typically causing persistent congestion, nasal discharge, facial pressure or reduced sense of smell.',
    'Pulmonary neoplasm': 'An abnormal growth or tumor arising in the lung or nearby pulmonary tissue. A pulmonary neoplasm may be benign or malignant and requires appropriate clinical investigation.',
    'Possible NSTEMI / STEMI': 'A possible acute myocardial infarction, including non-ST-elevation or ST-elevation heart attack. It results from a sudden reduction or blockage of blood flow to heart muscle and requires emergency medical assessment.',
    'Sarcoidosis': 'An inflammatory condition in which clusters of immune cells called granulomas form in organs, commonly the lungs and lymph nodes. Symptoms vary and may include cough, breathlessness and fatigue.',
    'Pancreatic neoplasm': 'An abnormal growth or tumor arising in the pancreas. Symptoms can vary depending on the location and type of growth and may include abdominal discomfort, digestive changes or jaundice.',
    'Acute pulmonary edema': 'A rapid buildup of fluid in the lungs that can severely interfere with breathing. It can cause sudden breathlessness, coughing and a feeling of suffocation and requires urgent medical care.',
    'Pericarditis': 'Inflammation of the pericardium, the sac surrounding the heart. It commonly causes sharp chest pain that may change with position or breathing.',
    'Myasthenia gravis': 'A chronic autoimmune disorder affecting communication between nerves and muscles. It commonly causes muscle weakness that worsens with activity and improves with rest.',
    'GERD': 'Gastroesophageal reflux disease is a condition in which stomach contents repeatedly flow back into the esophagus. It can cause heartburn, acid regurgitation, chest discomfort or an unpleasant taste.',
    'Bronchiolitis': 'Bronchiolitis is an infection and inflammation of the small airways, most commonly affecting infants and young children. It can cause cough, wheezing, rapid breathing and feeding difficulty.',
}

def get_disease_description(disease_name):
    return DISEASE_DESCRIPTIONS.get(disease_name, "A medical condition identified based on your reported symptoms — consult a healthcare provider for a full explanation.")


def get_diagnosis_reasoning(disease_name, given_evidences):
    given_codes = set(ev.split('_@_')[0] if '_@_' in ev else ev for ev in given_evidences)
    relevant_pool = condition_evidence_pools.get(disease_name, set())
    matching_codes = given_codes & relevant_pool

    matched_questions = []
    for code in matching_codes:
        if code in evidences_schema:
            matched_questions.append(evidences_schema[code].get('question_en', code))

    return matched_questions


def select_next_question(known_evidence_codes, excluded_codes=None, top_k=5, confidence_threshold=0.85):
    """Select the next question using disease-discriminating symptom evidence.

    v8 deliberately avoids using antecedents/risk factors as the main guided
    question pool. The intake should first establish the current symptom
    presentation and then use symptoms that distinguish the leading candidate
    diseases. This prevents a high-probability disease (for example TB) from
    consuming the question budget with background-risk questions before the
    symptom differential has been adequately explored.
    """
    excluded_codes = set(excluded_codes or [])

    probs = model.predict_proba(encode_patient(known_evidence_codes))[0]
    disease_probs = sorted(zip(le.classes_, probs), key=lambda x: x[1], reverse=True)
    top_diseases = disease_probs[:top_k]
    # Keep a slightly wider differential so a lower-ranked but plausible
    # alternative can contribute a discriminating symptom.
    selection_diseases = disease_probs[:8]

    known_codes = {
        ev.split('_@_')[0] if '_@_' in ev else ev
        for ev in known_evidence_codes
    }
    skip_codes = known_codes | excluded_codes
    answered_count = len(known_evidence_codes) + len(excluded_codes)

    symptom_pools = {
        name: set(info.get('symptoms', {}).keys())
        for name, info in conditions_schema.items()
    }

    # Guided intake is symptom-first. Antecedents/risk factors are intentionally
    # excluded here; they can be collected later by a dedicated history section.
    candidate_codes = set()
    for disease, _ in selection_diseases:
        candidate_codes.update(symptom_pools.get(disease, set()))

    candidate_codes -= skip_codes
    candidate_codes = {
        c for c in candidate_codes
        if c in evidences_schema and c in binary_evidences
    }

    if not candidate_codes:
        return None, top_diseases, 'exhausted'

    # For the first few questions, establish broad symptom domains rather than
    # chasing a single disease-specific risk factor.
    if answered_count < 4:
        scored = []
        for code in sorted(candidate_codes):
            coverage = sum(
                float(p) for disease, p in selection_diseases
                if code in symptom_pools.get(disease, set())
            )
            # Prefer symptoms shared by several leading diseases at the start.
            disease_count = sum(
                1 for disease, _ in selection_diseases
                if code in symptom_pools.get(disease, set())
            )
            scored.append((coverage, disease_count, code))
        best_code = max(scored, key=lambda item: (item[0], item[1], item[2]))[2]
        return _build_question_entry(best_code, top_diseases)

    # Pairwise disease-separation score. A question is valuable when its
    # presence/absence pattern differs between diseases that remain in the
    # differential.
    scored = []
    for code in sorted(candidate_codes):
        memberships = {
            disease: code in symptom_pools.get(disease, set())
            for disease, _ in selection_diseases
        }

        pairwise = 0.0
        for i, (d1, p1) in enumerate(selection_diseases):
            for d2, p2 in selection_diseases[i + 1:]:
                if memberships[d1] != memberships[d2]:
                    pairwise += (float(p1) * float(p2)) ** 0.5

        # Reward symptoms that are relatively specific to one of the leading
        # candidates. This is important when a candidate is currently low in
        # probability but could become likely if its defining symptom is found.
        supporting = [
            (disease, float(prob))
            for disease, prob in selection_diseases
            if memberships[disease]
        ]
        support_count = len(supporting)
        unique_bonus = 0.0
        if support_count == 1:
            disease, prob = supporting[0]
            rank = next(i for i, (d, _) in enumerate(selection_diseases) if d == disease)
            unique_bonus = 0.16 / (rank + 1)
        elif support_count == 2:
            unique_bonus = 0.06

        # Mildly favor symptoms that are relevant to the current leading
        # disease, without allowing the leader to monopolize the interview.
        lead_bonus = 0.025 if code in symptom_pools.get(top_diseases[0][0], set()) else 0.0

        # Penalize extremely generic symptoms that are present in almost every
        # candidate; they provide little discrimination at this stage.
        generic_penalty = 0.02 if support_count >= 6 else 0.0

        score = pairwise + unique_bonus + lead_bonus - generic_penalty
        scored.append((score, pairwise, unique_bonus, lead_bonus, code))

    if not scored:
        return None, top_diseases, 'exhausted'

    best = max(scored, key=lambda item: (item[0], item[1], item[2], item[3], item[4]))
    _, _, _, _, best_code = best

    # Do not stop merely because the model is confident. Once the minimum
    # number of questions has been reached, stop only when there is no
    # meaningful symptom discriminator left.
    if top_diseases[0][1] >= confidence_threshold and answered_count >= MIN_QUESTIONS:
        meaningful_remaining = best[1] >= 0.05 or best[2] > 0.0
        if not meaningful_remaining:
            return None, top_diseases, 'confident'

    return _build_question_entry(best_code, top_diseases)

def _build_question_entry(best_code, top_diseases):
    if best_code not in evidences_schema:
        return None, top_diseases, 'exhausted'

    info = evidences_schema[best_code]
    entry = {
        'code': best_code,
        'question': info.get('question_en'),
        'data_type': info.get('data_type'),
        'input_type': get_input_type(best_code),
    }

    if best_code in categorical_by_code:
        value_meaning = info.get('value_meaning', {})
        entry['values'] = [
            {'code': v, 'label': value_meaning.get(v, {}).get('en', v)}
            for v in categorical_by_code[best_code]
        ]
    elif best_code in numeric_evidences:
        possible = info.get('possible-values', [])
        if possible:
            entry['range'] = [min(possible), max(possible)]

    return entry, top_diseases, None


# ---- Routes ----
@app.route('/api/symptoms', methods=['GET'])
def get_symptoms():
    result = []
    for code, info in evidences_schema.items():
        dtype = info.get('data_type')
        entry = {'code': code, 'question': info.get('question_en'), 'data_type': dtype, 'input_type': get_input_type(code)}

        if code in categorical_by_code:
            value_meaning = info.get('value_meaning', {})
            entry['values'] = [
                {'code': v, 'label': value_meaning.get(v, {}).get('en', v)}
                for v in categorical_by_code[code]
            ]
        elif code in numeric_evidences:
            possible = info.get('possible-values', [])
            if possible:
                entry['range'] = [min(possible), max(possible)]

        result.append(entry)

    return jsonify(result)


@app.route('/api/predict', methods=['POST'])
def predict():
    data = request.get_json()
    selected_evidences = data.get('evidences', [])

    if not selected_evidences:
        return jsonify({'error': 'No evidences provided'}), 400

    X_patient = encode_patient(selected_evidences)
    probabilities = model.predict_proba(X_patient)[0]

    disease_probs = list(zip(le.classes_, probabilities))
    disease_probs.sort(key=lambda x: x[1], reverse=True)

    ranked_diagnosis = [
        {
            'disease': display_name(disease),
            'probability': round(float(prob), 4)
        }
        for disease, prob in disease_probs[:10]
    ]

    top_disease_name = disease_probs[0][0]

    return jsonify({
        'predicted_disease': display_name(top_disease_name),
        'description': get_disease_description(top_disease_name),
        'differential_diagnosis': ranked_diagnosis
    })


@app.route('/api/next-question', methods=['POST'])
def next_question():
    data = request.get_json()
    known_evidences = data.get('evidences', [])
    excluded = data.get('excluded', [])

    answered = len(known_evidences) + len(excluded)

    if answered >= MAX_QUESTIONS:
        question, top_diseases, reason = None, get_top_diseases(known_evidences), 'max_reached'
    else:
        # Before MIN_QUESTIONS, a threshold above 1.0 means it never stops on confidence
        threshold = 0.85 if answered >= MIN_QUESTIONS else 1.01
        question, top_diseases, reason = select_next_question(
            known_evidences, excluded_codes=excluded, confidence_threshold=threshold
        )

    top_diseases_out = [
        {'disease': display_name(d), 'probability': round(float(p), 4)}
        for d, p in top_diseases
    ]

    if question is None:
        top_disease_name = top_diseases[0][0]
        is_inconclusive = reason in ('exhausted', 'max_reached') and top_diseases[0][1] < 0.20
        return jsonify({
            'done': True,
            'inconclusive': is_inconclusive,
            'top_diseases': top_diseases_out,
            'description': get_disease_description(top_disease_name) if not is_inconclusive else None,
            'reasoning': get_diagnosis_reasoning(top_disease_name, known_evidences) if not is_inconclusive else [],
        })

    return jsonify({'done': False, 'next_question': question, 'top_diseases': top_diseases_out})

@app.route('/api/pharmacies', methods=['POST'])
def get_nearby_pharmacies():
    data = request.get_json(silent=True) or {}

    # Validate coordinates
    try:
        lat = float(data.get('lat'))
        lon = float(data.get('lon'))
    except (TypeError, ValueError):
        return jsonify({'error': 'Valid latitude and longitude are required'}), 400

    if not (-90 <= lat <= 90 and -180 <= lon <= 180):
        return jsonify({'error': 'Invalid coordinates'}), 400

    if not OVERPASS_URL:
        app.logger.error('OVERPASS_URL environment variable is not configured')
        return jsonify({
            'error': 'Pharmacy search is not configured. Please set OVERPASS_URL and restart the backend.'
        }), 503

    # Search for pharmacies within 5 km of the supplied coordinates.
    query = f"""
    [out:json][timeout:20];
    (
      node["amenity"="pharmacy"](around:5000,{lat},{lon});
      way["amenity"="pharmacy"](around:5000,{lat},{lon});
      relation["amenity"="pharmacy"](around:5000,{lat},{lon});
    );
    out center tags;
    """

    # Retry once for temporary provider capacity/network errors.
    for attempt in range(2):
        try:
            response = requests.post(
                OVERPASS_URL,
                data={'data': query},
                headers={
                    'Accept': 'application/json',
                    'User-Agent': 'DiseasePredictionPharmacyFinder/1.0'
                },
                timeout=(5, 30)
            )
            response.raise_for_status()
            result = response.json()

            elements = result.get('elements') if isinstance(result, dict) else None
            if not isinstance(elements, list):
                app.logger.error('Overpass response did not contain an elements list')
                return jsonify({'error': 'Invalid response from pharmacy map service'}), 502

            return jsonify({'elements': elements}), 200

        except requests.Timeout:
            app.logger.warning('Pharmacy search timed out (attempt %s/2)', attempt + 1)

        except requests.HTTPError as exc:
            status = exc.response.status_code if exc.response is not None else 502
            if status not in (429, 500, 502, 503, 504):
                app.logger.warning('Pharmacy provider rejected request with HTTP %s', status)
                return jsonify({
                    'error': 'The pharmacy provider rejected the request. Check your NextGIS endpoint URL.'
                }), 502
            app.logger.warning(
                'Pharmacy provider returned HTTP %s (attempt %s/2)', status, attempt + 1
            )

        except requests.RequestException:
            app.logger.exception('Pharmacy provider request failed')
            break

        except ValueError:
            app.logger.exception('Pharmacy provider returned invalid JSON')
            return jsonify({'error': 'Pharmacy map service returned invalid JSON'}), 502

        if attempt == 0:
            time.sleep(1)

    return jsonify({
        'error': 'The pharmacy service is temporarily unavailable. Please try again shortly.'
    }), 503

if __name__ == '__main__':
    app.run(debug=True, port=5000)
