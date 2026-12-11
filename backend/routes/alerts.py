import asyncio
from fastapi import APIRouter, HTTPException, Depends, Request, Header
from pydantic import BaseModel
from typing import Optional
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
_alert_dispatch_lock = asyncio.Lock()

SIMULATED_VILLAGE_IDS = {f"VIL-{i:03d}" for i in range(2, 21)}


def _is_simulated_village(village_str: str, reg_doc: Optional[dict] = None) -> bool:
    if reg_doc and reg_doc.get("data_source") == "SIMULATED":
        return True
    if "Synthetic Demo" in (village_str or ""):
        return True
    return any(vid in (village_str or "") for vid in SIMULATED_VILLAGE_IDS)


def _check_village_access(user: dict, village_str: str):
    if user["role"] == "admin":
        return
    assigned = user.get("assigned_villages", [])
    if "*" in assigned:
        return
    if not any(v in village_str for v in assigned):
        raise HTTPException(status_code=403, detail=f"User '{user['username']}' is not assigned to village '{village_str}'.")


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


async def create_and_dispatch_alert_internal(
    database,
    village: str,
    status_label: str,
    tds: float,
    ph: float,
    turbidity: float,
    reason: str,
    alert_source: str = "SYSTEM_AUTO",
    alert_category: str = "PRELIMINARY_RISK",
    actor: str = "SYSTEM_AUTO",
    trigger_reading_id: Optional[str] = None,
    demo_deadline_seconds: Optional[int] = None,
    raise_on_duplicate: bool = False,
) -> Optional[dict]:
    # Resolve village record from MongoDB (if registered)
    reg_doc = await database["villages"].find_one({"$or": [{"id": village}, {"name": village}]})
    is_sim = _is_simulated_village(village, reg_doc)

    # Dynamic recipient resolution (no cross-village fallback)
    if reg_doc:
        officer_name = reg_doc.get("responsible_officer") or reg_doc.get("officer_username") or "Unassigned"
        officer_wa = reg_doc.get("officer_whatsapp")
        supervisor_wa = reg_doc.get("supervisor_whatsapp")
    elif "VIL-001" in village:
        officer_name = "VIL-001 Officer"
        officer_wa = os.getenv("TWILIO_WHATSAPP_TO")
        supervisor_wa = os.getenv("DISTRICT_OFFICIAL_NUMBER") or os.getenv("TWILIO_WHATSAPP_TO")
    elif is_sim:
        officer_name = "Simulated Village Officer"
        officer_wa = "SIMULATED_WHATSAPP"
        supervisor_wa = "SIMULATED_SUPERVISOR"
    else:
        officer_name = "Unassigned"
        officer_wa = None
        supervisor_wa = None

    now = datetime.now(timezone.utc)
    deadline_sec = demo_deadline_seconds if (demo_deadline_seconds and demo_deadline_seconds > 0) else int(os.getenv("ESCALATION_MINUTES", "5")) * 60
    deadline_at = now + timedelta(seconds=deadline_sec)
    severity = "CRITICAL" if status_label in ("UNSAFE", "Exceeds reference limits", "Preliminary: Outside Reference Limits") else "MODERATE"
    required_action = "Inspect source, verify sensor, and submit corrective action report."

    async with _alert_dispatch_lock:
        existing_active = await database["alerts"].find_one({
            "village": village,
            "anomaly_reason": reason,
            "status": {"$in": ["Pending", "Acknowledged", "In Progress", "Pending Verification"]},
        })
        if existing_active:
            if raise_on_duplicate:
                raise HTTPException(
                    status_code=409,
                    detail=f"Active alert {existing_active.get('alert_code')} already exists for {village} ({existing_active.get('status')})."
                )
            return None

        count = await database["alerts"].count_documents({})
        alert_code = f"JD-{count + 1:03d}"

        msg_body = (
            f"JalDrishti Alert [{alert_code}] ({alert_source})\n"
            f"Location: {village}\n"
            f"Category: {alert_category} | Severity: {severity}\n"
            f"Reason: {reason}\n"
            f"Deadline: {deadline_at.strftime('%H:%M:%S UTC')}\n"
            f"Reply 'ACK {alert_code}' to acknowledge."
        )

        if is_sim:
            delivery_mode = "simulated"
            delivery_status = "Simulated (No External WhatsApp)"
            msg_sid = f"SIM_{alert_code}_{int(now.timestamp())}"
        elif not officer_wa:
            delivery_mode = "unconfigured"
            delivery_status = "Recipient Not Configured"
            msg_sid = f"UNCONF_{alert_code}_{int(now.timestamp())}"
        else:
            try:
                msg_sid = send_twilio_whatsapp(msg_body, to_number=officer_wa)
                delivery_mode = "twilio_whatsapp"
                delivery_status = "Delivered"
            except Exception as e:
                delivery_mode = "failed"
                delivery_status = f"Delivery Failed: {str(e)[:120]}"
                msg_sid = f"FAIL_{alert_code}_{int(now.timestamp())}"

        alert_doc = {
            "alert_code": alert_code,
            "village": village,
            "is_simulated": is_sim,
            "alert_source": alert_source,
            "alert_category": alert_category,
            "trigger_reading_id": trigger_reading_id,
            "assigned_officer": officer_name,
            "assigned_whatsapp": officer_wa,
            "supervisor_whatsapp": supervisor_wa,
            "severity": severity,
            "anomaly_reason": reason,
            "required_action": required_action,
            "status": "Pending",
            "sent_at": now,
            "deadline_at": deadline_at,
            "demo_mode": bool(demo_deadline_seconds),
            "message_sid": msg_sid,
            "delivery_mode": delivery_mode,
            "delivery_status": delivery_status,
            "water_status": status_label,
            "turbidity": turbidity,
            "ph": ph,
            "tds": tds,
            "corrective_action": None,
            "timeline": [
                {"event": f"Alert Dispatched ({alert_source})", "actor": actor, "timestamp": now.isoformat(), "details": f"{delivery_status} | {reason}"}
            ],
        }
        result = await database["alerts"].insert_one(alert_doc)
        return {
            "status": "success",
            "alert_id": str(result.inserted_id),
            "alert_code": alert_code,
            "alert_source": alert_source,
            "is_simulated": is_sim,
            "message_sid": msg_sid,
            "delivery_mode": delivery_mode,
            "delivery_status": delivery_status,
            "action_status": "Pending",
            "assigned_officer": officer_name,
        }


