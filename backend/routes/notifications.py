from fastapi import APIRouter, HTTPException, Depends
from typing import List
from backend.database import db
from backend import security
from backend.models import NotificationResponse

router = APIRouter(prefix="/api/notifications", tags=["Notifications"])

@router.get("", response_model=List[NotificationResponse])
def get_user_notifications(current_user: dict = Depends(security.get_current_user)):
    """
    Get notifications for the logged in user.
    """
    return db.find("notifications", {"user_id": current_user["_id"]}, sort=[("created_at", -1)])

@router.put("/{notif_id}/read")
def mark_notification_as_read(
    notif_id: str,
    current_user: dict = Depends(security.get_current_user)
):
    """
    Mark a notification as read.
    """
    notif = db.find_one("notifications", {"_id": notif_id})
    if not notif:
        raise HTTPException(status_code=404, detail="Notification not found")
        
    if notif.get("user_id") != current_user["_id"]:
        raise HTTPException(status_code=403, detail="Unauthorised action")
        
    db.update_one("notifications", {"_id": notif_id}, {"$set": {"read_status": True}})
    return {"message": "Notification marked as read"}

@router.put("/read-all")
def mark_all_notifications_as_read(current_user: dict = Depends(security.get_current_user)):
    """
    Marks all notifications for the user as read.
    """
    user_notifs = db.find("notifications", {"user_id": current_user["_id"], "read_status": False})
    for n in user_notifs:
        db.update_one("notifications", {"_id": n["_id"]}, {"$set": {"read_status": True}})
        
    return {"message": f"{len(user_notifs)} notifications marked as read"}

@router.delete("/{notif_id}")
def delete_notification(
    notif_id: str,
    current_user: dict = Depends(security.get_current_user)
):
    """
    Deletes a notification.
    """
    notif = db.find_one("notifications", {"_id": notif_id})
    if not notif:
        raise HTTPException(status_code=404, detail="Notification not found")
        
    if notif.get("user_id") != current_user["_id"]:
        raise HTTPException(status_code=403, detail="Unauthorised action")
        
    db.delete_one("notifications", {"_id": notif_id})
    return {"message": "Notification deleted"}
