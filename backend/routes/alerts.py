from fastapi import APIRouter, HTTPException, Depends, Request, Header
from pydantic import BaseModel
from typing import Optional
import asyncio
import os
from datetime import datetime, timezone, timedelta
from twilio.rest import Client
from twilio.request_validator import RequestValidator
from schemas import AlertDispatchRequest
from dotenv import load_dotenv
from database import get_database, db
from auth import get_current_user, require_roles
from apscheduler.schedulers.asyncio import AsyncIOScheduler

load_dotenv()

router = APIRouter()

# Authorized village officers registry (demo/prototype mapping)
VILLAGE_OFFICERS = {
    "VIL-001": {"name": "R. Kulkarni (Village Water Officer)", "whatsapp": os.getenv("TWILIO_WHATSAPP_TO", "whatsapp:+910000000001")},
    "VIL-002": {"name": "S. Patil (Village Water Officer)", "whatsapp": os.getenv("TWILIO_WHATSAPP_TO", "whatsapp:+910000000002")},
    "VIL-003": {"name": "M. Deshmukh (Village Water Officer)", "whatsapp": os.getenv("TWILIO_WHATSAPP_TO", "whatsapp:+910000000003")},
    "VIL-004": {"name": "A. Shinde (Village Water Officer)", "whatsapp": os.getenv("TWILIO_WHATSAPP_TO", "whatsapp:+910000000004")},
    "VIL-005": {"name": "P. Joshi (Village Water Officer)", "whatsapp": os.getenv("TWILIO_WHATSAPP_TO", "whatsapp:+910000000005")},
}

def _require_role(role: str, allowed: tuple):
    r = (role or "citizen").lower()
    if r not in allowed:
        raise HTTPException(status_code=403, detail=f"Role '{r}' is not authorized for this action. Required: {allowed}")

def send_twilio_whatsapp(body: str, to_number: str = None) -> str:
    account_sid = os.getenv("TWILIO_ACCOUNT_SID")
    auth_token = os.getenv("TWILIO_AUTH_TOKEN")
    from_whatsapp = os.getenv("TWILIO_WHATSAPP_FROM", "whatsapp:+14155238886")
    target = to_number or os.getenv("TWILIO_WHATSAPP_TO")

    if not account_sid or not auth_token or not target or account_sid == "your_account_sid":
        raise ValueError("Twilio credentials or destination WhatsApp number not configured.")

    if not target.startswith("whatsapp:"):
        target = f"whatsapp:{target}"

    client = Client(account_sid, auth_token)
    message = client.messages.create(from_=from_whatsapp, body=body, to=target)
    return message.sid

class ActionReportRequest(BaseModel):
    corrective_action: str
    inspection_remarks: str
    evidence_note: Optional[str] = None
    gps_coords: Optional[str] = None

class VerifyResolutionRequest(BaseModel):
    approve: bool
    supervisor_remarks: Optional[str] = None

_alert_dispatch_lock = asyncio.Lock()

def _check_village_access(user: dict, village_str: str):
    if user["role"] == "admin":
        return
    assigned = user.get("assigned_villages", [])
    if "*" in assigned:
        return
    if not any(v in village_str for v in assigned):
        raise HTTPException(status_code=403, detail=f"User '{user['username']}' is not assigned to village '{village_str}'.")