class DemoWhatsAppRequest(BaseModel):
    village: str = "VIL-002"
    turbidity: float = 14.2
    tds: float = 1280.0
    ph: float = 9.2
    demo_deadline_seconds: int = 60


# ----------------- 1b) Controlled WhatsApp Demo Mode (Admin Only) -----------------
@router.get("/demo-config")
async def get_demo_whatsapp_config(user: dict = Depends(get_current_user)):
    return {
        "enabled": os.getenv("ENABLE_WHATSAPP_DEMO_MODE", "false").lower() == "true",
        "village_id": os.getenv("DEMO_SYNTHETIC_VILLAGE_ID", "VIL-002"),
    }


@router.post("/demo-whatsapp")
async def trigger_demo_whatsapp_alert(
    request: DemoWhatsAppRequest,
    database=Depends(get_database),
    user: dict = Depends(require_roles("admin")),
):
    if os.getenv("ENABLE_WHATSAPP_DEMO_MODE", "false").lower() != "true":
        raise HTTPException(
            status_code=403,
            detail="WhatsApp demonstration mode is disabled. Set ENABLE_WHATSAPP_DEMO_MODE=true.",
        )

    designated_village = os.getenv("DEMO_SYNTHETIC_VILLAGE_ID", "VIL-002")
    if request.village != designated_village:
        raise HTTPException(
            status_code=400,
            detail=f"Demo WhatsApp alerts are restricted to the designated synthetic village ({designated_village}).",
        )

    if not _is_simulated_village(request.village):
        raise HTTPException(
            status_code=400,
            detail="Demo WhatsApp alerts cannot be triggered for a physical monitoring village.",
        )

    demo_officer_wa = (os.getenv("DEMO_OFFICER_WHATSAPP") or "").strip()
    demo_supervisor_wa = (os.getenv("DEMO_SUPERVISOR_WHATSAPP") or "").strip()
    if not demo_officer_wa:
        raise HTTPException(status_code=400, detail="DEMO_OFFICER_WHATSAPP is not configured.")

    existing = await database["alerts"].find_one({
        "village": request.village,
        "is_demo_incident": True,
        "status": {"$in": ["Pending", "Acknowledged", "In Progress", "Pending Verification", "Escalated"]},
    })
    if existing:
        return {
            "status": "deduplicated",
            "alert_id": str(existing["_id"]),
            "alert_code": existing.get("alert_code"),
            "action_status": existing.get("status"),
            "is_demo_incident": True,
            "message": "Active demo alert already exists for this village.",
        }

    now = datetime.now(timezone.utc)
    count = await database["alerts"].count_documents({})
    alert_code = f"JD-{count + 1:03d}"
    deadline_at = now + timedelta(seconds=max(15, request.demo_deadline_seconds))
    reason = (
        f"DEMO_WHATSAPP: Synthetic water quality scenario "
        f"(TDS={request.tds} ppm, pH={request.ph}, Turbidity={request.turbidity} NTU)"
    )
    msg = (
        f"DEMO ALERT — NOT A REAL WATER QUALITY INCIDENT\n"
        f"Alert ID: {alert_code}\n"
        f"Location: {request.village} (Synthetic Demo)\n"
        f"Severity: HIGH\n"
        f"Reason: {reason}\n"
        f"Reply 'ACK {alert_code}' to acknowledge."
    )

    try:
        msg_sid = send_twilio_whatsapp(msg, to_number=demo_officer_wa)
        delivery_mode = "twilio_whatsapp_demo"
        delivery_status = "Delivered"
    except Exception as e:
        msg_sid = f"FAIL_DEMO_{alert_code}_{int(now.timestamp())}"
        delivery_mode = "failed"
        delivery_status = f"Failed: {str(e)[:120]}"

    alert_doc = {
        "alert_code": alert_code,
        "village": request.village,
        "is_simulated": True,
        "is_demo_incident": True,
        "alert_source": "DEMO_WHATSAPP",
        "alert_category": "DEMO_SCENARIO",
        "assigned_officer": "Demo Officer",
        "assigned_whatsapp": demo_officer_wa,
        "supervisor_whatsapp": demo_supervisor_wa or None,
        "severity": "HIGH",
        "anomaly_reason": reason,
        "required_action": "Reply ACK via WhatsApp and submit corrective action in dashboard.",
        "status": "Pending",
        "sent_at": now,
        "deadline_at": deadline_at,
        "demo_mode": True,
        "message_sid": msg_sid,
        "delivery_mode": delivery_mode,
        "delivery_status": delivery_status,
        "water_status": "DEMO_UNSAFE",
        "turbidity": request.turbidity,
        "ph": request.ph,
        "tds": request.tds,
        "corrective_action": None,
        "timeline": [
            {
                "event": "Demo Alert Dispatched (DEMO_WHATSAPP)",
                "actor": user.get("username", "admin"),
                "timestamp": now.isoformat(),
                "details": f"{delivery_status} | {reason}",
            }
        ],
    }
    result = await database["alerts"].insert_one(alert_doc)
    return {
        "status": "success",
        "alert_id": str(result.inserted_id),
        "alert_code": alert_code,
        "alert_source": "DEMO_WHATSAPP",
        "is_simulated": True,
        "is_demo_incident": True,
        "message_sid": msg_sid,
        "delivery_mode": delivery_mode,
        "delivery_status": delivery_status,
        "action_status": "Pending",
    }


