from pydantic import BaseModel
from typing import List, Optional
from backend.models.invoice import Invoice

class GSTR2BRecord(BaseModel):
    supplier_gstin: str
    supplier_name: str
    invoice_number: str
    invoice_date: str  # DD/MM/YYYY
    taxable_amount: float
    cgst: float
    sgst: float
    igst: float
    total_amount: float
    filing_status: str = "Y"  # "Y" or "N"
    filing_date: Optional[str] = ""

class ReconciliationResult(BaseModel):
    invoice_id: Optional[str] = None
    supplier_name: str
    supplier_gstin: str
    invoice_number: str
    invoice_date: str
    taxable_amount: float
    cgst: float
    sgst: float
    igst: float
    total_amount: float
    status: str  # MATCHED, AMOUNT_MISMATCH, NOT_FOUND, MISSED_INVOICE
    reason: str
    eligible_for_itc: bool
    gstr2b_record: Optional[GSTR2BRecord] = None

class ReconciliationRequest(BaseModel):
    purchase_register: List[Invoice]
    ret_period: str  # MM/YYYY

class ReconciliationResponse(BaseModel):
    results: List[ReconciliationResult]
    matched_count: int
    mismatched_count: int
    missing_count: int
    missed_in_register: int
    total_itc_at_risk: float
    total_eligible_itc: float
