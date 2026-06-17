import logging
from datetime import datetime, timedelta
from typing import Tuple

logger = logging.getLogger(__name__)

BLOCKED_HSN_CATEGORIES = {
    "motor_vehicles": ["8703", "8704", "8705"],     # Cars, trucks
    "food_beverages": ["2201", "2202", "2203"],     # F&B for personal use
    "health_club": ["9996"],                         # Membership fees
    "works_contract": ["9954"],                      # Construction services (non-plant/machinery)
}

class ItcRulesService:
    def check_itc_eligibility(
        self, 
        hsn_sac: str, 
        invoice_date_str: str, 
        gstr2b_matched: bool, 
        filing_period_str: str,
        match_status: str
    ) -> Tuple[bool, str]:
        """
        Determines ITC eligibility based on Section 16 & 17(5) rules.
        Returns:
            eligible: bool
            reason: str
        """
        hsn = str(hsn_sac or "").strip()
        
        # 1. Section 17(5) Blocked Credits
        # Check motor vehicles
        if any(hsn.startswith(cat) for cat in BLOCKED_HSN_CATEGORIES["motor_vehicles"]):
            return False, "Motor vehicle — blocked under Section 17(5)(a)"
            
        # Check food and beverages
        if any(hsn.startswith(cat) for cat in BLOCKED_HSN_CATEGORIES["food_beverages"]):
            return False, "Food and Beverages — blocked under Section 17(5)(b)(i)"
            
        # Check health club memberships
        if any(hsn.startswith(cat) for cat in BLOCKED_HSN_CATEGORIES["health_club"]):
            return False, "Gym/Health club membership — blocked under Section 17(5)(b)(ii)"

        # Check works contract/construction
        if any(hsn.startswith(cat) for cat in BLOCKED_HSN_CATEGORIES["works_contract"]):
            return False, "Works contract services (Construction) — blocked under Section 17(5)(c)"

        # 2. Section 16(2)(c) condition - Tax must be paid by supplier (reflected in GSTR-2B)
        if not gstr2b_matched or match_status == "NOT_FOUND":
            return False, "Not found in GSTR-2B — ITC blocked per Section 16(2)(c)"
            
        if match_status == "AMOUNT_MISMATCH":
            # For amount mismatch, we flag that only the lesser of register vs GSTR-2B can be claimed,
            # but we still mark it as eligible for the GSTR-2B filed amount.
            # To be safe, we allow eligibility but indicate caution in the UI.
            return True, "Eligible (subject to amount resolution)"

        # 3. Section 16(4) condition - Time limit to claim ITC
        try:
            inv_date = datetime.strptime(invoice_date_str, "%d/%m/%Y")
            
            # filing_period is MM/YYYY (e.g. 08/2025)
            parts = filing_period_str.split("/")
            month = int(parts[0])
            year = int(parts[1])
            
            # Find end of filing period month
            if month == 12:
                next_month = datetime(year + 1, 1, 1)
            else:
                next_month = datetime(year, month + 1, 1)
            filing_period_end = next_month - timedelta(days=1)
            
            # Cannot claim an invoice dated after the end of this filing period
            if inv_date > filing_period_end:
                return False, "Invoice outside eligibility window (Future invoice cannot be claimed)"
            
            # Determine Indian Financial Year end for the invoice (April 1 to March 31)
            if inv_date.month >= 4:
                fy_end_year = inv_date.year + 1
            else:
                fy_end_year = inv_date.year
            
            # Deadline is 30th November following the end of that Financial Year
            deadline = datetime(fy_end_year, 11, 30)
            
            if filing_period_end > deadline:
                return False, "Invoice outside eligibility window (Section 16(4) deadline passed)"
        except Exception as e:
            logger.warning(f"Error parsing date {invoice_date_str} for Section 16(4): {e}")

        return True, "Eligible"
