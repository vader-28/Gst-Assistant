from fastapi import APIRouter
from pydantic import BaseModel
from typing import Dict
from backend.services.gstr3b_builder import Gstr3bBuilderService

router = APIRouter(prefix="/api", tags=["GSTR-3B"])
builder_service = Gstr3bBuilderService()

class Gstr3bGenerationRequest(BaseModel):
    gstin: str
    ret_period: str  # MM/YYYY
    eligible_itc: Dict[str, float]  # cgst, sgst, igst
    blocked_itc: Dict[str, float]   # cgst, sgst, igst

class Gstr3bGenerationResponse(BaseModel):
    json_draft: dict
    excel_draft_base64: str

@router.post("/gstr3b", response_model=Gstr3bGenerationResponse)
def generate_gstr3b(payload: Gstr3bGenerationRequest):
    """
    Compiles GSTR-3B returns. Returns a GSTN-compatible JSON structure and
    a styled base64-encoded Excel file.
    """
    json_draft = builder_service.build_json(
        gstin=payload.gstin,
        ret_period=payload.ret_period,
        eligible_itc=payload.eligible_itc,
        blocked_itc=payload.blocked_itc
    )
    
    excel_base64 = builder_service.build_excel(
        gstin=payload.gstin,
        ret_period=payload.ret_period,
        eligible_itc=payload.eligible_itc,
        blocked_itc=payload.blocked_itc
    )
    
    return Gstr3bGenerationResponse(
        json_draft=json_draft,
        excel_draft_base64=excel_base64
    )
v = 1