# ----------------- 1) Dispatch & Save Alert -----------------
@router.post("/dispatch")
async def dispatch_alert(
    request: AlertDispatchRequest,
    database=Depends(get_database),
    user: dict = Depends(require_roles("officer", "supervisor", "admin")),
    demo_deadline_seconds: Optional[int] = None,
):
    _check_village_access(user, request.village)

    count = await database["alerts"].count_documents({})
    alert_code = f"JD-{count + 1:03d}"

    # Match officer by village prefix or default to VIL-001
    v_key = next((k for k in VILLAGE_OFFICERS if k in request.village), "VIL-001")
    officer = VILLAGE_OFFICERS[v_key]

    deadline_sec = demo_deadline_seconds if (demo_deadline_seconds and demo_deadline_seconds > 0) else int(os.getenv("ESCALATION_MINUTES", "5")) * 60
    now = datetime.now(timezone.utc)
    deadline_at = now + timedelta(seconds=deadline_sec)

    severity = "CRITICAL" if request.status in ("UNSAFE", "Exceeds reference limits") else "MODERATE"
    reason = request.verification_reason or f"Water quality status: {request.status} (TDS={request.tds} ppm, pH={request.ph})"
    required_action = "Inspect source, collect check sample, and submit corrective action report."

    async with _alert_dispatch_lock:
        existing_active = await database["alerts"].find_one({
            "village": request.village,
            "anomaly_reason": reason,
            "status": {"$in": ["Pending", "Acknowledged", "In Progress", "Pending Verification"]},
        })
        if existing_active:
            raise HTTPException(
                status_code=409,
                detail=f"Active alert {existing_active.get('alert_code')} already exists for {request.village} ({existing_active.get('status')})."
            )
        count = await database["alerts"].count_documents({})
        alert_code = f"JD-{count + 1:03d}"

    message_body = (
        f"JalDrishti Alert [{alert_code}]\n"
        f"Location: {request.village}\n"
        f"Assigned Officer: {officer['name']}\n"
        f"Severity: {severity}\n"
        f"Reason: {reason}\n"
        f"Required Action: {required_action}\n"
        f"Deadline: {deadline_at.strftime('%H:%M:%S UTC')}\n\n"
        f"Reply 'ACK {alert_code}' to acknowledge."
    )

    simulated = False
    try:
        msg_sid = send_twilio_whatsapp(message_body, to_number=officer["whatsapp"])
    except Exception as e:
        simulated = True
        msg_sid = f"SIM_{alert_code}_{int(now.timestamp())}"
        print(f"[Alert Simulation Mode] {e}")

    alert_doc = {
        "alert_code": alert_code,
        "village": request.village,
        "assigned_officer": officer["name"],
        "assigned_whatsapp": officer["whatsapp"],
        "severity": severity,
        "anomaly_reason": reason,
        "required_action": required_action,
        "status": "Pending",
        "sent_at": now,
        "deadline_at": deadline_at,
        "demo_mode": bool(demo_deadline_seconds),
        "message_sid": msg_sid,
        "delivery_mode": "simulated" if simulated else "twilio_whatsapp",
        "water_status": request.status,
        "turbidity": request.turbidity,
        "ph": request.ph,
        "tds": request.tds,
        "corrective_action": None,
        "timeline": [
            {"event": "Alert Dispatched", "actor": user["username"], "timestamp": now.isoformat(), "details": f"Assigned to {officer['name']} ({'simulated' if simulated else 'Twilio'})"}
        ],
    }

    result = await database["alerts"].insert_one(alert_doc)
    return {
        "status": "success",
        "alert_id": str(result.inserted_id),
        "alert_code": alert_code,
        "message_sid": msg_sid,
        "delivery_mode": alert_doc["delivery_mode"],
        "action_status": "Pending",
        "assigned_officer": officer["name"],
    }