# ----------------- 1) Manual Dispatch -----------------
@router.post("/dispatch")
async def dispatch_alert(
    request: AlertDispatchRequest,
    database=Depends(get_database),
    user: dict = Depends(require_roles("officer", "supervisor", "admin")),
    demo_deadline_seconds: Optional[int] = None,
):
    _check_village_access(user, request.village)
    reason = request.verification_reason or f"Water quality status: {request.status} (TDS={request.tds} ppm, pH={request.ph})"
    return await create_and_dispatch_alert_internal(
        database=database,
        village=request.village,
        status_label=request.status,
        tds=request.tds,
        ph=request.ph,
        turbidity=request.turbidity,
        reason=reason,
        alert_source="MANUAL",
        alert_category="PRELIMINARY_RISK",
        actor=user["username"],
        demo_deadline_seconds=demo_deadline_seconds,
        raise_on_duplicate=True,
    )


# ----------------- 2) Dashboard Acknowledge -----------------
@router.post("/{alert_code}/acknowledge")
async def acknowledge_alert_dashboard(
    alert_code: str,
    database=Depends(get_database),
    user: dict = Depends(require_roles("officer", "supervisor", "admin")),
):
    alert = await database["alerts"].find_one({"alert_code": alert_code})
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found.")
    _check_village_access(user, alert.get("village", ""))
    if alert.get("status") != "Pending":
        raise HTTPException(status_code=400, detail=f"Cannot acknowledge alert in '{alert.get('status')}' state.")
    now = datetime.now(timezone.utc)
    await database["alerts"].update_one(
        {"_id": alert["_id"]},
        {
            "$set": {"status": "Acknowledged", "acknowledged_at": now},
            "$push": {"timeline": {"event": "Dashboard Acknowledged", "actor": user["username"], "timestamp": now.isoformat(), "details": f"Role: {user['role']}"}}
        }
    )
    await database["alert_responses"].insert_one({
        "alert_id": str(alert["_id"]),
        "alert_code": alert_code,
        "sender": user["username"],
        "role": user["role"],
        "channel": "dashboard",
        "authorized": True,
        "new_status": "Acknowledged",
        "received_at": now,
    })
    return {"status": "success", "alert_code": alert_code, "updated_status": "Acknowledged"}


