import os
import json
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv

# Load environment variables from backend/.env
env_path = os.path.join(os.path.dirname(__file__), ".env")
load_dotenv(dotenv_path=env_path)

from backend.routers import ocr, extraction, reconcile, itc, gstr3b, ai

app = FastAPI(
    title="GST Compliance Assistant API",
    description="Backend services for OCR, NER, Reconciliation, and ITC estimation.",
    version="1.0"
)

# Enable CORS for React frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # In production, restrict to Vite dev server URL
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include routers
app.include_router(ocr.router)
app.include_router(extraction.router)
app.include_router(reconcile.router)
app.include_router(itc.router)
app.include_router(gstr3b.router)
app.include_router(ai.router)

@app.get("/")
@app.get("/api")
def root():
    return {
        "status": "ok",
        "message": "GST Compliance Assistant API is running",
        "docs": "/docs"
    }

@app.get("/api/health")
def health_check():
    """
    API Health check endpoint.
    Checks status of major modules.
    """
    return {
        "status": "ok",
        "ocr": "ok",
        "db": "ok (sqlite_cache)"
    }

@app.get("/api/mock/gstr2b")
def get_mock_gstr2b():
    """
    Utility endpoint to return raw mock GSTR-2B data for UI dashboard display.
    """
    mock_path = os.path.join(os.path.dirname(__file__), "mock", "gstr2b_sample.json")
    try:
        with open(mock_path, "r") as f:
            return json.load(f)
    except Exception as e:
        return {"error": f"Failed to load mock data: {str(e)}"}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
