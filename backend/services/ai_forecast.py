import math
import os
from datetime import datetime, timedelta
from backend.database import db

try:
    import google.generativeai as genai
except Exception:  # pragma: no cover - optional dependency fallback
    genai = None


def get_gemini_response(message: str) -> str | None:
    """Use Google Gemini when an API key is present."""
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key or genai is None:
        return None

    try:
        genai.configure(api_key=api_key)
        model = genai.GenerativeModel(os.getenv("GEMINI_MODEL", "gemini-2.5-flash"))
        response = model.generate_content(
            "You are BloodLink AI assistant. Keep answers concise, practical, and focused on blood donation guidance. User asks: " + message
        )
        text = getattr(response, "text", None)
        if text:
            return text.strip()
    except Exception:
        return None
    return None

def calculate_haversine_distance(lat1, lon1, lat2, lon2):
    """
    Calculate distance between two coordinates in kilometers using Haversine formula.
    """
    R = 6371.0 # Earth radius in km
    
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    delta_phi = math.radians(lat2 - lat1)
    delta_lambda = math.radians(lon2 - lon1)
    
    a = math.sin(delta_phi / 2.0)**2 + \
        math.cos(phi1) * math.cos(phi2) * \
        math.sin(delta_lambda / 2.0)**2
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))
    
    return R * c

def check_blood_compatibility(donor_group: str, recipient_group: str) -> bool:
    """
    Determines if donor blood group can be received by recipient blood group.
    """
    tbl = {
        "O-": ["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"],
        "O+": ["O+", "A+", "B+", "AB+"],
        "A-": ["A-", "A+", "AB-", "AB+"],
        "A+": ["A+", "AB+"],
        "B-": ["B-", "B+", "AB-", "AB+"],
        "B+": ["B+", "AB+"],
        "AB-": ["AB-", "AB+"],
        "AB+": ["AB+"]
    }
    return recipient_group in tbl.get(donor_group, [])

def recommend_nearest_donors(hospital_lat: float, hospital_lon: float, blood_group_needed: str, max_results: int = 5) -> list:
    """
    Recommends nearby available and eligible donors of compatible blood groups.
    Compatible donors are sorted by physical proximity, eligibility buffer times,
    and cumulative total donations.
    """
    donors = db.find("donors", {"availability_status": "available"})
    results = []
    
    # Filter and sort
    for donor in donors:
        # Check blood group compatibility (can donor donate to request?)
        if not check_blood_compatibility(donor["blood_group"], blood_group_needed):
            continue
            
        # Calc eligibility buffer time
        days_until_eligible = 0.0
        next_dt_str = donor.get("next_eligible_donation_date")
        if next_dt_str:
            try:
                next_dt = datetime.fromisoformat(next_dt_str)
                diff = next_dt - datetime.utcnow()
                if diff.total_seconds() > 0:
                    days_until_eligible = round(diff.days + diff.seconds / 86400.0, 2)
            except Exception:
                pass
                
        # Get donor user email/phone/name
        user = db.find_one("users", {"_id": donor["user_id"]})
        if not user or user.get("account_status") != "active":
            continue
            
        d_lat = donor.get("latitude", 0.0)
        d_lon = donor.get("longitude", 0.0)
        
        dist = calculate_haversine_distance(hospital_lat, hospital_lon, d_lat, d_lon)
        
        results.append({
            "donor_id": donor["_id"],
            "full_name": user["full_name"],
            "blood_group": donor["blood_group"],
            "phone_number": user["phone_number"],
            "email": user["email"],
            "city": donor["city"],
            "distance_km": round(dist, 2),
            "days_until_eligible": days_until_eligible,
            "total_donations": donor.get("total_donations", 0),
            "last_donation_date": donor.get("last_donation_date")
        })
        
    # Sort multi-tier: 
    # 1. Eligible first (days_until_eligible == 0)
    # 2. Proximity distance (closest km first)
    # 3. Cumulative experience (highest total donations first)
    results.sort(key=lambda x: (x["days_until_eligible"] > 0, x["distance_km"], -x["total_donations"]))
    return results[:max_results]

