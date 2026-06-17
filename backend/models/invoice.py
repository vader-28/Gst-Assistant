from pydantic import BaseModel, Field
from typing import List, Optional

class InvoiceLineItem(BaseModel):
    description: Optional[str] = ""
    hsn_sac: Optional[str] = ""
    taxable_amount: float = 0.0
    cgst: float = 0.0
    sgst: float = 0.0
    igst: float = 0.0
    total_amount: Optional[float] = 0.0

class Invoice(BaseModel):
    id: Optional[str] = None
    filename: Optional[str] = ""
    supplier_name: Optional[str] = ""
    supplier_gstin: Optional[str] = ""
    buyer_gstin: Optional[str] = ""
    invoice_number: Optional[str] = ""
    invoice_date: Optional[str] = ""  # Format DD/MM/YYYY
    line_items: List[InvoiceLineItem] = []
    total_amount: float = 0.0
    raw_text: Optional[str] = ""
    confidence: float = 1.0
    ocr_engine: Optional[str] = "mock"
    math_warnings: List[str] = []

class InvoiceExtractionRequest(BaseModel):
    raw_text: str
    filename: Optional[str] = ""
