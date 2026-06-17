import os
import json
import logging
import httpx
from typing import List
from backend.models.reconciliation import GSTR2BRecord

logger = logging.getLogger(__name__)

class SandboxGspService:
    def __init__(self):
        self.api_key = os.getenv("SANDBOX_API_KEY")
        # Sandbox.co.in base url (e.g. https://api.sandbox.co.in)
        self.base_url = os.getenv("SANDBOX_BASE_URL", "https://api.sandbox.co.in")
        self.use_mock = os.getenv("USE_MOCK_GSTR2B", "true").lower() == "true"

    def fetch_gstr2b(self, user_gstin: str, ret_period: str) -> List[GSTR2BRecord]:
        """
        Fetches GSTR-2B entries for a given GSTIN and return period (MM/YYYY format).
        Queries Sandbox.co.in:
            GET {base_url}/gsp/v1/gstr2b?gstin={user_gstin}&ret_period={ret_period_formatted}
        """
        # Convert MM/YYYY to MMYYYY for Sandbox GSP format
        period_formatted = ret_period.replace("/", "")
        
        if not self.use_mock and self.api_key:
            try:
                headers = {
                    "Authorization": self.api_key,
                    "x-api-key": self.api_key,  # Some sandbox endpoints use this header
                    "accept": "application/json"
                }
                url = f"{self.base_url}/gsp/v1/gstr2b?gstin={user_gstin}&ret_period={period_formatted}"
                
                logger.info(f"Calling Sandbox.co.in GSP API: GET {url}")
                response = httpx.get(url, headers=headers, timeout=10.0)
                
                if response.status_code == 200:
                    data = response.json()
                    # Map API response list to standard models
                    records = []
                    # Assuming Sandbox format matches standard GSTR-2B data structures
                    for item in data.get("b2b", []):
                        for inv in item.get("inv", []):
                            records.append(GSTR2BRecord(
                                supplier_gstin=item.get("ctin"),
                                supplier_name=item.get("trade_name", "Supplier"),
                                invoice_number=inv.get("inum"),
                                invoice_date=inv.get("idt"),
                                taxable_amount=float(inv.get("val") or 0.0),
                                cgst=float(inv.get("camt") or 0.0),
                                sgst=float(inv.get("samt") or 0.0),
                                igst=float(inv.get("iamt") or 0.0),
                                total_amount=float(inv.get("val") or 0.0) + float(inv.get("camt") or 0.0) + float(inv.get("samt") or 0.0) + float(inv.get("iamt") or 0.0),
                                filing_status="Y" if inv.get("status") == "F" else "N",
                                filing_date=inv.get("dt") or ""
                            ))
                    return records
                else:
                    logger.error(f"Sandbox.co.in API returned error {response.status_code}: {response.text}")
            except Exception as e:
                logger.error(f"Failed to fetch GSTR-2B from Sandbox.co.in: {e}")

        # Fallback to local mock file
        logger.info("Using mock GSTR-2B data file.")
        return self._load_mock_gstr2b()

    def _load_mock_gstr2b(self) -> List[GSTR2BRecord]:
        mock_path = os.path.join(os.path.dirname(__file__), "..", "mock", "gstr2b_sample.json")
        try:
            with open(mock_path, "r") as f:
                data = json.load(f)
                records = []
                for item in data:
                    records.append(GSTR2BRecord(**item))
                return records
        except Exception as e:
            logger.error(f"Failed to read mock GSTR-2B file at {mock_path}: {e}")
            return []
v = 1