# Pure Python Linear Regression with Confidence Bands & Seasonality
def predict_blood_demand(blood_group: str) -> dict:
    """
    Predicts blood demand for the next 6 months based on historical requests.
    Calculates upper and lower confidence intervals using historical standard deviations.
    """
    # Fetch completed blood requests matching this group
    requests = db.find("blood_requests", {"blood_group_needed": blood_group, "status": "completed"})
    
    monthly_data = [0] * 6  # Last 6 months (0 is 6 months ago, 5 is last month)
    now = datetime.utcnow()
    
    for r in requests:
        try:
            req_date = datetime.fromisoformat(r["request_date"])
            diff_months = (now.year - req_date.year) * 12 + now.month - req_date.month
            if 0 < diff_months <= 6:
                index = 6 - diff_months
                monthly_data[index] += r.get("units_required", 1)
        except Exception:
            pass
            
    # Default baseline if no data exists to simulate seasonal trends
    baselines = {
        "O+": [12, 14, 18, 15, 20, 22],
        "O-": [4, 5, 8, 6, 7, 9],
        "A+": [10, 11, 15, 12, 16, 18],
        "A-": [3, 4, 6, 5, 5, 7],
        "B+": [9, 10, 13, 11, 14, 15],
        "B-": [2, 3, 5, 4, 4, 6],
        "AB+": [5, 6, 8, 7, 9, 10],
        "AB-": [1, 2, 3, 2, 3, 4]
    }
    
    # Merge seasonal baseline if data is very low
    base = baselines.get(blood_group, [5, 6, 7, 6, 8, 9])
    for i in range(6):
        if monthly_data[i] == 0:
            monthly_data[i] = base[i]
            
    # Run Linear Regression: x = [0, 1, 2, 3, 4, 5]
    n = 6
    x = list(range(n))
    y = monthly_data
    
    sum_x = sum(x)
    sum_y = sum(y)
    sum_xx = sum(xi**2 for xi in x)
    sum_xy = sum(x[i]*y[i] for i in range(n))
    
    denominator = (n * sum_xx - sum_x**2)
    if denominator == 0:
        slope = 0.0
        intercept = sum_y / n
    else:
        slope = (n * sum_xy - sum_x * sum_y) / denominator
        intercept = (sum_y - slope * sum_x) / n
        
    # Standard deviation of historical counts
    mean_y = sum_y / n
    variance = sum((yi - mean_y)**2 for yi in y) / (n - 1) if n > 1 else 0.0
    std_dev = math.sqrt(variance)
    
    # Forecast the next 6 months: x = [6, 7, 8, 9, 10, 11]
    predictions = []
    lower_bounds = []
    upper_bounds = []
    month_names = []
    
    for month_offset in range(1, 7):
        target_month_dt = now + timedelta(days=30 * month_offset)
        month_names.append(target_month_dt.strftime("%b %Y"))
        
        x_val = 5 + month_offset
        predicted_val = slope * x_val + intercept
        # Add seasonality wave and exponential decay
        seasonality = 2.5 * math.sin(month_offset * (math.pi / 3))
        decay_factor = max(0.8, 1.0 - (month_offset * 0.02))
        final_val = max(1.0, round((predicted_val + seasonality) * decay_factor, 1))
        predictions.append(final_val)
        
        # 85% confidence margin
        margin = max(1.5, round(1.44 * std_dev * (1.0 + month_offset * 0.1), 1))
        lower_bounds.append(max(0.0, round(final_val - margin, 1)))
        upper_bounds.append(round(final_val + margin, 1))
        
    # Check if there's a stock shortage alert
    inv = db.find_one("blood_inventory", {"blood_group": blood_group})
    available = inv.get("available_units", 0) if inv else 0
    
    projected_next_month = predictions[0]
    shortage_alert = available < projected_next_month
    
    return {
        "blood_group": blood_group,
        "past_months_labels": [(now - timedelta(days=30*i)).strftime("%b %Y") for i in range(5, -1, -1)],
        "past_demand": y,
        "historical_data": y,
        "predictions_labels": month_names,
        "predicted_demand": predictions,
        "lower_confidence_bounds": lower_bounds,
        "upper_confidence_bounds": upper_bounds,
        "current_stock": available,
        "shortage_alert": shortage_alert,
        "alert_message": f"Critical Stock Shortage: Current inventory ({available} units) is below projected next month demand ({projected_next_month} units)!" if shortage_alert else None
    }

