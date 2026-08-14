import os
import tempfile
import uuid
import asyncio
from fastapi import APIRouter, UploadFile, File, HTTPException
from typing import List
from backend.services.paddle_ocr import PaddleOCRService
from backend.models.invoice import InvoiceExtractionRequest

router = APIRouter(prefix="/api", tags=["OCR"])
ocr_service = PaddleOCRService()

# Ensure uploads directory exists (uses /tmp on serverless environments like Vercel)
UPLOAD_DIR = os.path.join(tempfile.gettempdir(), "gst_uploads")
os.makedirs(UPLOAD_DIR, exist_ok=True)

async def process_single_file(file: UploadFile) -> dict:
    """
    Processes a single file upload through the OCR pipeline.
    """
    try:
        content = await file.read()
        file_size = len(content)
        
        # Check file size limit (10 MB)
        if file_size > 10 * 1024 * 1024:
            return {
                "filename": file.filename,
                "error": "File size exceeds 10MB limit.",
                "code": "FILE_TOO_LARGE"
            }
            
        file_id = str(uuid.uuid4())
        
        # Save to local uploads folder (Supabase Storage fallback)
        # In production, we would upload to Supabase:
        # supabase.storage.from_("invoices").upload(f"{file_id}/{file.filename}", content)
        file_path = os.path.join(UPLOAD_DIR, f"{file_id}_{file.filename}")
        with open(file_path, "wb") as f:
            f.write(content)
            
        # Run OCR
        raw_text, confidence, engine = ocr_service.run_ocr(content, file.filename)
        
        return {
            "file_id": file_id,
            "filename": file.filename,
            "file_size": file_size,
            "ocr_engine": engine,
            "confidence": round(confidence, 2),
            "raw_text": raw_text,
            "status": "success"
        }
    except Exception as e:
        return {
            "filename": file.filename,
            "error": f"OCR pipeline error: {str(e)}",
            "code": "OCR_FAILED"
        }

@router.post("/ocr")
async def batch_ocr(files: List[UploadFile] = File(...)):
    """
    Accepts multipart form data with one or multiple files (up to 50).
    Runs OCR on each asynchronously.
    """
    if len(files) > 50:
        raise HTTPException(status_code=400, detail="Cannot upload more than 50 files in a single batch.")
        
    tasks = [process_single_file(f) for f in files]
    results = await asyncio.gather(*tasks)
    return results
v = 1
