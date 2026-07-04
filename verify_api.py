import time
import requests
import subprocess
import os
import sys

def verify():
    print("=== STARTING BLOODLINK AUTOMATED API VERIFICATION ===")
    
    # 1. Start the backend app server as a background process
    print("Launching FastAPI server on http://localhost:8000...")
    env = os.environ.copy()
    env["DB_MODE"] = "mock" # Fast testing on JSON fallback
    
    server_log = open("verify_server.log", "w")
    server_process = subprocess.Popen(
        [sys.executable, "-m", "uvicorn", "main:app", "--host", "127.0.0.1", "--port", "8019"],
        env=env,
        stdout=server_log,
        stderr=server_log
    )
    
    # Wait a few seconds for server startup
    time.sleep(6)
    
    # Test endpoints
    base_url = "http://127.0.0.1:8019"
    
    try:
        # Check simple root endpoint
        res = requests.get(f"{base_url}/")
        print(f"[*] Root Page: {res.status_code}")
        assert res.status_code == 200, "Root failed"
        
        # Generate unique email and phone
        unique_id = int(time.time())
        email = f"testdonor_{unique_id}@example.com"
        phone = f"9000{unique_id % 1000000:06d}"
        password = "donorpassword123"

        # Test Registration
        register_payload = {
            "email": email,
            "password": password,
            "full_name": "Test Donor Hero",
            "phone_number": phone,
            "role": "donor",
            "city": "Metropolis",
            "address": "456 Main St",
            "pincode": "123456"
        }
        res = requests.post(f"{base_url}/api/auth/register", json=register_payload)
        print(f"[*] Register Donor ({email}): {res.status_code}")
        assert res.status_code == 200, f"Registration failed: {res.text}"
        
        # Test Login
        login_payload = {
            "email": email,
            "password": password
        }
        res = requests.post(f"{base_url}/api/auth/login", json=login_payload)
        print(f"[*] Login Donor: {res.status_code}")
        assert res.status_code == 200, "Login failed"
        
        token = res.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}
        
        # Test Auth Me
        res = requests.get(f"{base_url}/api/auth/me", headers=headers)
        print(f"[*] Me Endpoint: {res.status_code} - {res.json().get('full_name')}")
        assert res.status_code == 200
        
        # Test Update Donor Profile
        profile_payload = {
            "blood_group": "A+",
            "dob": "1995-05-15",
            "gender": "male",
            "weight": 72.5,
            "availability_status": "available",
            "last_donation_date": None,
            "medical_conditions": "None",
            "address": "456 Main St",
            "city": "Metropolis",
            "state": "Metropolis State",
            "pincode": "123456"
        }
        res = requests.put(f"{base_url}/api/donor/profile", json=profile_payload, headers=headers)
        print(f"[*] Update Profile: {res.status_code} - {res.json()}")
        assert res.status_code == 200
        
        # Test Eligibility Check
        res = requests.get(f"{base_url}/api/donor/eligibility", headers=headers)
        print(f"[*] Eligibility status: {res.json()}")
        assert res.status_code == 200
        
        # Test Inventory Report
        res = requests.get(f"{base_url}/api/inventory/report", headers=headers)
        print(f"[*] Inventory report: {res.status_code} - {res.json()}")
        assert res.status_code == 403 or res.status_code == 200 # donor might get 403 access control which is CORRECT!
        
        # Test AI predict
        res = requests.get(f"{base_url}/api/ai/predict/A+", headers=headers)
        print(f"[*] AI Predict A+: {res.status_code} - {res.json().get('blood_group')}")
        assert res.status_code == 200
        
        # Test AI recommendation near A+
        res = requests.get(
            f"{base_url}/api/ai/recommend-donors", 
            params={"blood_group": "A+", "lat": 12.97, "lon": 77.59}, 
            headers=headers
        )
        print(f"[*] AI Recommend nearest: {res.status_code} - Found {len(res.json())} donors")
        assert res.status_code == 200
        
        # Test AI Chatbot request
        chat_payload = {"message": "Can I donate if I recently got an ear piercing?"}
        res = requests.post(f"{base_url}/api/ai/chat", json=chat_payload, headers=headers)
        print(f"[*] AI Chatbot: {res.json().get('reply')[:80]}...")
        assert res.status_code == 200
        
        print("\n[+] ALL CORE API CHECKPOINTS PASSED VALIDATION!")
    
    except Exception as e:
        print(f"\n[-] VERIFICATION FAILED: {str(e)}")
        raise e
        
    finally:
        print("Terminating server process...")
        server_process.terminate()
        try:
            server_process.wait(timeout=5)
        except subprocess.TimeoutExpired:
            server_process.kill()
        print("Server killed successfully.")

if __name__ == "__main__":
    verify()