# ----------------- 2) Twilio WhatsApp Webhook -----------------
@router.post("/webhook")
async def twilio_webhook(request: Request, database=Depends(get_database)):
    body_text = ""
    sender_number = ""
    msg_sid_in = ""
    content_type = request.headers.get("content-type", "")

    if "application/x-www-form-urlencoded" in content_type or "multipart/form-data" in content_type:
        form_data = await request.form()
        # Require valid Twilio signature for public form requests unless controlled local test mode is enabled
        sig = request.headers.get("X-Twilio-Signature")
        auth_token = os.getenv("TWILIO_AUTH_TOKEN")
        allow_local = os.getenv("ALLOW_LOCAL_WEBHOOK_TEST", "false").lower() == "true"
        if auth_token and not allow_local:
            if not sig or not RequestValidator(auth_token).validate(str(request.url), dict(form_data), sig):
                raise HTTPException(status_code=403, detail="Invalid or missing Twilio webhook signature.")
        body_text = str(form_data.get("Body", "")).strip()
        sender_number = str(form_data.get("From", "")).strip()
        msg_sid_in = str(form_data.get("MessageSid", "")).strip()
    else:
        json_data = await request.json()
        body_text = str(json_data.get("Body") or json_data.get("text", "")).strip()
        sender_number = str(json_data.get("From") or json_data.get("from", "")).strip()
        msg_sid_in = str(json_data.get("MessageSid", "")).strip()

    if msg_sid_in:
        dup = await database["alert_responses"].find_one({"message_sid": msg_sid_in})
        if dup:
            return {"status": "ignored", "message": "Duplicate webhook MessageSid."}

    # Parse alert code if provided (e.g. "ACK JD-001")
    parts = body_text.upper().split()
    cmd = parts[0] if parts else ""
    code = next((p for p in parts if p.startswith("JD-")), None)

    query = {"alert_code": code} if code else {"status": {"$in": ["Pending", "Acknowledged", "In Progress", "Escalated"]}}
    alert = await database["alerts"].find_one(query, sort=[("sent_at", -1)])
    if not alert:
        return {"status": "ignored", "message": "Matching active alert not found."}

    # Verify sender authorization
    expected_wa = alert.get("assigned_whatsapp", "")
    if expected_wa and sender_number and sender_number != expected_wa:
        await database["alert_responses"].insert_one({
            "alert_id": str(alert["_id"]),
            "alert_code": alert.get("alert_code"),
            "sender": sender_number,
            "body": body_text,
            "authorized": False,
            "received_at": datetime.now(timezone.utc),
        })
        raise HTTPException(status_code=403, detail="Unauthorized sender: WhatsApp number does not match assigned officer.")

    now = datetime.now(timezone.utc)
    if cmd == "ACK":
        new_status = "Acknowledged"
    elif cmd in ("PROGRESS", "IN_PROGRESS"):
        new_status = "In Progress"
    elif cmd == "RESOLVED":
        # Prevent premature resolution via raw WhatsApp without supervisor verification
        if alert.get("status") != "Pending Verification":
            raise HTTPException(status_code=400, detail="Premature resolution blocked: submit corrective action and supervisor verification first.")
        new_status = "Resolved"
    else:
        return {"status": "ignored", "message": f"Unrecognized command '{body_text}'. Use ACK <ALERT_ID>."}

    timeline_entry = {"event": f"WhatsApp {new_status}", "actor": sender_number or alert.get("assigned_officer"), "timestamp": now.isoformat(), "details": body_text}
    await database["alerts"].update_one(
        {"_id": alert["_id"]},
        {"$set": {"status": new_status}, "$push": {"timeline": timeline_entry}}
    )
    await database["alert_responses"].insert_one({
        "alert_id": str(alert["_id"]),
        "alert_code": alert.get("alert_code"),
        "message_sid": msg_sid_in or None,
        "sender": sender_number,
        "body": body_text,
        "authorized": True,
        "new_status": new_status,
        "received_at": now,
    })
    return {"status": "success", "alert_code": alert.get("alert_code"), "updated_status": new_status}

# ----------------- 3) Officer Corrective Action Submission -----------------
@router.post("/{alert_code}/action")
async def submit_corrective_action(
    alert_code: str,
    payload: ActionReportRequest,
    database=Depends(get_database),
    user: dict = Depends(require_roles("officer", "supervisor", "admin")),
):
    alert = await database["alerts"].find_one({"alert_code": alert_code})
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found.")
    _check_village_access(user, alert.get("village", ""))
    if alert.get("status") == "Resolved":
        raise HTTPException(status_code=400, detail="Alert is already resolved.")

    now = datetime.now(timezone.utc)
    action_record = {
        **payload.model_dump(),
        "submitted_by": user["username"],
        "submitted_by_role": user["role"],
        "submitted_at": now.isoformat(),
    }
    timeline_entry = {
        "event": "Corrective Action Submitted (Pending Verification)",
        "actor": user["username"],
        "timestamp": now.isoformat(),
        "details": payload.corrective_action,
    }
    await database["alerts"].update_one(
        {"_id": alert["_id"]},
        {"$set": {"status": "Pending Verification", "corrective_action": action_record}, "$push": {"timeline": timeline_entry}}
    )
    return {"status": "success", "alert_code": alert_code, "updated_status": "Pending Verification"}

