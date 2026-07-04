import requests
import json
import os
from dotenv import load_dotenv

load_dotenv()
admin_email = os.getenv("ADMIN_EMAIL", "admin@bloodlink.org")
admin_password = os.getenv("ADMIN_PASSWORD", "admin123")

# Get token by logging in as helper admin
try:
    login_res = requests.post("http://127.0.0.1:8000/api/auth/login", json={
        "email": admin_email,
        "password": admin_password
    })
    token = login_res.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Test 1: Predict demand with confidence bounds
    pred_res = requests.get("http://127.0.0.1:8000/api/ai/predict/O-", headers=headers)
    pred_json = pred_res.json()

    # Test 2: Chatbot compatibility parser
    chat_res1 = requests.post("http://127.0.0.1:8000/api/ai/chat", headers=headers, json={
        "message": "can O- donate to A+"
    })

    # Test 3: Chatbot emergency check
    chat_res2 = requests.post("http://127.0.0.1:8000/api/ai/chat", headers=headers, json={
        "message": "is there an emergency?"
    })

    # Write output to json
    with open("verify_ai.json", "w") as f:
        json.dump({
            "predict_status": pred_res.status_code,
            "lower_bounds": pred_json.get("lower_confidence_bounds"),
            "upper_bounds": pred_json.get("upper_confidence_bounds"),
            "chat_1": chat_res1.json().get("reply"),
            "chat_2": chat_res2.json().get("reply")
        }, f, indent=2)

except Exception as e:
    with open("verify_ai.json", "w") as f:
        json.dump({"error": str(e)}, f, indent=2)
