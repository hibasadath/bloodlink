from datetime import datetime
import os
from backend.database import db

def create_notification(user_id: str, title: str, message: str) -> str:
    """
    Creates a dashboard notification for the user.
    """
    notification = {
        "_id": os.urandom(12).hex(),
        "user_id": user_id,
        "title": title,
        "message": message,
        "read_status": False,
        "created_at": datetime.utcnow().isoformat()
    }
    db.insert_one("notifications", notification)
    return notification["_id"]

def send_email_notification(email: str, subject: str, message_body: str):
    """
    Simulates sending an email notification. 
    Can be easily extended to use SMTP, SendGrid, Amazon SES, or Twilio SMS/Push in the future.
    """
    print(f"\n=================== SIMULATED EMAIL SENT ===================")
    print(f"TO: {email}")
    print(f"SUBJECT: {subject}")
    print(f"BODY:\n{message_body}")
    print(f"============================================================\n")

def notify_user_registration(user_id: str, email: str, name: str, role: str):
    title = "Welcome to BloodLink!"
    message = f"Hello {name}, your registration as a {role.replace('_', ' ').title()} was successful."
    create_notification(user_id, title, message)
    
    email_body = f"Hi {name},\n\nWelcome to BloodLink! Your account has been registered successfully as a {role}.\nLog in to access your dashboard and start saving lives.\n\nBest,\nBloodLink Support Team"
    send_email_notification(email, "Welcome to BloodLink", email_body)

def notify_blood_request_received(donor_id: str, donor_email: str, donor_name: str, patient_name: str, group: str, units: int, urgency: str):
    title = f"Urgent: Blood Request for {group}"
    message = f"Immediate blood request for {units} units of {group} for {patient_name} (Urgency: {urgency.capitalize()})."
    create_notification(donor_id, title, message)
    
    email_body = f"Hi {donor_name},\n\nA blood request matching your blood group ({group}) has been posted.\nRecipient Patient: {patient_name}\nRequired units: {units} units\nUrgency Level: {urgency.upper()}\n\nPlease log in to check the details and accept the request.\n\nBest,\nBloodLink System"
    send_email_notification(donor_email, f"Urgent Blood Request: {group}", email_body)

def notify_request_accepted(hospital_id: str, hospital_email: str, hospital_name: str, request_id: str, donor_name: str, group: str):
    title = f"Request Accepted: {group}"
    message = f"Donor {donor_name} has accepted your request reference {request_id[:8]}."
    create_notification(hospital_id, title, message)
    
    email_body = f"Hi {hospital_name},\n\nGreat news! Donor {donor_name} has accepted your blood request for {group} (ID: {request_id}).\nWe have shared your contact details with the donor to organize the collection.\n\nBest,\nBloodLink Notification Engine"
    send_email_notification(hospital_email, f"Blood Request Accepted - {group}", email_body)

def notify_donation_reminder(donor_id: str, donor_email: str, donor_name: str):
    title = "Donation Eligibility Update"
    message = "You are now eligible to donate blood again! Choose a collection point and schedule a donation."
    create_notification(donor_id, title, message)
    
    email_body = f"Hi {donor_name},\n\nIt's been more than 56 days since your last blood donation, meaning you are now eligible to donate again!\nYour contribution can save up to 3 lives. Please log into your dashboard to update your availability.\n\nBest regards,\nBloodLink team"
    send_email_notification(donor_email, "You are eligible to save lives again!", email_body)
