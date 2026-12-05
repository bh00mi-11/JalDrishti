from fastapi import APIRouter, HTTPException, Depends, Request
import os
from datetime import datetime, timezone, timedelta
from twilio.rest import Client
from schemas import AlertDispatchRequest
from dotenv import load_dotenv
from database import get_database, db
from apscheduler.schedulers.asyncio import AsyncIOScheduler

load_dotenv()

router = APIRouter()

# ----------------- Twilio Helpers -----------------
def send_twilio_whatsapp(body: str, to_number: str = None) -> str:
    account_sid = os.getenv("TWILIO_ACCOUNT_SID")
    auth_token = os.getenv("TWILIO_AUTH_TOKEN")
    from_whatsapp = os.getenv("TWILIO_WHATSAPP_FROM", "whatsapp:+14155238886")
    target = to_number or os.getenv("TWILIO_WHATSAPP_TO")

    if not account_sid or not auth_token or not target:
        raise ValueError("Twilio credentials or destination WhatsApp number not configured.")

    if not target.startswith("whatsapp:"):
        target = f"whatsapp:{target}"

    client = Client(account_sid, auth_token)
    message = client.messages.create(
        from_=from_whatsapp,
        body=body,
        to=target
    )
    return message.sid

# ----------------- 1) Dispatch & Save Alert -----------------
@router.post("/dispatch")
async def dispatch_alert(request: AlertDispatchRequest, database=Depends(get_database)):
    if request.is_visual_verification:
        message_body = f"""⚠️ Water Quality Verification Required

Village: {request.village}
Sensor Assessment: {request.status}
Visual Verification: {request.visual_class}

A discrepancy was detected between the sensor-based assessment and visual verification.

{request.verification_reason}"""
    else:
        message_body = f"""🚨 Water Quality Alert

Village: {request.village}

Status: {request.status}
Turbidity: {request.turbidity} NTU
pH: {request.ph}
TDS: {request.tds} ppm

Please reply ACK to acknowledge or RESOLVED when addressed."""

    simulated = False
    try:
        msg_sid = send_twilio_whatsapp(message_body)
    except Exception as e:
        simulated = True
        msg_sid = f"SIM_{int(datetime.now(timezone.utc).timestamp())}"
        print(f"[Alert Simulation Mode] Twilio unavailable ({e}); recorded simulated alert {msg_sid}")

    alert_doc = {
        "village": request.village,
        "status": "Pending",
        "sent_at": datetime.now(timezone.utc),
        "message_sid": msg_sid,
        "delivery_mode": "simulated" if simulated else "twilio_whatsapp",
        "water_status": request.status,
        "turbidity": request.turbidity,
        "ph": request.ph,
        "tds": request.tds,
        "is_visual_verification": request.is_visual_verification,
        "visual_class": request.visual_class,
        "verification_reason": request.verification_reason,
        "acknowledged_at": None,
        "in_progress_at": None,
        "resolved_at": None,
        "escalated_at": None,
    }

    result = await database["alerts"].insert_one(alert_doc)

    return {
        "status": "success",
        "message_sid": msg_sid,
        "delivery_mode": alert_doc["delivery_mode"],
        "alert_id": str(result.inserted_id),
        "action_status": "Pending"
    }