# ----------------- 3) Twilio WhatsApp Webhook -----------------
@router.post("/webhook")
async def twilio_webhook(request: Request, database=Depends(get_database)):
    body_text = ""
    sender_number = ""
    msg_sid_in = ""
    content_type = request.headers.get("content-type", "")

    if "application/x-www-form-urlencoded" in content_type or "multipart/form-data" in content_type:
        form_data = await request.form()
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

    parts = body_text.upper().split()
    cmd = parts[0] if parts else ""
    code = next((p for p in parts if p.startswith("JD-")), None)
    query = {"alert_code": code} if code else {"status": {"$in": ["Pending", "Acknowledged", "In Progress", "Escalated"]}}
    alert = await database["alerts"].find_one(query, sort=[("sent_at", -1)])
    if not alert:
        return {"status": "ignored", "message": "Matching active alert not found."}

    expected_wa = alert.get("assigned_whatsapp") or ""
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
        "channel": "whatsapp",
        "authorized": True,
        "new_status": new_status,
        "received_at": now,
    })
    return {"status": "success", "alert_code": alert.get("alert_code"), "updated_status": new_status}


# ----------------- 4) Officer Corrective Action Submission -----------------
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
    if alert.get("status") in ("Resolved", "Pending Verification"):
        raise HTTPException(status_code=400, detail=f"Invalid state transition from '{alert.get('status')}'.")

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


# ----------------- 5) Supervisor Verification -----------------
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
    if alert.get("corrective_action", {}).get("submitted_by") == user["username"]:
        raise HTTPException(status_code=403, detail="No user, including administrators, may approve their own corrective action.")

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


