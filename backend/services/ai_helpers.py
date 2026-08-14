import os
import logging
import json
import re
from typing import Dict, Any, List

logger = logging.getLogger(__name__)

# Try importing google-generativeai
GEMINI_AVAILABLE = False
try:
    import google.generativeai as genai
    GEMINI_AVAILABLE = True
except Exception as e:
    logger.warning(f"google-generativeai not installed: {e}")

class AiHelpersService:
    def __init__(self):
        self.api_key = os.getenv("GEMINI_API_KEY")
        if self.api_key and GEMINI_AVAILABLE:
            try:
                genai.configure(api_key=self.api_key)
            except Exception as e:
                logger.error(f"Failed to configure Gemini: {e}")

    def classify_hsn(self, description: str) -> Dict[str, Any]:
        """
        Suggests an HSN/SAC code and tax rate based on the item description.
        """
        if self.api_key and GEMINI_AVAILABLE:
            try:
                prompt = f"""You are an Indian GST classification bot. Categorize the following purchase description and return ONLY a valid JSON object with the fields:
"hsn_sac" (4 or 6 digit code as string),
"category_name" (brief category label),
"gst_rate" (applicable rate as float, e.g. 0.18 for 18%),
"is_blocked_itc" (boolean, whether blocked under Section 17(5)),
"rule_reference" (text string citation).

Description: {description}
"""
                model = genai.GenerativeModel("gemini-2.5-flash")
                response = model.generate_content(
                    prompt,
                    generation_config={"response_mime_type": "application/json"}
                )
                
                response_text = response.text.strip()
                try:
                    return json.loads(response_text)
                except Exception:
                    json_match = re.search(r"({.*})", response_text, re.DOTALL)
                    if json_match:
                        return json.loads(json_match.group(1))
            except Exception as e:
                logger.error(f"Gemini HSN classification failed: {e}")

        # Local Offline Fallback Classifier
        desc_lower = description.lower()
        def match_keyword(words: List[str]) -> bool:
            # Filter out 'catering' if the phrase is 'catering to' (e.g., 'catering to client requirements')
            if "catering to" in desc_lower and "catering" in words:
                words = [w for w in words if w != "catering"]
            return any(re.search(rf"\b{w}\b", desc_lower) for w in words)

        if match_keyword(["car", "cars", "vehicle", "vehicles", "suv", "suvs", "truck", "trucks", "motor", "thar", "auto"]):
            return {
                "hsn_sac": "8703",
                "category_name": "Motor Vehicles",
                "gst_rate": 0.28,
                "is_blocked_itc": True,
                "rule_reference": "Section 17(5)(a) - ITC blocked on passenger vehicles <= 13 seats."
            }
        elif match_keyword(["food", "foods", "catering", "beverage", "beverages", "lunch", "dinner", "drink", "drinks", "hotel", "hotels", "restaurant", "restaurants"]):
            return {
                "hsn_sac": "2202",
                "category_name": "Food & Beverages / Outdoor Catering",
                "gst_rate": 0.18,
                "is_blocked_itc": True,
                "rule_reference": "Section 17(5)(b)(i) - ITC blocked on food, beverages, and catering."
            }
        elif match_keyword(["gym", "gyms", "membership", "memberships", "health", "club", "clubs", "fitness"]):
            return {
                "hsn_sac": "9996",
                "category_name": "Health Club & Membership",
                "gst_rate": 0.18,
                "is_blocked_itc": True,
                "rule_reference": "Section 17(5)(b)(ii) - ITC blocked on club memberships."
            }
        elif match_keyword(["software", "softwares", "development", "it", "code", "cloud", "server", "servers", "website", "websites"]):
            return {
                "hsn_sac": "998314",
                "category_name": "Information Technology Services",
                "gst_rate": 0.18,
                "is_blocked_itc": False,
                "rule_reference": "Section 16 - Eligible business expenditure."
            }
        elif match_keyword(["legal", "advocate", "advocates", "law", "consulting", "advice"]):
            return {
                "hsn_sac": "998211",
                "category_name": "Legal / Professional Services",
                "gst_rate": 0.18,
                "is_blocked_itc": False,
                "rule_reference": "Section 16 - Eligible business expenditure (RCM might apply)."
            }
        else:
            return {
                "hsn_sac": "998311",
                "category_name": "Management & Consulting Services",
                "gst_rate": 0.18,
                "is_blocked_itc": False,
                "rule_reference": "Section 16 - Standard eligible business expenditure."
            }

    def generate_reminder(self, supplier_name: str, invoice_number: str, invoice_date: str, amount: float, status: str, language: str) -> Dict[str, str]:
        """
        Drafts a customized chaser message for suppliers in English or Hindi.
        """
        lang = language.lower()
        
        # Pre-translated static configurations (fast, robust, hackathon-ready)
        if status == "NOT_FOUND":
            if lang == "hindi":
                subject = f"अनुस्मारक: GSTR-1 में चालान अपलोड करें - {invoice_number}"
                email_body = f"""प्रिय टीम {supplier_name},

यह सूचित करने के लिए है कि आपका चालान क्रमांक {invoice_number} (दिनांक: {invoice_date}, राशि: ₹{amount:,.2f}) हमारे GSTR-2B में दिखाई नहीं दे रहा है।

कृपया जल्द से जल्द अपना GSTR-1 रिटर्न दाखिल करें ताकि हम इस पर इनपुट टैक्स क्रेडिट (ITC) का दावा कर सकें। केंद्रीय जीएसटी अधिनियम की धारा 16(2)(सी) के तहत, जब तक आप इसे पोर्टल पर अपलोड नहीं करते, हमारा क्रेडिट ब्लॉक रहेगा।

धन्यवाद,
वित्तीय टीम
"""
                whatsapp = f"नमस्ते, {supplier_name} से चालान {invoice_number} (राशि ₹{amount:,.2f}) हमारे GSTR-2B में नहीं दिख रहा है। कृपया अपना GSTR-1 दाखिल करें ताकि हमारा ITC ब्लॉक न हो। (संदर्भ: CGST धारा 16(2)(c))"
            else:
                subject = f"URGENT: Upload Invoice #{invoice_number} to GST Portal"
                email_body = f"""Dear Team {supplier_name},

This is to bring to your attention that Invoice #{invoice_number} dated {invoice_date} for ₹{amount:,.2f} is currently missing from our GSTR-2B statement.

As per Section 16(2)(c) of the CGST Act, we cannot claim the Input Tax Credit (ITC) on this invoice until you file your GSTR-1 return and upload this invoice. 

Kindly file your return or upload this transaction at the earliest so that our ITC is not blocked.

Regards,
Finance Team
"""
                whatsapp = f"Hi, Invoice #{invoice_number} for ₹{amount:,.2f} from {supplier_name} is missing in our GSTR-2B. Please upload this on the GST portal so we can claim our eligible ITC. Ref: CGST Section 16(2)(c)."
        else: # AMOUNT_MISMATCH
            diff = amount # total diff is passed in amount
            if lang == "hindi":
                subject = f"विसंगति: चालान मूल्य अंतर - {invoice_number}"
                email_body = f"""प्रिय टीम {supplier_name},

आपके चालान क्रमांक {invoice_number} (दिनांक: {invoice_date}) के संबंध में विसंगति पाई गई है।

हमारे रिकॉर्ड में राशि ₹{amount:,.2f} है, लेकिन पोर्टल (GSTR-2B) पर दर्ज राशि भिन्न है।

कृपया इसे सत्यापित करें और आवश्यक संशोधन (Amendment) अपने आगामी GSTR-1 में दाखिल करें ताकि हमारा ITC सही ढंग से मिल सके। (संदर्भ: CBIC सर्कुलर 183/15/2022-GST)।

धन्यवाद,
वित्तीय टीम
"""
                whatsapp = f"नमस्ते, चालान {invoice_number} की राशि में विसंगति है। GSTR-2B पर दर्ज राशि हमारे रिकॉर्ड से मेल नहीं खाती। कृपया इसे अपने अगले GSTR-1 में सुधारें। संदर्भ: CBIC सर्कुलर 183।"
            else:
                subject = f"ALERT: Value Mismatch on Invoice #{invoice_number}"
                email_body = f"""Dear Team {supplier_name},

We have noted a value mismatch on Invoice #{invoice_number} dated {invoice_date} in our GSTR-2B statement. 

The values uploaded by you do not match the values recorded in our purchase register. To prevent any mismatch notice from the department, please check this invoice and amend the details in your next GSTR-1 filing.

Reference: CBIC Circular 183/15/2022-GST.

Regards,
Finance Team
"""
                whatsapp = f"Hi, there is a value mismatch on Invoice #{invoice_number} in GSTR-2B compared to our ledger. Please verify and amend this in your next GSTR-1 filing to avoid mismatch notices. Ref: CBIC Circular 183."

        return {
            "subject": subject,
            "email_body": email_body,
            "whatsapp_message": whatsapp
        }

    def chat_copilot(self, messages: List[Dict[str, str]], context: str = "") -> str:
        """
        Regulatory GST co-pilot answering Section 16/17(5) questions.
        """
        user_query = messages[-1]["content"].lower()

        if self.api_key and GEMINI_AVAILABLE:
            try:
                system_instruction = """You are a professional Indian GST consultant co-pilot. 
You specialize in Section 16 (eligibility conditions for claiming Input Tax Credit) and Section 17(5) (blocked credits) of the CGST Act.
Provide precise, helpful, and concise answers, referencing CBIC rules and circulars where appropriate.
If the query refers to specific items like motor vehicles, food, works contracts, or supplier non-filing, clarify the blocking or eligibility rules exactly.
Always format your response in professional markdown. Keep answers under 3-4 sentences if possible.
"""
                prompt = f"System Instruction: {system_instruction}\nContext: {context}\n\nChat History:\n"
                for msg in messages[:-1]:
                    prompt += f"{msg['role']}: {msg['content']}\n"
                prompt += f"User: {messages[-1]['content']}\nAssistant:"

                model = genai.GenerativeModel("gemini-2.5-flash")
                response = model.generate_content(prompt)
                return response.text.strip()
            except Exception as e:
                logger.error(f"Gemini co-pilot chat failed: {e}")

        # Smart Offline Rule-Based Fallback Bot
        if "car" in user_query or "vehicle" in user_query or "motor" in user_query or "8703" in user_query:
            return """**Section 17(5)(a)** blocks Input Tax Credit (ITC) on motor vehicles for transportation of persons having an approved seating capacity of **not more than 13 persons** (including the driver).
            
* **Exceptions (Eligible):** ITC is allowed only if the vehicle is used for:
  1. Making taxable supplies of further supply of such vehicles.
  2. Transportation of passengers (e.g. cabs/taxis).
  3. Imparting training on driving such motor vehicles."""
  
        elif "food" in user_query or "beverage" in user_query or "catering" in user_query or "restaurant" in user_query:
            return """**Section 17(5)(b)(i)** blocks ITC on food and beverages, outdoor catering, beauty treatment, health services, cosmetic and plastic surgery.
            
* **Exceptions:** ITC is only eligible if the inward supply is used by a registered person for making an outward taxable supply of the **same category** (e.g. sub-contracting catering) or as an element of a mixed/composite supply."""

        elif "club" in user_query or "gym" in user_query or "membership" in user_query:
            return """**Section 17(5)(b)(ii)** blocks ITC on membership of a club, health, and fitness center. There are **no business-related exceptions** for this block. Even if the membership is provided for employees, ITC cannot be claimed unless it is obligatory for the employer to provide it under any law currently in force."""

        elif "works contract" in user_query or "construction" in user_query or "building" in user_query or "civil" in user_query:
            return """**Section 17(5)(c) & (d)** blocks ITC on works contract services and goods/services received for construction of an **immovable property** (other than plant or machinery) on own account, even when used in the course or furtherance of business.
            
* **Plant and Machinery exception:** ITC can be claimed on foundation structures or construction directly linked to plant and machinery."""

        elif "time limit" in user_query or "deadline" in user_query or "16(4)" in user_query or "date limit" in user_query:
            return """As per **Section 16(4)**, the time limit to claim ITC in respect of any invoice or debit note is the earlier of:
1. **30th November** of the following financial year.
2. The date of filing the relevant **Annual Return** (Form GSTR-9)."""

        elif "mismatch" in user_query or "not found" in user_query or "circular 183" in user_query:
            return """Under **Section 16(2)(c)**, the tax charged on supply must have been actually paid to the Government.
            
* **Resolution:** If the supplier has not filed GSTR-1, the invoice won't appear in your GSTR-2B and ITC is blocked. 
* **Mismatch Thresholds:** As per **CBIC Circular 183/15/2022-GST**, if the discrepancy between GSTR-2B and Books exceeds ₹5,00,000, a CA certificate is required. For differences under ₹5,00,000, a self-declaration/undertaking from the supplier's officer is sufficient to secure credit during audits."""

        else:
            return """Hello! I am your **GST Regulation Co-pilot**. 
            
I can answer queries about:
* **Section 16:** Conditions for claiming ITC (receipt of invoice, payment within 180 days, supplier tax filing).
* **Section 17(5):** Blocked credits (motor vehicles, food/beverages, club memberships, building construction).
* **CBIC Circulars:** Clarifications regarding GSTR-2B reconciliation mismatches (e.g., Circular 183).
            
What specific GST rule or line-item eligibility question can I help you with today?"""
