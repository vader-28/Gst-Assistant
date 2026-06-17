const API_BASE_URL = import.meta.env.VITE_API_URL || "";

async function handleResponse(response) {
  if (!response.ok) {
    let errMsg = "API Request failed.";
    try {
      const errJson = await response.json();
      errMsg = errJson.error || errJson.detail || errMsg;
    } catch (_) {}
    throw new Error(errMsg);
  }
  return response.json();
}

export const api = {
  // Base endpoints
  async checkHealth() {
    const res = await fetch(`${API_BASE_URL}/api/health`);
    return handleResponse(res);
  },

  async getMockGstr2b() {
    const res = await fetch(`${API_BASE_URL}/api/mock/gstr2b`);
    return handleResponse(res);
  },

  // Steps pipeline endpoints
  async uploadInvoices(files) {
    const formData = new FormData();
    for (let i = 0; i < files.length; i++) {
      formData.append("files", files[i]);
    }
    const res = await fetch(`${API_BASE_URL}/api/ocr`, {
      method: "POST",
      body: formData,
    });
    return handleResponse(res);
  },

  async extractEntities(rawText, filename = "") {
    const res = await fetch(`${API_BASE_URL}/api/extract`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ raw_text: rawText, filename }),
    });
    return handleResponse(res);
  },

  async reconcile(purchaseRegister, retPeriod) {
    const res = await fetch(`${API_BASE_URL}/api/reconcile`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ purchase_register: purchaseRegister, ret_period: retPeriod }),
    });
    return handleResponse(res);
  },

  async computeItc(reconciliationResults, filingPeriod) {
    const res = await fetch(`${API_BASE_URL}/api/itc`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reconciliation_results: reconciliationResults, filing_period: filingPeriod }),
    });
    return handleResponse(res);
  },

  async generateGstr3b(gstin, retPeriod, eligibleItc, blockedItc) {
    const res = await fetch(`${API_BASE_URL}/api/gstr3b`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ gstin, ret_period: retPeriod, eligible_itc: eligibleItc, blocked_itc: blockedItc }),
    });
    return handleResponse(res);
  },

  // AI helper endpoints
  async classifyHsn(description) {
    const res = await fetch(`${API_BASE_URL}/api/ai/classify-hsn`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ description }),
    });
    return handleResponse(res);
  },

  async generateReminder(supplierName, invoiceNumber, invoiceDate, amount, status, language) {
    const res = await fetch(`${API_BASE_URL}/api/ai/generate-reminder`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        supplier_name: supplierName,
        invoice_number: invoiceNumber,
        invoice_date: invoiceDate,
        amount,
        status,
        language,
      }),
    });
    return handleResponse(res);
  },

  async chatCopilot(messages, context = "") {
    const res = await fetch(`${API_BASE_URL}/api/ai/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages, context }),
    });
    return handleResponse(res);
  },
};