# Advanced Context/Intent FAQ Chatbot Logic
def get_chatbot_response(message: str) -> str:
    """
    Responds with keyword category scoring, dynamic database emergency lookups,
    and automatic blood group compatibility checks.
    """
    gemini_reply = get_gemini_response(message)
    if gemini_reply:
        return gemini_reply

    msg = message.lower().strip()

    # 1. LIVE EMERGENCY REQUESTS CHECK
    if any(k in msg for k in ["emergency", "urgent", "active request", "pending request", "need help", "critical case"]):
        try:
            pending_count = db.count_documents("blood_requests", {"status": "pending"})
            if pending_count > 0:
                recent_reqs = db.find("blood_requests", {"status": "pending"}, limit=2)
                req_details = []
                for idx, r in enumerate(recent_reqs):
                    req_details.append(
                        f"• Case {idx+1}: **{r['blood_group_needed']}** status for patient **{r['patient_name']}** at **{r['hospital_name']}** ({r['units_required']} units needed)."
                    )
                details_text = "<br>".join(req_details)
                return (
                    f"Yes! There are currently **{pending_count} pending emergency request(s)** in the system:<br>{details_text}<br>"
                    "If you are eligible, please navigate to your dashboard and look for active matches to help save a life!"
                )
            return "Good news! There are currently no active pending emergency requests in the system. The network is stable."
        except Exception:
            return "There are currently no active pending emergency requests in the system. The network is stable."

    # 2. DYNAMIC COMPATIBILITY LOOKUP ENTITY PARSER
    import re
    bt_pattern = r'\b(ab\+|ab-|a\+|a-|b\+|b-|o\+|o-)'
    found_bts = re.findall(bt_pattern, msg)
    if len(found_bts) >= 2:
        donor_gp = found_bts[0].upper()
        recipient_gp = found_bts[1].upper()
        
        # Check direction
        if "receive" in msg or "accept" in msg or "take" in msg:
            first_idx = msg.find(found_bts[0])
            from_idx = msg.find("from")
            if from_idx != -1 and first_idx < from_idx:
                recipient_gp = found_bts[0].upper()
                donor_gp = found_bts[1].upper()
                
        is_compat = check_blood_compatibility(donor_gp, recipient_gp)
        comp_message = (
            f"**Blood Compatibility Check:**<br>"
            f"• Donor: **{donor_gp}**<br>"
            f"• Recipient: **{recipient_gp}**<br>"
            f"• Status: "
        )
        if is_compat:
            comp_message += f"<span style='color:#10b981; font-weight:bold;'>✔ COMPATIBLE</span><br>"
            comp_message += f"Yes, a person with blood type **{donor_gp}** can safely donate red blood cells to a recipient with blood type **{recipient_gp}**."
        else:
            comp_message += f"<span style='color:#ef4444; font-weight:bold;'>✖ INCOMPATIBLE</span><br>"
            comp_message += f"No, a person with blood type **{donor_gp}** cannot donate red blood cells to a recipient with blood type **{recipient_gp}** due to antigen compatibility restrictions."
        return comp_message

    # 3. EXTRA FAQ TOPICS FOR CONTEXT-RICH ANSWERS
    faqs = [
        (
            ["medication", "antibiotics", "aspirin", "medicine", "pill"],
            "**Medication Donation Guidelines:**<br>"
            "• **Antibiotics:** In general, you must complete your full course of antibiotics and be symptom-free for at least 24-48 hours before donating.<br>"
            "• **Aspirin:** If you are donating **platelets**, you must not take aspirin or any aspirin-containing medications for 48 hours before donating. Whole blood is usually fine.<br>"
            "• **Hypertension/Diabetes Meds:** Most people taking medications for high blood pressure or diabetes can donate if their condition is stable and controlled."
        ),
        (
            ["tattoo", "pierc", "needle", "ink"],
            "**Tattoos & Piercings Guidelines:**<br>"
            "• In most regions, there is a waiting period of **3 to 6 months** after getting a tattoo or body piercing before you can donate blood.<br>"
            "• This waiting period exists to reduce the risk of transmitting contractable bloodborne viruses (like Hepatitis B/C) before they can be detected by screening tests."
        ),
        (
            ["alcohol", "beer", "wine", "drink", "hangover"],
            "**Alcohol and Blood Donation:**<br>"
            "• You should **not consume alcohol for at least 24 hours** before donating blood.<br>"
            "• Alcohol causes dehydration, which increases the likelihood of feeling lightheaded, dizzy, or fainting during or after donation.<br>"
            "• Please drink plenty of water or fruit juice instead!"
        ),
        (
            ["eat", "food", "breakfast", "empty stomach", "meal"],
            "**Pre-Donation Food Guidelines:**<br>"
            "• **Never donate on an empty stomach.** Eat a healthy, low-fat meal within 2 to 3 hours before your donation.<br>"
            "• Avoid fatty foods (like burgers or fries) beforehand, as fats in the blood can interfere with mandatory screening tests.<br>"
            "• Focus on iron-rich foods (spinach, beans, lean meats) and drink plenty of water."
        ),
        (
            ["travel", "malaria", "foreign", "trip", "country"],
            "**Travel Limitations:**<br>"
            "• Traveling to regions with endemic malaria or other infectious diseases (like Zika or Dengue) usually requires a **1-month to 12-month deferral period** depending on the specific zone.<br>"
            "• If you have recently traveled outside the country, please inform our coordinators on-site for custom screening."
        ),
        (
            ["eligibility", "eligible", "can i donate", "requirements", "weight", "age"],
            "To donate blood, you must meet these general health parameters:<br>"
            "• **Age:** Between 18 and 65 years old.<br>"
            "• **Weight:** At least 50 kg (110 lbs).<br>"
            "• **Health:** Good general physical health, free of active infections (like cold/flu).<br>"
            "• **Intervention:** No new tattoos or body piercings in the last 3-6 months.<br>"
            "• **Interval:** It must be at least 56 days (8 weeks) since your last whole blood donation."
        ),
        (
            ["how often", "frequency", "interval", "time between", "days", "weeks"],
            "The time you must wait between blood donations depends on the type of donation:<br>"
            "• **Whole Blood:** Once every 56 days (8 weeks).<br>"
            "• **Platelets:** Once every 7 days (up to 24 times a year).<br>"
            "• **Double Red Cells:** Once every 112 days (16 weeks)."
        ),
        (
            ["benefit", "why donate", "advantages", "saving", "purpose"],
            "Donating blood has immense benefits:<br>"
            "• **Save Lives:** One single blood donation can save up to three lives!<br>"
            "• **Free Health Check:** Before giving blood, you get a quick checkup (pulse, blood pressure, temperature, hemoglobin).<br>"
            "• **Heart Health:** Regular donation helps reduce excess iron levels in blood, supporting vascular health."
        ),
        (
            ["after care", "post donation", "eat", "drink", "dizzy", "recovery"],
            "After your donation, please follow these recovery tips:<br>"
            "• Rest in the refreshment area for 10-15 minutes.<br>"
            "• Drink plenty of fluids (water/juice) over the next 24-48 hours.<br>"
            "• Keep the bandage on your arm for a few hours and avoid heavy lifting.<br>"
            "• Eat a hearty meal rich in iron.<br>"
            "• If you feel lightheaded, lie down with your feet elevated until it passes."
        ),
        (
            ["group", "recipient", "compatibility", "universal", "o-", "ab+"],
            "Blood Type Compatibility:<br>"
            "• **Universal Donor:** O Negative (O-) can give blood to anyone in emergencies.<br>"
            "• **Universal Recipient:** AB Positive (AB+) can receive blood of any type.<br>"
            "• Generally, matching groups is essential. Check the 'AI Features' page to see compatible groups in detail."
        ),
        (
            ["hello", "hi", "hey", "greetings", "anyone there"],
            "Hello! I am your BloodLink Assistant. Ask me anything about blood donation: eligibility requirements, donation intervals, health benefits, compatibility, or post-donation care!"
        )
    ]
    
    # Check trigger list match
    for triggers, response in faqs:
        if any(trigger in msg for trigger in triggers):
            return response
            
    return ("I'm sorry, I couldn't find a specific answer to that. "
            "Please ask me about eligibility criteria, donation intervals, benefits of giving blood, post-donation care, or group compatibility!")
