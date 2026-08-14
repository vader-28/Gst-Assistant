import os
import io
import logging
from typing import Tuple
from pypdf import PdfReader

logger = logging.getLogger(__name__)

# Try to import paddleocr
PADDLEOCR_AVAILABLE = False
try:
    from paddleocr import PaddleOCR
    # Initialize PaddleOCR on import or first call
    # We do a lazy init inside the run function to prevent startup delays
    PADDLEOCR_AVAILABLE = True
except Exception as e:
    logger.warning(f"PaddleOCR is not available locally: {e}. Will use fallbacks.")

class PaddleOCRService:
    def __init__(self):
        self.ocr = None

    def run_ocr(self, file_bytes: bytes, filename: str) -> Tuple[str, float, str]:
        """
        Runs PaddleOCR on the provided file bytes.
        Returns:
            raw_text: str
            confidence: float
            engine: str
        """
        # If it's a mock text file, read the content directly (extremely useful for tests)
        if filename.endswith(".txt"):
            try:
                text = file_bytes.decode("utf-8")
                return text, 1.0, "mock_text_file"
            except Exception as e:
                logger.error(f"Failed to read mock text file: {e}")

        # If it's a PDF (either digital text PDF or scanned/image PDF)
        if filename.lower().endswith(".pdf"):
            try:
                reader = PdfReader(io.BytesIO(file_bytes))
                
                # 1. Try to extract searchable text first
                text_parts = []
                for page in reader.pages:
                    text_parts.append(page.extract_text() or "")
                
                extracted_text = "\n".join(text_parts).strip()
                
                # If we got substantial text, use it directly (much faster and more accurate)
                if len(extracted_text) > 150:
                    logger.info(f"Extracted searchable text from PDF: {filename}")
                    return extracted_text, 1.0, "pypdf_text_extraction"
                
                # 2. Scanned/image PDF fallback: extract images from pages and OCR them
                logger.info(f"PDF {filename} contains insufficient text. Attempting image OCR fallback.")
                ocr_texts = []
                confidences = []
                engines = []
                
                for page_num, page in enumerate(reader.pages):
                    page_images = page.images
                    for img_num, img_obj in enumerate(page_images):
                        img_name = f"{filename}_page_{page_num}_img_{img_num}.png"
                        # Run OCR on the image bytes
                        txt, conf, eng = self.run_ocr(img_obj.data, img_name)
                        if txt.strip():
                            ocr_texts.append(txt)
                            confidences.append(conf)
                            engines.append(eng)
                
                if ocr_texts:
                    combined_text = "\n".join(ocr_texts)
                    avg_conf = sum(confidences) / len(confidences) if confidences else 0.8
                    engine_str = f"pypdf_scanned_pdf (" + ", ".join(set(engines)) + ")"
                    return combined_text, avg_conf, engine_str
                
                return extracted_text or "Empty PDF (no text or images found)", 0.5, "pypdf_empty"
            except Exception as e:
                logger.error(f"Failed to process PDF {filename}: {e}")

        # If PaddleOCR is available, try to run it
        if PADDLEOCR_AVAILABLE:
            try:
                if self.ocr is None:
                    # Initialize PaddleOCR PP-OCRv5 (lang='hi' for Hindi/English mixed)
                    self.ocr = PaddleOCR(use_angle_cls=True, lang="ch", use_gpu=False) # standard config
                
                # Write file temporarily to run OCR (PaddleOCR takes file path)
                import tempfile
                temp_filename = os.path.join(tempfile.gettempdir(), f"temp_ocr_{filename}")
                with open(temp_filename, "wb") as f:
                    f.write(file_bytes)
                
                result = self.ocr.ocr(temp_filename, cls=True)
                os.remove(temp_filename)
                
                # Parse PaddleOCR result
                texts = []
                confidences = []
                for line in result:
                    if line:
                        for word_info in line:
                            text_val = word_info[1][0]
                            conf_val = word_info[1][1]
                            texts.append(text_val)
                            confidences.append(conf_val)
                
                raw_text = "\n".join(texts)
                avg_confidence = sum(confidences) / len(confidences) if confidences else 0.0
                return raw_text, avg_confidence, "paddleocr"
            except Exception as e:
                logger.error(f"PaddleOCR execution failed, falling back to Tesseract: {e}")
        
        # Fall back to Tesseract OCR (or mock if Tesseract fails)
        from backend.services.tesseract_ocr import TesseractOCRService
        tesseract_service = TesseractOCRService()
        return tesseract_service.run_ocr(file_bytes, filename)
