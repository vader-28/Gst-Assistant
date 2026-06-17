import pytest
from backend.services.itc_rules import ItcRulesService
from backend.services.gstr3b_builder import Gstr3bBuilderService

def test_motor_vehicle_blocked():
    service = ItcRulesService()
    eligible, reason = service.check_itc_eligibility(
        hsn_sac="8703",
        invoice_date_str="10/08/2025",
        gstr2b_matched=True,
        filing_period_str="08/2025",
        match_status="MATCHED"
    )
    assert not eligible
    assert "Motor vehicle" in reason

def test_unfiled_blocked():
    service = ItcRulesService()
    eligible, reason = service.check_itc_eligibility(
        hsn_sac="998314",
        invoice_date_str="10/08/2025",
        gstr2b_matched=False,
        filing_period_str="08/2025",
        match_status="NOT_FOUND"
    )
    assert not eligible
    assert "GSTR-2B" in reason

def test_eligible_itc():
    service = ItcRulesService()
    eligible, reason = service.check_itc_eligibility(
        hsn_sac="998314",
        invoice_date_str="10/08/2025",
        gstr2b_matched=True,
        filing_period_str="08/2025",
        match_status="MATCHED"
    )
    assert eligible
    assert reason == "Eligible"

def test_gstr3b_json_builder():
    builder = Gstr3bBuilderService()
    gstin = "27AABCU9603R1ZM"
    ret_period = "082025"
    eligible_itc = {"cgst": 1000.0, "sgst": 1000.0, "igst": 2000.0}
    blocked_itc = {"cgst": 500.0, "sgst": 500.0, "igst": 0.0}
    
    res = builder.build_json(gstin, ret_period, eligible_itc, blocked_itc)
    assert res["gstin"] == gstin
    assert res["ret_period"] == "082025"
    
    # Check "OTH" in itc_avl list
    oth_itc = next(item for item in res["itc_elg"]["itc_avl"] if item["ty"] == "OTH")
    assert oth_itc["iamt"] == 2000.0
    assert oth_itc["camt"] == 1000.0
    assert oth_itc["samt"] == 1000.0

def test_offline_keyword_boundaries():
    from backend.services.ai_helpers import AiHelpersService
    ai_service = AiHelpersService()
    
    # "customer care services" should NOT match "car"
    res1 = ai_service.classify_hsn("customer care services")
    assert res1["hsn_sac"] == "998311"
    
    # "software automation" should NOT match "auto"
    res2 = ai_service.classify_hsn("software automation services")
    assert res2["hsn_sac"] == "998314"
    
    # "buy new car for directors" SHOULD match "car"
    res3 = ai_service.classify_hsn("buy new car for directors")
    assert res3["hsn_sac"] == "8703"

    # "catering to client requirements" should NOT match "catering" as food/beverage
    res4 = ai_service.classify_hsn("catering to client requirements")
    assert res4["hsn_sac"] == "998311"

    # "outdoor lunch catering" SHOULD match "catering"
    res5 = ai_service.classify_hsn("outdoor lunch catering")
    assert res5["hsn_sac"] == "2202"

def test_section16_4_date_rules():
    service = ItcRulesService()
    
    # Invoice dated: 15/08/2024 (FY 2024-25). Deadline to claim is 30/11/2025.
    
    # Claimed in 08/2025 (August 2025) -> Eligible
    eligible, reason = service.check_itc_eligibility(
        hsn_sac="998314",
        invoice_date_str="15/08/2024",
        gstr2b_matched=True,
        filing_period_str="08/2025",
        match_status="MATCHED"
    )
    assert eligible
    assert reason == "Eligible"
    
    # Claimed in 11/2025 (November 2025) -> Eligible
    eligible, reason = service.check_itc_eligibility(
        hsn_sac="998314",
        invoice_date_str="15/08/2024",
        gstr2b_matched=True,
        filing_period_str="11/2025",
        match_status="MATCHED"
    )
    assert eligible
    assert reason == "Eligible"

    # Claimed in 12/2025 (December 2025) -> Blocked (passed November 30, 2025)
    eligible, reason = service.check_itc_eligibility(
        hsn_sac="998314",
        invoice_date_str="15/08/2024",
        gstr2b_matched=True,
        filing_period_str="12/2025",
        match_status="MATCHED"
    )
    assert not eligible
    assert "Section 16(4)" in reason

    # Claimed in 07/2024 (July 2024) -> Blocked (future invoice relative to period)
    eligible, reason = service.check_itc_eligibility(
        hsn_sac="998314",
        invoice_date_str="15/08/2024",
        gstr2b_matched=True,
        filing_period_str="07/2024",
        match_status="MATCHED"
    )
    assert not eligible
    assert "Future invoice" in reason
v = 2