# ----------------- 2) Twilio WhatsApp Webhook -----------------
@router.post("/webhook")
async def twilio_webhook(request: Request, database=Depends(get_database)):
    # Support both url-encoded form data (Twilio standard) and JSON payloads
    body_text = ""
    sender_number = ""

    content_type = request.headers.get("content-type", "")
    if "application/x-www-form-urlencoded" in content_type or "multipart/form-data" in content_type:
        form_data = await request.form()
        body_text = str(form_data.get("Body", "")).strip()
        sender_number = str(form_data.get("From", "")).strip()
    else:
        try:
            json_data = await request.json()
            body_text = str(json_data.get("Body") or json_data.get("text", "")).strip()
            sender_number = str(json_data.get("From") or json_data.get("from", "")).strip()
        except Exception:
            pass

    # Prevent duplicate webhook processing by MessageSid
    msg_sid_in = ""
    if "application/x-www-form-urlencoded" in content_type or "multipart/form-data" in content_type:
        msg_sid_in = str(form_data.get("MessageSid", "")).strip()
    if msg_sid_in:
        dup = await database["alert_responses"].find_one({"message_sid": msg_sid_in})
        if dup:
            return {"status": "ignored", "message": "Duplicate webhook MessageSid."}

    reply_upper = body_text.upper()
    now = datetime.now(timezone.utc)

    # Find the most recent active alert
    active_alert = await database["alerts"].find_one(
        {"status": {"$in": ["Pending", "Acknowledged", "In Progress", "Escalated"]}},
        sort=[("sent_at", -1)]
    )

    if not active_alert:
        return {"status": "ignored", "message": "No active alert to update."}

    new_status = None
    update_fields = {}

    if "ACK" in reply_upper:
        new_status = "Acknowledged"
        update_fields["status"] = "Acknowledged"
        update_fields["acknowledged_at"] = now
    elif "PROGRESS" in reply_upper:
        new_status = "In Progress"
        update_fields["status"] = "In Progress"
        update_fields["in_progress_at"] = now
    elif "RESOLVED" in reply_upper:
        new_status = "Resolved"
        update_fields["status"] = "Resolved"
        update_fields["resolved_at"] = now
    else:
        return {"status": "ignored", "message": f"Unrecognized keyword: '{body_text}'. Use ACK, PROGRESS, or RESOLVED."}

    await database["alerts"].update_one(
        {"_id": active_alert["_id"]},
        {"$set": update_fields}
    )
    await database["alert_responses"].insert_one({
        "alert_id": str(active_alert["_id"]),
        "message_sid": msg_sid_in or None,
        "sender": sender_number,
        "body": body_text,
        "new_status": new_status,
        "received_at": now,
    })

    return {
        "status": "success",
        "alert_id": str(active_alert["_id"]),
        "updated_status": new_status,
        "received_from": sender_number
    }

# ----------------- 3) Escalation Background Job -----------------
async def check_and_escalate_alerts():
    try:
        minutes = int(os.getenv("ESCALATION_MINUTES", "5"))
        cutoff = datetime.now(timezone.utc) - timedelta(minutes=minutes)
        district_number = os.getenv("DISTRICT_OFFICIAL_NUMBER") or os.getenv("TWILIO_WHATSAPP_TO")

        if not district_number:
            return

        cursor = db["alerts"].find({
            "status": "Pending",
            "sent_at": {"$lte": cutoff}
        })

        async for alert in cursor:
            village = alert.get("village", "Unknown Village")
            water_status = alert.get("water_status", "UNSAFE")
            sent_str = alert.get("sent_at").strftime("%Y-%m-%d %H:%M:%S UTC") if alert.get("sent_at") else "N/A"

            escalation_msg = f"""🚨 ESCALATION NOTICE to District Health Official

Village: {village}
Current Water Status: {water_status}
Original Alert Sent: {sent_str}

Reason: Primary Point of Contact failed to acknowledge within {minutes} minutes.
Immediate intervention recommended."""

            try:
                esc_exists = await db["alert_escalations"].find_one({"alert_id": str(alert["_id"])})
                if esc_exists:
                    continue
                try:
                    esc_sid = send_twilio_whatsapp(escalation_msg, to_number=district_number)
                    esc_mode = "twilio_whatsapp"
                except Exception:
                    esc_sid = f"SIM_ESC_{int(datetime.now(timezone.utc).timestamp())}"
                    esc_mode = "simulated"
                await db["alert_escalations"].insert_one({
                    "alert_id": str(alert["_id"]),
                    "village": village,
                    "escalated_to": district_number,
                    "message_sid": esc_sid,
                    "delivery_mode": esc_mode,
                    "escalated_at": datetime.now(timezone.utc),
                })
                await db["alerts"].update_one(
                    {"_id": alert["_id"]},
                    {"$set": {
                        "status": "Escalated",
                        "escalated_at": datetime.now(timezone.utc)
                    }}
                )
                print(f"[Escalation] Alert for {village} escalated to District Official.")
            except Exception as esc_err:
                print(f"[Escalation Error] Failed to dispatch escalation for {village}: {esc_err}")
    except Exception as e:
        print(f"[Escalation Job Error]: {e}")

scheduler = AsyncIOScheduler()
scheduler.add_job(check_and_escalate_alerts, "interval", minutes=1, id="escalation_job", replace_existing=True)

# ----------------- 4) List Alert Status -----------------
@router.get("/status")
async def list_alert_status(limit: int = 50, database=Depends(get_database)):
    alerts = []
    cursor = database["alerts"].find().sort("sent_at", -1).limit(limit)
    async for doc in cursor:
        doc["id"] = str(doc["_id"])
        del doc["_id"]
        # Format timestamps as ISO strings
        for field in ["sent_at", "acknowledged_at", "resolved_at", "escalated_at"]:
            if doc.get(field):
                doc[field] = doc[field].isoformat()
        alerts.append(doc)
    return alerts
