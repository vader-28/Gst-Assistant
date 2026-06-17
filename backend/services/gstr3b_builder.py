import json
import base64
import io
import logging
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter

logger = logging.getLogger(__name__)

class Gstr3bBuilderService:
    def build_json(self, gstin: str, ret_period: str, eligible_itc: dict, blocked_itc: dict) -> dict:
        """
        Builds GSTR-3B JSON matching the GSTN offline tool schema.
        ret_period should be MMYYYY (e.g. 082025)
        """
        # Formulate JSON
        gstr3b_data = {
            "gstin": gstin,
            "ret_period": ret_period.replace("/", ""),
            "itc_elg": {
                "itc_avl": [
                    {"ty": "IMPG", "samt": 0, "camt": 0, "iamt": 0, "csamt": 0},
                    {"ty": "IMPS", "samt": 0, "camt": 0, "iamt": 0, "csamt": 0},
                    {"ty": "ISRC", "samt": 0, "camt": 0, "iamt": 0, "csamt": 0},
                    {"ty": "ISD", "samt": 0, "camt": 0, "iamt": 0, "csamt": 0},
                    {
                        "ty": "OTH", 
                        "samt": eligible_itc.get("sgst", 0.0), 
                        "camt": eligible_itc.get("cgst", 0.0), 
                        "iamt": eligible_itc.get("igst", 0.0), 
                        "csamt": 0
                    }
                ],
                "itc_rev": [
                    {"ty": "RUL", "samt": 0, "camt": 0, "iamt": 0, "csamt": 0},
                    {"ty": "OTH", "samt": 0, "camt": 0, "iamt": 0, "csamt": 0}
                ],
                "itc_net": {
                    "samt": eligible_itc.get("sgst", 0.0),
                    "camt": eligible_itc.get("cgst", 0.0),
                    "iamt": eligible_itc.get("igst", 0.0),
                    "csamt": 0
                },
                "itc_inelg": [
                    {"ty": "RUL", "samt": 0, "camt": 0, "iamt": 0, "csamt": 0},
                    {
                        "ty": "OTH", 
                        "samt": blocked_itc.get("sgst", 0.0), 
                        "camt": blocked_itc.get("cgst", 0.0), 
                        "iamt": blocked_itc.get("igst", 0.0), 
                        "csamt": 0
                    }
                ]
            }
        }
        return gstr3b_data

    def build_excel(self, gstin: str, ret_period: str, eligible_itc: dict, blocked_itc: dict) -> str:
        """
        Generates a styled Excel sheet modeling GSTR-3B Table 4 (Eligible ITC).
        Returns base64 encoded string of the Excel file.
        """
        wb = Workbook()
        ws = wb.active
        ws.title = "GSTR-3B Draft"
        ws.views.sheetView[0].showGridLines = True

        # Styles
        navy_fill = PatternFill(start_color="0F2D52", end_color="0F2D52", fill_type="solid")
        section_fill = PatternFill(start_color="E6EEF8", end_color="E6EEF8", fill_type="solid")
        white_font = Font(name="Arial", size=11, bold=True, color="FFFFFF")
        title_font = Font(name="Arial", size=16, bold=True, color="0F2D52")
        section_font = Font(name="Arial", size=11, bold=True, color="0F2D52")
        bold_font = Font(name="Arial", size=10, bold=True)
        regular_font = Font(name="Arial", size=10)
        
        # Borders
        thin_side = Side(border_style="thin", color="CCCCCC")
        thick_bottom = Side(border_style="medium", color="0F2D52")
        double_bottom = Side(border_style="double", color="0F2D52")
        
        border_all = Border(left=thin_side, right=thin_side, top=thin_side, bottom=thin_side)
        border_section = Border(left=thin_side, right=thin_side, top=thin_side, bottom=thick_bottom)
        border_total = Border(left=thin_side, right=thin_side, top=thin_side, bottom=double_bottom)

        # Title Block
        ws.merge_cells("A1:E1")
        ws["A1"] = "GSTR-3B DRAFT TAX RETURN"
        ws["A1"].font = title_font
        ws["A1"].alignment = Alignment(horizontal="center", vertical="center")
        ws.row_dimensions[1].height = 40

        ws["A2"] = "GSTIN of Taxpayer:"
        ws["A2"].font = bold_font
        ws["B2"] = gstin
        ws["B2"].font = regular_font

        ws["D2"] = "Filing Period:"
        ws["D2"].font = bold_font
        ws["E2"] = ret_period
        ws["E2"].font = regular_font
        ws.row_dimensions[2].height = 20

        # Empty row
        ws.row_dimensions[3].height = 10

        # Table Header
        headers = ["Table 4 - Details of Eligible ITC", "Integrated Tax (IGST) (₹)", "Central Tax (CGST) (₹)", "State/UT Tax (SGST) (₹)", "Cess (₹)"]
        for col_idx, text in enumerate(headers, 1):
            cell = ws.cell(row=4, column=col_idx)
            cell.value = text
            cell.fill = navy_fill
            cell.font = white_font
            cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
            cell.border = border_all
        ws.row_dimensions[4].height = 30

        # Row 1: 4(A) ITC Available
        ws.merge_cells("A5:E5")
        ws["A5"] = "(A) ITC Available (whether in full or part)"
        ws["A5"].fill = section_fill
        ws["A5"].font = section_font
        ws["A5"].alignment = Alignment(vertical="center")
        ws["A5"].border = border_section
        ws.row_dimensions[5].height = 24

        rows_a = [
            ("1. Import of goods", 0, 0, 0, 0),
            ("2. Import of services", 0, 0, 0, 0),
            ("3. Inward supplies liable to reverse charge", 0, 0, 0, 0),
            ("4. Inward supplies from ISD", 0, 0, 0, 0),
            ("5. All other ITC (Auto-Populated)", eligible_itc.get("igst", 0.0), eligible_itc.get("cgst", 0.0), eligible_itc.get("sgst", 0.0), 0)
        ]

        row_ptr = 6
        for title, igst, cgst, sgst, cess in rows_a:
            ws.cell(row=row_ptr, column=1, value=title).font = regular_font
            ws.cell(row=row_ptr, column=2, value=igst).font = bold_font if "Auto" in title else regular_font
            ws.cell(row=row_ptr, column=3, value=cgst).font = bold_font if "Auto" in title else regular_font
            ws.cell(row=row_ptr, column=4, value=sgst).font = bold_font if "Auto" in title else regular_font
            ws.cell(row=row_ptr, column=5, value=cess).font = regular_font
            
            for col in range(1, 6):
                cell = ws.cell(row=row_ptr, column=col)
                cell.border = border_all
                if col > 1:
                    cell.number_format = "₹#,##,##0.00"
                    cell.alignment = Alignment(horizontal="right")
            ws.row_dimensions[row_ptr].height = 20
            row_ptr += 1

        # Row: 4(B) ITC Reversed
        ws.merge_cells(f"A{row_ptr}:E{row_ptr}")
        ws.cell(row=row_ptr, column=1, value="(B) ITC Reversed").fill = section_fill
        ws.cell(row=row_ptr, column=1).font = section_font
        ws.cell(row=row_ptr, column=1).alignment = Alignment(vertical="center")
        ws.cell(row=row_ptr, column=1).border = border_section
        ws.row_dimensions[row_ptr].height = 24
        row_ptr += 1

        rows_b = [
            ("1. As per rules 38, 42 & 43 and section 17(5)", 0, 0, 0, 0),
            ("2. Others", 0, 0, 0, 0)
        ]
        for title, igst, cgst, sgst, cess in rows_b:
            ws.cell(row=row_ptr, column=1, value=title).font = regular_font
            ws.cell(row=row_ptr, column=2, value=igst).font = regular_font
            ws.cell(row=row_ptr, column=3, value=cgst).font = regular_font
            ws.cell(row=row_ptr, column=4, value=sgst).font = regular_font
            ws.cell(row=row_ptr, column=5, value=cess).font = regular_font
            for col in range(1, 6):
                cell = ws.cell(row=row_ptr, column=col)
                cell.border = border_all
                if col > 1:
                    cell.number_format = "₹#,##,##0.00"
                    cell.alignment = Alignment(horizontal="right")
            ws.row_dimensions[row_ptr].height = 20
            row_ptr += 1

        # Row: 4(C) Net ITC Available
        ws.cell(row=row_ptr, column=1, value="(C) Net ITC Available (A) - (B)").font = section_font
        ws.cell(row=row_ptr, column=1).fill = section_fill
        ws.cell(row=row_ptr, column=2, value=eligible_itc.get("igst", 0.0)).font = bold_font
        ws.cell(row=row_ptr, column=3, value=eligible_itc.get("cgst", 0.0)).font = bold_font
        ws.cell(row=row_ptr, column=4, value=eligible_itc.get("sgst", 0.0)).font = bold_font
        ws.cell(row=row_ptr, column=5, value=0).font = bold_font
        for col in range(1, 6):
            cell = ws.cell(row=row_ptr, column=col)
            cell.border = border_total
            if col > 1:
                cell.number_format = "₹#,##,##0.00"
                cell.alignment = Alignment(horizontal="right")
        ws.row_dimensions[row_ptr].height = 22
        row_ptr += 1

        # Row: 4(D) Other Details (Ineligible ITC)
        ws.merge_cells(f"A{row_ptr}:E{row_ptr}")
        ws.cell(row=row_ptr, column=1, value="(D) Other Details (Ineligible / Blocked ITC)").fill = section_fill
        ws.cell(row=row_ptr, column=1).font = section_font
        ws.cell(row=row_ptr, column=1).alignment = Alignment(vertical="center")
        ws.cell(row=row_ptr, column=1).border = border_section
        ws.row_dimensions[row_ptr].height = 24
        row_ptr += 1

        rows_d = [
            ("1. As per section 17(5) (Blocked Credits)", blocked_itc.get("igst", 0.0), blocked_itc.get("cgst", 0.0), blocked_itc.get("sgst", 0.0), 0),
            ("2. Others (e.g. POS different)", 0, 0, 0, 0)
        ]
        for title, igst, cgst, sgst, cess in rows_d:
            ws.cell(row=row_ptr, column=1, value=title).font = regular_font
            ws.cell(row=row_ptr, column=2, value=igst).font = bold_font if "17(5)" in title else regular_font
            ws.cell(row=row_ptr, column=3, value=cgst).font = bold_font if "17(5)" in title else regular_font
            ws.cell(row=row_ptr, column=4, value=sgst).font = bold_font if "17(5)" in title else regular_font
            ws.cell(row=row_ptr, column=5, value=cess).font = regular_font
            for col in range(1, 6):
                cell = ws.cell(row=row_ptr, column=col)
                cell.border = border_all
                if col > 1:
                    cell.number_format = "₹#,##,##0.00"
                    cell.alignment = Alignment(horizontal="right")
            ws.row_dimensions[row_ptr].height = 20
            row_ptr += 1

        # Add a Disclaimer
        row_ptr += 1
        ws.merge_cells(f"A{row_ptr}:E{row_ptr}")
        ws.cell(row=row_ptr, column=1, value="Disclaimer: This draft GSTR-3B is compiled based on verified input invoices and reconciled GSTR-2B datasets. Review all figures carefully before submitting on the official GSTN portal.").font = Font(name="Arial", size=8, italic=True, color="FF0000")
        ws.cell(row=row_ptr, column=1).alignment = Alignment(wrap_text=True)

        # Set column widths
        ws.column_dimensions["A"].width = 45
        ws.column_dimensions["B"].width = 25
        ws.column_dimensions["C"].width = 25
        ws.column_dimensions["D"].width = 25
        ws.column_dimensions["E"].width = 15

        # Save workbook to memory stream
        excel_file = io.BytesIO()
        wb.save(excel_file)
        excel_file.seek(0)
        
        # Base64 encode
        encoded = base64.b64encode(excel_file.read()).decode("utf-8")
        return encoded