# ----------------- 4) Supervisor Verification -----------------
@router.post("/{alert_code}/verify")
async def verify_resolution(
    alert_code: str,
    payload: VerifyResolutionRequest,
    database=Depends(get_database),
    user: dict = Depends(require_roles("supervisor", "admin")),
):
    alert = await database["alerts"].find_one({"alert_code": alert_code})
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found.")
    _check_village_access(user, alert.get("village", ""))
    if alert.get("status") != "Pending Verification":
        raise HTTPException(status_code=400, detail="Alert must be in 'Pending Verification' before supervisor review.")
    if alert.get("corrective_action", {}).get("submitted_by") == user["username"] and user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Officers/supervisors cannot approve their own corrective actions.")

    now = datetime.now(timezone.utc)
    new_status = "Resolved" if payload.approve else "In Progress"
    timeline_entry = {
        "event": "Supervisor Approved Resolution" if payload.approve else "Supervisor Requested Further Action",
        "actor": user["username"],
        "timestamp": now.isoformat(),
        "details": payload.supervisor_remarks or ("Verified and closed" if payload.approve else "Re-opened for further action"),
    }
    await database["alerts"].update_one(
        {"_id": alert["_id"]},
        {"$set": {"status": new_status, "resolved_at": now if payload.approve else None}, "$push": {"timeline": timeline_entry}}
    )
    return {"status": "success", "alert_code": alert_code, "updated_status": new_status}

# ----------------- 5) Escalation Background Job -----------------
async def check_and_escalate_alerts():
    try:
        now = datetime.now(timezone.utc)
        district_number = os.getenv("DISTRICT_OFFICIAL_NUMBER") or os.getenv("TWILIO_WHATSAPP_TO", "whatsapp:+910000000099")
        cursor = db["alerts"].find({"status": "Pending", "deadline_at": {"$lte": now}})
        async for alert in cursor:
            alert_id_str = str(alert["_id"])
            if await db["alert_escalations"].find_one({"alert_id": alert_id_str}):
                continue
            code = alert.get("alert_code", alert_id_str)
            msg = f"ESCALATION [{code}]: Unacknowledged alert at {alert.get('village')} past deadline."
            try:
                esc_sid = send_twilio_whatsapp(msg, to_number=district_number)
                esc_mode = "twilio_whatsapp"
            except Exception:
                esc_sid = f"SIM_ESC_{code}_{int(now.timestamp())}"
                esc_mode = "simulated"
            await db["alert_escalations"].insert_one({
                "alert_id": alert_id_str,
                "alert_code": code,
                "escalated_to": district_number,
                "message_sid": esc_sid,
                "delivery_mode": esc_mode,
                "escalated_at": now,
            })
            await db["alerts"].update_one(
                {"_id": alert["_id"]},
                {
                    "$set": {"status": "Escalated", "escalated_at": now},
                    "$push": {"timeline": {"event": "Auto-Escalated", "actor": "APScheduler", "timestamp": now.isoformat(), "details": f"Escalated to {district_number} ({esc_mode})"}}
                }
            )
    except Exception as e:
        print(f"[Escalation Job Error]: {e}")

scheduler = AsyncIOScheduler()
scheduler.add_job(check_and_escalate_alerts, "interval", seconds=30, id="escalation_job", replace_existing=True)

# ----------------- 6) List Alert Status -----------------
@router.get("/status")
async def list_alert_status(
    limit: int = 50,
    database=Depends(get_database),
    user: dict = Depends(get_current_user),
):
    alerts = []
    cursor = database["alerts"].find().sort("sent_at", -1).limit(limit)
    async for doc in cursor:
        doc["id"] = str(doc.pop("_id"))
        for field in ["sent_at", "deadline_at", "resolved_at", "escalated_at"]:
            if isinstance(doc.get(field), datetime):
                doc[field] = doc[field].isoformat()
        alerts.append(doc)
    return alerts
