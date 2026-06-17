from fastapi import APIRouter
from typing import List, Dict, Any
from pydantic import BaseModel
from backend.models.reconciliation import ReconciliationResult
from backend.services.itc_rules import ItcRulesService

router = APIRouter(prefix="/api", tags=["ITC"])
itc_service = ItcRulesService()

class ItcComputationRequest(BaseModel):
    reconciliation_results: List[ReconciliationResult]
    filing_period: str  # MM/YYYY

class ItcItemDetail(BaseModel):
    invoice_number: str
    supplier_name: str
    supplier_gstin: str
    invoice_date: str
    hsn_sac: str
    taxable_amount: float
    cgst: float
    sgst: float
    igst: float
    itc_type: str  # "CGST/SGST" or "IGST"
    eligible: bool
    reason: str

class ItcSummary(BaseModel):
    total_gross_itc: float
    total_eligible_itc: float
    total_blocked_itc: float
    total_at_risk_itc: float
    cgst_eligible: float
    sgst_eligible: float
    igst_eligible: float
    blocked_cgst: float
    blocked_sgst: float
    blocked_igst: float

class ItcComputationResponse(BaseModel):
    items: List[ItcItemDetail]
    summary: ItcSummary

@router.post("/itc", response_model=ItcComputationResponse)
def compute_itc(payload: ItcComputationRequest):
    """
    Computes Input Tax Credit eligibility for all reconciled items.
    Applies Section 17(5) blocked credit rules and Section 16(2) filing checks.
    """
    items = []
    
    total_gross_itc = 0.0
    total_eligible_itc = 0.0
    total_blocked_itc = 0.0
    total_at_risk_itc = 0.0
    
    cgst_eligible = 0.0
    sgst_eligible = 0.0
    igst_eligible = 0.0
    
    blocked_cgst = 0.0
    blocked_sgst = 0.0
    blocked_igst = 0.0

    for res in payload.reconciliation_results:
        # Determine HSN - we retrieve it from the invoice or fallback to default
        hsn = "998314"  # Default SAC
        if res.gstr2b_record:
            # Under a real run, HSN isn't direct in GSTR-2B, but we mock it if it's there
            hsn = "998314"
        
        # Look up HSN in the invoice line item mapping (if matched/recorded)
        # For prototype simplicity, we associate HSNs with suppliers
        supplier_lower = res.supplier_name.lower()
        if "automotive" in supplier_lower:
            hsn = "8703" # Motor vehicle
        elif "supplies" in supplier_lower or "stationers" in supplier_lower:
            hsn = "3926" # Office supplies
        elif "catering" in supplier_lower or "hotel" in supplier_lower:
            hsn = "2202" # Food and beverages
        elif "logistics" in supplier_lower:
            hsn = "9965" # Cargo transportation
        elif "steel" in supplier_lower:
            hsn = "7208" # Iron and steel
        elif "cement" in supplier_lower:
            hsn = "2523" # Cement
        
        # Check eligibility
        eligible, reason = itc_service.check_itc_eligibility(
            hsn_sac=hsn,
            invoice_date_str=res.invoice_date,
            gstr2b_matched=(res.status in ["MATCHED", "AMOUNT_MISMATCH", "MISSED_INVOICE"]),
            filing_period_str=payload.filing_period,
            match_status=res.status
        )

        item_tax = res.cgst + res.sgst + res.igst
        total_gross_itc += item_tax

        # Sort out at-risk (missing in GSTR-2B)
        if res.status == "NOT_FOUND":
            total_at_risk_itc += item_tax

        # Update totals
        if eligible:
            total_eligible_itc += item_tax
            cgst_eligible += res.cgst
            sgst_eligible += res.sgst
            igst_eligible += res.igst
        else:
            total_blocked_itc += item_tax
            blocked_cgst += res.cgst
            blocked_sgst += res.sgst
            blocked_igst += res.igst

        itc_type = "IGST" if res.igst > 0 else "CGST/SGST"
        
        items.append(ItcItemDetail(
            invoice_number=res.invoice_number,
            supplier_name=res.supplier_name,
            supplier_gstin=res.supplier_gstin,
            invoice_date=res.invoice_date,
            hsn_sac=hsn,
            taxable_amount=res.taxable_amount,
            cgst=res.cgst,
            sgst=res.sgst,
            igst=res.igst,
            itc_type=itc_type,
            eligible=eligible,
            reason=reason
        ))

    summary = ItcSummary(
        total_gross_itc=round(total_gross_itc, 2),
        total_eligible_itc=round(total_eligible_itc, 2),
        total_blocked_itc=round(total_blocked_itc, 2),
        total_at_risk_itc=round(total_at_risk_itc, 2),
        cgst_eligible=round(cgst_eligible, 2),
        sgst_eligible=round(sgst_eligible, 2),
        igst_eligible=round(igst_eligible, 2),
        blocked_cgst=round(blocked_cgst, 2),
        blocked_sgst=round(blocked_sgst, 2),
        blocked_igst=round(blocked_igst, 2)
    )

    return ItcComputationResponse(items=items, summary=summary)
v = 1
