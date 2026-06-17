from fastapi import APIRouter, HTTPException
from typing import List, Dict, Any
import logging
from backend.models.reconciliation import (
    ReconciliationRequest, ReconciliationResponse, ReconciliationResult, GSTR2BRecord
)
from backend.services.sandbox_gsp import SandboxGspService

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api", tags=["Reconciliation"])
gsp_service = SandboxGspService()

@router.post("/reconcile", response_model=ReconciliationResponse)
def reconcile_invoices(payload: ReconciliationRequest):
    """
    Reconciles the uploaded purchase register against GSTR-2B filed data for a period.
    """
    purchase_register = payload.purchase_register
    ret_period = payload.ret_period
    
    # We need a filing GSTIN to query Sandbox API.
    # We extract from the first invoice's buyer_gstin or fallback to default filing GSTIN.
    filing_gstin = "27AABCU9603R1ZM"
    for inv in purchase_register:
        if inv.buyer_gstin:
            filing_gstin = inv.buyer_gstin
            break
            
    # Fetch GSTR-2B
    gstr2b_records = gsp_service.fetch_gstr2b(filing_gstin, ret_period)
    
    results: List[ReconciliationResult] = []
    matched_gstr2b_keys = set()
    
    matched_count = 0
    mismatched_count = 0
    missing_count = 0
    
    # helper to check key uniqueness
    def make_gstr2b_key(gstin: str, inv_num: str) -> str:
        # clean symbols and spaces
        g = str(gstin or "").strip().upper()
        i = str(inv_num or "").strip().upper()
        return f"{g}_{i}"

    gstr2b_map = {}
    for r in gstr2b_records:
        key = make_gstr2b_key(r.supplier_gstin, r.invoice_number)
        gstr2b_map[key] = r

    # Match each purchase register invoice
    for inv in purchase_register:
        key = make_gstr2b_key(inv.supplier_gstin, inv.invoice_number)
        
        if key in gstr2b_map:
            r = gstr2b_map[key]
            matched_gstr2b_keys.add(key)
            
            # Check amount mismatch
            # tolerance of ₹1 as per specification
            if abs(r.taxable_amount - inv.total_amount / 1.18) > 1.0 and abs(r.taxable_amount - inv.line_items[0].taxable_amount if inv.line_items else 0.0) > 1.0:
                diff = r.taxable_amount - (inv.line_items[0].taxable_amount if inv.line_items else inv.total_amount)
                # Ensure we represent correct tax breakdown mismatch
                status = "AMOUNT_MISMATCH"
                reason = f"Amount differs by ₹{abs(diff):.2f} — supplier filed ₹{r.taxable_amount:,.2f}, you recorded ₹{(inv.line_items[0].taxable_amount if inv.line_items else inv.total_amount):,.2f}"
                mismatched_count += 1
                eligible = True # Mark as eligible (Section 17(5) handles amounts, but rule engine will check eligibility)
            else:
                status = "MATCHED"
                reason = "Amounts and GSTIN match perfectly"
                matched_count += 1
                eligible = True
                
            results.append(ReconciliationResult(
                invoice_id=inv.id,
                supplier_name=inv.supplier_name or r.supplier_name,
                supplier_gstin=inv.supplier_gstin,
                invoice_number=inv.invoice_number,
                invoice_date=inv.invoice_date,
                taxable_amount=inv.line_items[0].taxable_amount if inv.line_items else inv.total_amount,
                cgst=inv.line_items[0].cgst if inv.line_items else 0.0,
                sgst=inv.line_items[0].sgst if inv.line_items else 0.0,
                igst=inv.line_items[0].igst if inv.line_items else 0.0,
                total_amount=inv.total_amount,
                status=status,
                reason=reason,
                eligible_for_itc=eligible,
                gstr2b_record=r
            ))
        else:
            # Not found in GSTR-2B
            status = "NOT_FOUND"
            reason = f"Supplier GSTIN {inv.supplier_gstin} has not filed GSTR-1 for {ret_period}"
            missing_count += 1
            results.append(ReconciliationResult(
                invoice_id=inv.id,
                supplier_name=inv.supplier_name or "Unknown Supplier",
                supplier_gstin=inv.supplier_gstin,
                invoice_number=inv.invoice_number,
                invoice_date=inv.invoice_date,
                taxable_amount=inv.line_items[0].taxable_amount if inv.line_items else inv.total_amount,
                cgst=inv.line_items[0].cgst if inv.line_items else 0.0,
                sgst=inv.line_items[0].sgst if inv.line_items else 0.0,
                igst=inv.line_items[0].igst if inv.line_items else 0.0,
                total_amount=inv.total_amount,
                status=status,
                reason=reason,
                eligible_for_itc=False,
                gstr2b_record=None
            ))

    # Identify missed invoices (in GSTR-2B but not in purchase register)
    missed_in_register = 0
    for r in gstr2b_records:
        key = make_gstr2b_key(r.supplier_gstin, r.invoice_number)
        if key not in matched_gstr2b_keys:
            missed_in_register += 1
            results.append(ReconciliationResult(
                invoice_id=None,
                supplier_name=r.supplier_name,
                supplier_gstin=r.supplier_gstin,
                invoice_number=r.invoice_number,
                invoice_date=r.invoice_date,
                taxable_amount=r.taxable_amount,
                cgst=r.cgst,
                sgst=r.sgst,
                igst=r.igst,
                total_amount=r.total_amount,
                status="MISSED_INVOICE",
                reason="In GSTR-2B but not in your purchase register (missed invoice)",
                eligible_for_itc=True,
                gstr2b_record=r
            ))

    # Compute ITC sums
    total_itc_at_risk = sum(
        (r.cgst + r.sgst + r.igst) for r in results if r.status in ["NOT_FOUND", "AMOUNT_MISMATCH"]
    )
    total_eligible_itc = sum(
        (r.cgst + r.sgst + r.igst) for r in results if r.status in ["MATCHED", "MISSED_INVOICE"]
    )

    return ReconciliationResponse(
        results=results,
        matched_count=matched_count,
        mismatched_count=mismatched_count,
        missing_count=missing_count,
        missed_in_register=missed_in_register,
        total_itc_at_risk=round(total_itc_at_risk, 2),
        total_eligible_itc=round(total_eligible_itc, 2)
    )
v = 1