# ----------------- 6) Escalation Background Job -----------------
async def check_and_escalate_alerts(database=None):
    target_db = database if database is not None else db
    try:
        now = datetime.now(timezone.utc)
        cursor = target_db["alerts"].find({"status": "Pending", "deadline_at": {"$lte": now}})
        async for alert in cursor:
            alert_id_str = str(alert["_id"])
            if await target_db["alert_escalations"].find_one({"alert_id": alert_id_str}):
                continue
            code = alert.get("alert_code", alert_id_str)
            is_sim = bool(alert.get("is_simulated"))
            is_demo = bool(alert.get("is_demo_incident"))
            if is_demo:
                sup_wa = alert.get("supervisor_whatsapp") or os.getenv("DEMO_SUPERVISOR_WHATSAPP")
                msg = (
                    f"DEMO ALERT — NOT A REAL WATER QUALITY INCIDENT\n"
                    f"ESCALATION [{code}]: Unacknowledged demo alert at {alert.get('village')} past deadline."
                )
            else:
                sup_wa = alert.get("supervisor_whatsapp") or os.getenv("DISTRICT_OFFICIAL_NUMBER") or os.getenv("TWILIO_WHATSAPP_TO")
                msg = f"ESCALATION [{code}]: Unacknowledged alert at {alert.get('village')} past deadline."

            if is_sim and not is_demo:
                esc_sid = f"SIM_ESC_{code}_{int(now.timestamp())}"
                esc_mode = "simulated"
                esc_status = "Simulated"
            elif not sup_wa:
                esc_sid = f"UNCONF_ESC_{code}_{int(now.timestamp())}"
                esc_mode = "unconfigured"
                esc_status = "Supervisor Not Configured"
            else:
                try:
                    esc_sid = send_twilio_whatsapp(msg, to_number=sup_wa)
                    esc_mode = "twilio_whatsapp"
                    esc_status = "Delivered"
                except Exception as e:
                    esc_sid = f"FAIL_ESC_{code}_{int(now.timestamp())}"
                    esc_mode = "failed"
                    esc_status = f"Failed: {str(e)[:100]}"

            await target_db["alert_escalations"].insert_one({
                "alert_id": alert_id_str,
                "alert_code": code,
                "escalated_to": sup_wa,
                "message_sid": esc_sid,
                "delivery_mode": esc_mode,
                "delivery_status": esc_status,
                "escalated_at": now,
            })
            await target_db["alerts"].update_one(
                {"_id": alert["_id"]},
                {
                    "$set": {"status": "Escalated", "escalated_at": now},
                    "$push": {"timeline": {"event": "Auto-Escalated", "actor": "APScheduler", "timestamp": now.isoformat(), "details": f"{esc_status} ({esc_mode})"}}
                }
            )
    except Exception as e:
        print(f"[Escalation Job Error]: {e}")

scheduler = AsyncIOScheduler()
scheduler.add_job(check_and_escalate_alerts, "interval", seconds=30, id="escalation_job", replace_existing=True)


# ----------------- 7) List Alert Status -----------------
@router.get("/status")
async def list_alert_status(
    limit: int = 50,
    database=Depends(get_database),
    user: dict = Depends(get_current_user),
):
    now = datetime.now(timezone.utc)
    alerts = []
    cursor = database["alerts"].find().sort("sent_at", -1).limit(limit)
    async for doc in cursor:
        doc["id"] = str(doc.pop("_id"))
        dl = doc.get("deadline_at")
        if isinstance(dl, datetime):
            dl_utc = dl.replace(tzinfo=timezone.utc) if dl.tzinfo is None else dl
            doc["is_overdue_unresolved"] = doc.get("status") in ("Acknowledged", "In Progress") and dl_utc < now
        else:
            doc["is_overdue_unresolved"] = False
        for field in ["sent_at", "deadline_at", "resolved_at", "escalated_at", "acknowledged_at"]:
            if isinstance(doc.get(field), datetime):
                doc[field] = doc[field].isoformat()
        alerts.append(doc)
    return alerts
