from fastapi import APIRouter, HTTPException, Depends
from backend.models import ChatRequest, ChatResponse
from backend import security
from backend.services.ai_forecast import predict_blood_demand, recommend_nearest_donors, get_chatbot_response

router = APIRouter(prefix="/api/ai", tags=["AI Features"])

@router.get("/predict/{blood_group}")
def get_prediction_metrics(
    blood_group: str,
    current_user: dict = Depends(security.get_current_user)
):
    """
    Exposes ML prediction metrics for a blood group including future trends and alerts.
    """
    bg = blood_group.upper().replace(" ", "+") # encode symbol
    valid_groups = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"]
    if bg not in valid_groups:
        raise HTTPException(status_code=400, detail="Invalid blood group specified")
        
    return predict_blood_demand(bg)

@router.get("/recommend-donors")
def get_nearest_eligible_donors(
    blood_group: str,
    lat: float,
    lon: float,
    limit: int = 5,
    current_user: dict = Depends(security.get_current_user)
):
    """
    Recommends nearby available and eligible compatible donors.
    """
    bg = blood_group.upper()
    valid_groups = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"]
    if bg not in valid_groups:
        raise HTTPException(status_code=400, detail="Invalid blood group specified")
        
    return recommend_nearest_donors(lat, lon, bg, limit)

@router.post("/chat", response_model=ChatResponse)
def chatbot_query(
    chat_req: ChatRequest,
    current_user: dict = Depends(security.get_current_user)
):
    """
    Answers questions about blood donation requirements using the AI chatbot.
    """
    answer = get_chatbot_response(chat_req.message)
    return {"reply": answer}
