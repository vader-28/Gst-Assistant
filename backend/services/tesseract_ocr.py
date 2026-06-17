import logging
from typing import Tuple

logger = logging.getLogger(__name__)

# Try to import pytesseract
TESSERACT_AVAILABLE = False
try:
    import pytesseract
    from PIL import Image
    import io
    TESSERACT_AVAILABLE = True
except Exception as e:
    logger.warning(f"pytesseract or PIL is not available: {e}. Will use mock OCR fallback.")

class TesseractOCRService:
    def run_ocr(self, file_bytes: bytes, filename: str) -> Tuple[str, float, str]:
        """
        Runs Tesseract OCR on the provided image bytes.
        """
        if TESSERACT_AVAILABLE:
            try:
                # Open image
                image = Image.open(io.BytesIO(file_bytes))
                # Run OCR
                raw_text = pytesseract.image_to_string(image)
                # Tesseract doesn't give a simple aggregate confidence easily,
                # we default to 0.8 if it succeeds.
                return raw_text, 0.8, "tesseract"
            except Exception as e:
                logger.error(f"Tesseract OCR failed: {e}")

        # Fallback to simulated OCR text if offline or packages missing
        logger.info(f"Using mock OCR text fallback for {filename}")
        return self._generate_mock_ocr_text(filename), 0.95, "mock_fallback"

    def _generate_mock_ocr_text(self, filename: str) -> str:
        """
        Simulates raw extracted text based on the filename to facilitate offline testing.
        """
        fn_lower = filename.lower()
        if "matched" in fn_lower:
            return """TAX INVOICE
ABC Traders
GSTIN: 27AABCU9603R1ZM
Address: 402, Corporate Plaza, Andheri East, Mumbai, MH - 400069
Invoice Number: INV-2025-441
Invoice Date: 10/08/2025
Bill To: Nihar Solutions Pvt Ltd
GSTIN: 27AABCU9603R1ZM
S.No. Description HSN/SAC Qty Rate Taxable
1. IT Development Services 998314 1 100000 100000.00
Subtotal: Rs. 100000.00
IGST (18%): Rs. 18000.00
Total Invoice Value: Rs. 118000.00
"""
        elif "mismatch" in fn_lower:
            return """TAX INVOICE
ABC Traders
GSTIN: 27AABCU9603R1ZM
Invoice Number: INV-2025-442
Invoice Date: 11/08/2025
Bill To: Nihar Solutions Pvt Ltd
GSTIN: 27AABCU9603R1ZM
S.No. Description HSN/SAC Qty Rate Taxable
1. Office Supplies 3926 1 6000 6000.00
Subtotal: Rs. 6000.00
IGST (18%): Rs. 1080.00
Total Invoice Value: Rs. 7080.00
"""
        elif "supplier_not_filed" in fn_lower:
            return """TAX INVOICE
Apex IT Services
GSTIN: 27HHHHH9999I1Z9
Invoice Number: AIS-2025-78
Invoice Date: 15/08/2025
Bill To: Nihar Solutions Pvt Ltd
GSTIN: 27AABCU9603R1ZM
1. Cloud Server Hosting Services 998315 1 60000 60000.00
Subtotal: Rs. 60000.00
IGST (18%): Rs. 10800.00
Total Invoice Value: Rs. 70800.00
"""
        elif "blocked" in fn_lower:
            return """TAX INVOICE
Pawan Automotive Ltd
GSTIN: 27EEEEE6666F1Z6
Invoice Number: PA/AU/401
Invoice Date: 22/08/2025
Bill To: Nihar Solutions Pvt Ltd
GSTIN: 27AABCU9603R1ZM
1. Mahindra Thar SUV 8703 1 500000 500000.00
Subtotal: Rs. 500000.00
CGST (14%): Rs. 70000.00
SGST (14%): Rs. 70000.00
Total Invoice Value: Rs. 640000.00
"""
        elif "hindi" in fn_lower:
            return """कर बीजक / TAX INVOICE
पवन ऑटोमोटिव लिमिटेड (Pawan Automotive Ltd)
GSTIN: 27EEEEE6666F1Z6
Invoice Number: PA/AU/402
Invoice Date: 23/08/2025
Bill To: Nihar Solutions Pvt Ltd
GSTIN: 27AABCU9603R1ZM
1. वाहन मरम्मत सेवा (Vehicle Repair) 998714 1 10000 10000.00
कुल करयोग्य मूल्य / Taxable: ₹ 10000.00
CGST (9%): ₹ 900.00
SGST (9%): ₹ 900.00
कुल मूल्य / Total Value: ₹ 11800.00
"""
        else:
            # Generic mock fallback
            return f"""TAX INVOICE
Generic Supplier Ltd
GSTIN: 27GGGGG8888H1Z8
Invoice Number: INV-9901
Invoice Date: 05/08/2025
Bill To: Nihar Solutions Pvt Ltd
GSTIN: 27AABCU9603R1ZM
1. General Supplies 990000 1 20000 20000.00
Subtotal: Rs. 20000.00
CGST (9%): Rs. 1800.00
SGST (9%): Rs. 1800.00
Total: Rs. 23600.00
"""
