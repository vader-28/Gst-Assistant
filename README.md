# GST Compliance Assistant

A **no-login, browser-based Input Tax Credit (ITC) reconciliation tool** designed for Indian MSMEs. Automatically extracts invoice entities, reconciles them with monthly GSTR-2B data fetched from Sandbox.co.in, performs Section 17(5) and Section 16 compliance audits, and compiles GSTR-3B return drafts.

---

## 1. System Architecture

```
                 +----------------------------------------------------+
                 |                 React SPA Frontend                 |
                 |      (Dashboard, Upload, Review, Reconcile, etc)    |
                 +----------------------------------------------------+
                                           |
                                 Fetch HTTP / API
                                           v
                 +----------------------------------------------------+
                 |                  FastAPI Backend                   |
                 |      (OCR & Extraction, Reconciler, Rules Engine)  |
                 +----------------------------------------------------+
                    /           |           |                  \
                   /            |           |                   \
                  v             v           v                    v
           +-----------+   +---------+  +-------------+   +---------------+
           | PaddleOCR |   | GLiNER  |  | Gemini 2.0  |   |  Sandbox GSP  |
           |    OCR    |   |   NER   |  |   Fallback  |   |  GSTR-2B API  |
           +-----------+   +---------+  +-------------+   +---------------+
```

---

## 2. Quick Start: Docker Compose

Start both the React frontend and FastAPI backend containers with a single command:

```bash
docker-compose up --build
```

- **Frontend Interface:** http://localhost:5173
- **FastAPI Documentation:** http://localhost:8000/docs
- **Mock Mode:** Active by default (no credentials required).

---

## 3. Manual Local Setup

### Backend Setup (FastAPI)

1. Navigate to the backend folder:
   ```bash
   cd backend
   ```
2. Create and activate a virtual environment:
   ```bash
   python3 -m venv venv
   source venv/bin/activate
   ```
3. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
4. Start the server:
   ```bash
   uvicorn main:app --reload --port 8000
   ```

> [!NOTE]
> **PaddleOCR Weight Initialization:** 
> Upon processing the first PDF/image, PaddleOCR PP-OCRv5 will automatically download its lightweight detection/recognition model weights (~100 MB). Expected terminal log:
> `[PaddleOCR] Download model from https://paddleocr.bj.bcebos.com/...`

### Frontend Setup (Vite + React)

1. Navigate to the frontend folder:
   ```bash
   cd frontend
   ```
2. Install Node modules:
   ```bash
   npm install
   ```
3. Start the local server:
   ```bash
   npm run dev
   ```

---

## 4. Run Modes: Mock vs. Live Sandbox GSP

### Mock Mode (Recommended for testing)
Set `USE_MOCK_GSTR2B=true` in `backend/.env` (default behavior). In this mode, the system compares invoices against a local mock database of 20 realistic records containing:
- 8 fully matched invoices.
- 4 amount mismatches.
- 4 unfiled invoices.
- 4 missed entries (listed in GSTR-2B but missing from purchase book).

### Live Sandbox Mode
1. Register for a free account at [Sandbox.co.in](https://sandbox.co.in).
2. Retrieve your sandbox credentials and set `USE_MOCK_GSTR2B=false`.
3. Fill your `backend/.env` file:
   ```env
   SANDBOX_API_KEY=your_sandbox_key
   SANDBOX_BASE_URL=https://api.sandbox.co.in
   GEMINI_API_KEY=your_gemini_key
   USE_MOCK_GSTR2B=false
   ```

---

## 5. Built-in Advanced AI Features

* **Smart Math & Tax Integrity Auditor:** Automatically validates tax computations (`Taxable * Rate = CGST + SGST`) and flags non-standard rates or rounding errors before filing.
* **Intelligent HSN/SAC Classifier:** Uses Gemini 2.0 Flash to analyze items (e.g. *"Office Chairs"*) and suggest HSN codes + GST slabs.
* **AI Supplier Communication Generator:** Automatically drafts WhatsApp messages or emails in **English or Hindi** for suppliers who haven't filed or have amount discrepancies.
* **GST Regulation Co-pilot:** An interactive chatbot panel located at the bottom-right to clarify questions about Section 16/17(5) compliance.

---

## 6. Project Boundaries & Out of Scope

* **Out of Scope for v1 Prototype:**
  * Multi-tenant users / User login registration.
  * Outward sales GSTR-1 return filing.
  * Live GSTN production access (requires official corporate GSP license agreement).
  * WhatsApp webhook invoice uploads.
  * CA multi-company dashboard.
v = 1

## backend/venv/bin/python -m uvicorn backend.main:app --host 0.0.0.0 --port 8000 --reload
