from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import List, Optional, Dict
from backend.services.ai_helpers import AiHelpersService

router = APIRouter(prefix="/api/ai", tags=["AI Helpers"])
ai_service = AiHelpersService()

class HsnClassificationRequest(BaseModel):
    description: str

class HsnClassificationResponse(BaseModel):
    hsn_sac: str
    category_name: str
    gst_rate: float
    is_blocked_itc: bool
    rule_reference: str

class ReminderGenerationRequest(BaseModel):
    supplier_name: str
    invoice_number: str
    invoice_date: str
    amount: float  # mismatch difference or invoice amount
    status: str    # NOT_FOUND or AMOUNT_MISMATCH
    language: str  # english or hindi

class ReminderGenerationResponse(BaseModel):
    subject: str
    email_body: str
    whatsapp_message: str

class ChatMessage(BaseModel):
    role: str      # user or assistant
    content: str

class ChatRequest(BaseModel):
    messages: List[ChatMessage]
    context: Optional[str] = ""

class ChatResponse(BaseModel):
    response: str

@router.post("/classify-hsn", response_model=HsnClassificationResponse)
def classify_hsn(payload: HsnClassificationRequest):
    if not payload.description.strip():
        raise HTTPException(status_code=400, detail="Description is empty.")
    try:
        res = ai_service.classify_hsn(payload.description)
        return HsnClassificationResponse(**res)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/generate-reminder", response_model=ReminderGenerationResponse)
def generate_reminder(payload: ReminderGenerationRequest):
    try:
        res = ai_service.generate_reminder(
            supplier_name=payload.supplier_name,
            invoice_number=payload.invoice_number,
            invoice_date=payload.invoice_date,
            amount=payload.amount,
            status=payload.status,
            language=payload.language
        )
        return ReminderGenerationResponse(**res)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/chat", response_model=ChatResponse)
def chat_copilot(payload: ChatRequest):
    if not payload.messages:
        raise HTTPException(status_code=400, detail="Messages array is empty.")
    try:
        msgs = [{"role": m.role, "content": m.content} for m in payload.messages]
        res = ai_service.chat_copilot(msgs, payload.context)
        return ChatResponse(response=res)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
v = 1
