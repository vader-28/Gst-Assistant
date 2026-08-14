from unittest.mock import MagicMock, patch
from backend.services.paddle_ocr import PaddleOCRService

def test_pdf_text_extraction():
    """
    Tests that if a PDF contains sufficient searchable text,
    it is extracted directly without running image OCR.
    """
    # Arrange
    service = PaddleOCRService()
    
    mock_page = MagicMock()
    # High-quality text (>150 characters)
    mock_page.extract_text.return_value = (
        "TAX INVOICE\n"
        "ABC Traders\n"
        "GSTIN: 27AABCU9603R1ZM\n"
        "Address: 402, Corporate Plaza, Andheri East, Mumbai, MH - 400069\n"
        "Invoice Number: INV-2025-441\n"
        "Invoice Date: 10/08/2025\n"
        "Bill To: Nihar Solutions Pvt Ltd\n"
        "GSTIN: 27AABCU9603R1ZM\n"
        "S.No. Description HSN/SAC Qty Rate Taxable\n"
        "1. IT Development Services 998314 1 100000 100000.00\n"
        "Subtotal: Rs. 100000.00\n"
        "IGST (18%): Rs. 18000.00\n"
        "Total Invoice Value: Rs. 118000.00\n"
    )
    
    mock_reader = MagicMock()
    mock_reader.pages = [mock_page]
    
    with patch("backend.services.paddle_ocr.PdfReader", return_value=mock_reader):
        text, confidence, engine = service.run_ocr(b"%PDF-1.4 mock searchable data", "invoice.pdf")
        
        # Assert
        assert "ABC Traders" in text
        assert "INV-2025-441" in text
        assert confidence == 1.0
        assert engine == "pypdf_text_extraction"


def test_pdf_scanned_image_fallback():
    """
    Tests that if a PDF has little/no text, it extracts embedded images
    and executes image OCR on each page.
    """
    # Arrange
    service = PaddleOCRService()
    
    mock_page = MagicMock()
    mock_page.extract_text.return_value = ""  # No searchable text
    
    # Mock one embedded image
    mock_image = MagicMock()
    mock_image.data = b"fake scanned page image bytes"
    mock_page.images = [mock_image]
    
    mock_reader = MagicMock()
    mock_reader.pages = [mock_page]
    
    with patch("backend.services.paddle_ocr.PdfReader", return_value=mock_reader):
        # Patch Tesseract OCR fallback since PaddleOCR might not be installed on test env
        with patch("backend.services.tesseract_ocr.TesseractOCRService.run_ocr") as mock_tesseract_run:
            mock_tesseract_run.return_value = ("EXTRACTED OCR TEXT FROM SCANNED IMAGE", 0.88, "tesseract")
            
            text, confidence, engine = service.run_ocr(b"%PDF-1.4 mock scanned data", "invoice_matched.pdf")
            
            # Assert
            assert text == "EXTRACTED OCR TEXT FROM SCANNED IMAGE"
            assert confidence == 0.88
            assert "pypdf_scanned_pdf" in engine
            assert "tesseract" in engine
