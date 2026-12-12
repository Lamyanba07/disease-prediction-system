# Disease Prediction System with Pharmacy Integration

An ML-based disease prediction system that takes a patient's symptoms and returns a ranked list of likely diseases (differential diagnosis), plus a pharmacy finder to locate nearby pharmacies.

Final year B.Tech CSE major project, Gulzar Group of Institutes (IKGPTU).

## Features

- Interactive symptom intake that builds the evidence list step by step
- Ranked differential diagnosis (top likely diseases with probabilities), not just one prediction
- Works with partial symptoms, not only a full evidence set
- Pharmacy finder that shows nearby pharmacies using OpenStreetMap data (Overpass API)

## Screenshots

| Home | Manual Symptom intake | Guided Symptom intake |
|---|---|---|
| ![Home](docs/home.png) | ![Manual Intake](docs/manual.png) | ![Guided Intake](docs/guided.png) |

| Prediction result | Pharmacy finder |
|---|---|
| ![Result](docs/result.png) | ![Pharmacy](docs/pharmacy.png) |

## Tech Stack

- **Frontend:** React (Create React App)
- **Backend:** Flask (Python)
- **ML:** LightGBM, scikit-learn, pandas, NumPy
- **Pharmacy search:** Overpass API (OpenStreetMap)

## Model

- **Dataset:** [DDXPlus](https://github.com/mila-iqia/ddxplus) (1M+ patient records)
- **Model:** LightGBM multi-class classifier, outputs a probability for every disease
- **Evidence encoding:** 2-state (Present / Unknown). An earlier 3-state encoding leaked the diagnosis through the "Absent" state, so it was replaced with a leak-free version.

### Results

| Model | Full-evidence accuracy |
|---|---|
| **LightGBM** | **99.75%** (macro F1 99.67%) |
| SVM (linear, SGD) | 99.51% |
| CNN | 99.70% |

Accuracy of the LightGBM model when only some symptoms are known:

| Evidences provided | Accuracy |
|---|---|
| 3 | 82.49% |
| 5 | 93.60% |
| 10 | 97.67% |

The full confusion matrix and metrics (TPR, TNR, PPV, NPV, FPR, FNR, FDR) are in the notebook / report: [Model comparison (xlsx)](docs/ModelComparison.xlsx).

## Project Structure

```
symptom-intake/
├── backend/
│   ├── app.py              # Flask API
│   ├── requirements.txt
│   └── model/              # trained LightGBM model + schemas
├── public/
├── src/
│   ├── components/         # PharmacyFinder
│   └── pages/              # HomePage, SymptomIntakePage, InteractiveIntakePage
└── package.json
```

## Getting Started

### 1. Backend

```bash
cd backend
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt
python app.py
```

The server's port is set at the bottom of `app.py` [check it and write it here].

Optional: use your own Overpass endpoint. By default the public server is used.

```bash
export OVERPASS_URL="https://your-overpass-endpoint/api/interpreter"
```

### 2. Frontend

```bash
npm install
npm start
```

Open http://localhost:3000.

## Disclaimer

This is an academic project. It is not a medical device and must not be used for real diagnosis or treatment decisions. Always consult a qualified doctor.

## Author

**Lamyanba Loitongbam**
B.Tech CSE, Gulzar Group of Institutes (IKGPTU)
Project supervisor: Ms. Jasmeet Kaur
GitHub: [Lamyanba07](https://github.com/Lamyanba07)