from fastapi import APIRouter, HTTPException
from backend.models.invoice import Invoice, InvoiceExtractionRequest
from backend.services.gliner_ner import GlinerNerService

router = APIRouter(prefix="/api", tags=["Extraction"])
ner_service = GlinerNerService()

@router.post("/extract", response_model=Invoice)
def extract_invoice_data(payload: InvoiceExtractionRequest):
    """
    Accepts raw OCR text and uses GLiNER/Gemini to extract structured Indian GST invoice entities.
    Automatically runs smart math integrity audit before returning.
    """
    if not payload.raw_text.strip():
        raise HTTPException(status_code=400, detail="Invoice raw text is empty.")
        
    try:
        invoice_data = ner_service.extract_entities(payload.raw_text, payload.filename)
        return invoice_data
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Extraction failed: {str(e)}")
v = 1
