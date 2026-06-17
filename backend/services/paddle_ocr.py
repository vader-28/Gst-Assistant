import os
import logging
from typing import Tuple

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

        # If PaddleOCR is available, try to run it
        if PADDLEOCR_AVAILABLE:
            try:
                if self.ocr is None:
                    # Initialize PaddleOCR PP-OCRv5 (lang='hi' for Hindi/English mixed)
                    self.ocr = PaddleOCR(use_angle_cls=True, lang="ch", use_gpu=False) # standard config
                
                # Write file temporarily to run OCR (PaddleOCR takes file path)
                temp_filename = f"temp_ocr_{filename}"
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
