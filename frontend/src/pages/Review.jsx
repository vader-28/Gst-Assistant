import React, { useState, useEffect } from "react";
import { Check, AlertCircle, RefreshCw, Plus, Trash2, ArrowRight } from "lucide-react";
import { api } from "../lib/api";

export default function Review({
  extractedInvoices = [],
  updateInvoice,
  onNextStep
}) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [invoice, setInvoice] = useState(null);
  const [errors, setErrors] = useState({});
  const [classifyingIndex, setClassifyingIndex] = useState(null);

  useEffect(() => {
    if (extractedInvoices.length > 0 && currentIndex < extractedInvoices.length) {
      // Create a deep copy of the invoice to edit locally in state
      setInvoice(JSON.parse(JSON.stringify(extractedInvoices[currentIndex])));
      setErrors({});
    }
  }, [currentIndex, extractedInvoices]);

  if (extractedInvoices.length === 0 || !invoice) {
    return (
      <div className="flex flex-col items-center justify-center py-20 bg-white border rounded-xl shadow-sm space-y-3">
        <AlertCircle className="h-12 w-12 text-slate-300" />
        <p className="text-sm font-semibold text-slate-500">No invoices uploaded yet. Go back to step 1.</p>
      </div>
    );
  }

  // Real-time GSTIN validation
  const gstinRegex = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
  
  const validateField = (field, value) => {
    const newErrors = { ...errors };
    if (field === "supplier_gstin" || field === "buyer_gstin") {
      if (!gstinRegex.test(value)) {
        newErrors[field] = "Invalid GSTIN format (e.g. 27AABCU9603R1ZM)";
      } else {
        delete newErrors[field];
      }
    }
    setErrors(newErrors);
  };

  const handleFieldChange = (field, value) => {
    const updated = { ...invoice, [field]: value };
    setInvoice(updated);
    validateField(field, value);
    updateInvoice(currentIndex, updated);
  };

  const handleLineItemChange = (idx, field, value) => {
    const updatedLineItems = [...invoice.line_items];
    
    // Typecast numeric inputs
    if (["taxable_amount", "cgst", "sgst", "igst", "total_amount"].includes(field)) {
      updatedLineItems[idx][field] = parseFloat(value) || 0.0;
    } else {
      updatedLineItems[idx][field] = value;
    }

    // Recalculate invoice total
    const totalTaxable = updatedLineItems.reduce((sum, item) => sum + item.taxable_amount, 0);
    const totalTaxes = updatedLineItems.reduce((sum, item) => sum + (item.cgst + item.sgst + item.igst), 0);
    const computedTotal = totalTaxable + totalTaxes;

    const updatedInvoice = { 
      ...invoice, 
      line_items: updatedLineItems,
      total_amount: roundVal(computedTotal)
    };
    
    // Rerun local math audit checks client-side for immediate warning updates
    auditMathClient(updatedInvoice);
    
    setInvoice(updatedInvoice);
    updateInvoice(currentIndex, updatedInvoice);
  };

  const auditMathClient = (inv) => {
    const warnings = [];
    const totalTaxable = inv.line_items.reduce((sum, item) => sum + item.taxable_amount, 0);
    const totalTaxes = inv.line_items.reduce((sum, item) => sum + (item.cgst + item.sgst + item.igst), 0);
    const computedTotal = totalTaxable + totalTaxes;

    if (Math.abs(computedTotal - inv.total_amount) > 1.0) {
      warnings.push(`Math warning: Calculated total (₹${computedTotal.toFixed(2)}) does not match entered total (₹${inv.total_amount.toFixed(2)}).`);
    }
    
    inv.line_items.forEach((item, idx) => {
      if (item.cgst > 0 || item.sgst > 0) {
        if (Math.abs(item.cgst - item.sgst) > 0.05) {
          warnings.push(`Line ${idx+1}: CGST and SGST mismatch (₹${item.cgst} vs ₹${item.sgst}).`);
        }
      }
    });

    inv.math_warnings = warnings;
  };

  const addLineItem = () => {
    const updatedLineItems = [
      ...invoice.line_items,
      { description: "New Item", hsn_sac: "998314", taxable_amount: 0.0, cgst: 0.0, sgst: 0.0, igst: 0.0, total_amount: 0.0 }
    ];
    const updated = { ...invoice, line_items: updatedLineItems };
    setInvoice(updated);
    updateInvoice(currentIndex, updated);
  };

  const removeLineItem = (idx) => {
    const updatedLineItems = invoice.line_items.filter((_, i) => i !== idx);
    const totalTaxable = updatedLineItems.reduce((sum, item) => sum + item.taxable_amount, 0);
    const totalTaxes = updatedLineItems.reduce((sum, item) => sum + (item.cgst + item.sgst + item.igst), 0);
    
    const updated = {
      ...invoice,
      line_items: updatedLineItems,
      total_amount: roundVal(totalTaxable + totalTaxes)
    };
    auditMathClient(updated);
    setInvoice(updated);
    updateInvoice(currentIndex, updated);
  };

  const runAiHsnClassification = async (idx, desc) => {
    if (!desc.trim()) return;
    setClassifyingIndex(idx);
    try {
      const data = await api.classifyHsn(desc);
      
      const updatedLineItems = [...invoice.line_items];
      updatedLineItems[idx].hsn_sac = data.hsn_sac;
      
      // If classification yields a recommended rate, recalculate taxes automatically
      const rate = data.gst_rate;
      const taxable = updatedLineItems[idx].taxable_amount;
      
      // Assume local supply (CGST+SGST) if buyer & supplier in same state, otherwise IGST.
      // Default to IGST for prototype if not specified, or match existing invoice tax structure
      const isIgst = updatedLineItems[idx].igst > 0 || (updatedLineItems[idx].cgst === 0 && updatedLineItems[idx].sgst === 0);
      
      if (isIgst) {
        updatedLineItems[idx].igst = roundVal(taxable * rate);
        updatedLineItems[idx].cgst = 0;
        updatedLineItems[idx].sgst = 0;
      } else {
        updatedLineItems[idx].cgst = roundVal((taxable * rate) / 2);
        updatedLineItems[idx].sgst = roundVal((taxable * rate) / 2);
        updatedLineItems[idx].igst = 0;
      }
      
      updatedLineItems[idx].total_amount = roundVal(taxable + updatedLineItems[idx].cgst + updatedLineItems[idx].sgst + updatedLineItems[idx].igst);
      
      const totalTaxable = updatedLineItems.reduce((sum, item) => sum + item.taxable_amount, 0);
      const totalTaxes = updatedLineItems.reduce((sum, item) => sum + (item.cgst + item.sgst + item.igst), 0);
      
      const updatedInvoice = { 
        ...invoice, 
        line_items: updatedLineItems,
        total_amount: roundVal(totalTaxable + totalTaxes)
      };
      
      auditMathClient(updatedInvoice);
      setInvoice(updatedInvoice);
      updateInvoice(currentIndex, updatedInvoice);
    } catch (err) {
      console.error("AI HSN classification failed:", err);
    } finally {
      setClassifyingIndex(null);
    }
  };

  const getConfidenceColor = (conf) => {
    if (conf >= 0.85) return "bg-emerald-100 text-gst-green border-emerald-200";
    if (conf >= 0.6) return "bg-amber-100 text-gst-amber border-amber-200";
    return "bg-red-100 text-gst-red border-red-200";
  };

  const roundVal = (v) => Math.round(v * 100) / 100;

  return (
    <div className="space-y-5 max-w-7xl mx-auto flex flex-col">
      {/* Batch Navigation Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
        <div>
          <h2 className="text-sm font-bold text-gst-navy">Step 2 — Verify Extracted Entities</h2>
          <p className="text-[11px] text-slate-500 mt-0.5">Verify and correct names, GSTINs, and line taxes before reconciling.</p>
        </div>
        <div className="flex items-center space-x-2 shrink-0">
          <span className="text-xs text-slate-500 font-medium">Select Invoice:</span>
          <select
            value={currentIndex}
            onChange={(e) => setCurrentIndex(parseInt(e.target.value))}
            className="border border-slate-200 rounded-lg px-3 py-1.5 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-gst-navy/20"
          >
            {extractedInvoices.map((inv, idx) => (
              <option key={idx} value={idx}>
                {inv.filename || `Invoice ${idx+1}`} ({inv.supplier_name || "Unknown"})
              </option>
            ))}
          </select>
          <span className="text-xs text-slate-400 font-mono">
            {currentIndex + 1} of {extractedInvoices.length}
          </span>
        </div>
      </div>

      {/* Main Panel layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left Side: Invoice Text/OCR Viewer */}
        <div className="lg:col-span-5 border border-slate-200 rounded-xl bg-slate-900 text-slate-300 p-4 shadow-sm flex flex-col min-h-[500px]">
          <div className="border-b border-slate-800 pb-2 mb-3 flex items-center justify-between">
            <span className="text-[10px] uppercase font-mono tracking-wider font-bold text-slate-400">OCR Extracted Text</span>
            <span className="px-2 py-0.5 text-[9px] font-mono font-bold bg-slate-800 rounded text-slate-400">
              Engine: {invoice.ocr_engine} (Conf: {(invoice.confidence * 100).toFixed(0)}%)
            </span>
          </div>
          <div className="flex-1 font-mono text-[11px] leading-relaxed whitespace-pre-wrap overflow-y-auto select-text select-all bg-slate-950 p-3.5 rounded border border-slate-800/80">
            {invoice.raw_text || "No text available."}
          </div>
        </div>

        {/* Right Side: Form Review Panel */}
        <div className="lg:col-span-7 bg-gst-surface border border-slate-200 rounded-xl p-5 shadow-sm flex flex-col space-y-4">
          <div className="border-b border-slate-100 pb-2 flex items-center justify-between">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Metadata Fields</h3>
            {invoice.confidence < 0.75 && (
              <span className="px-2 py-0.5 text-[10px] font-bold bg-red-100 text-gst-red rounded border border-red-200 animate-pulse">
                Needs Review
              </span>
            )}
          </div>

          {/* Warnings Banner */}
          {invoice.math_warnings && invoice.math_warnings.length > 0 && (
            <div className="bg-red-50 border border-red-200 text-gst-red rounded-lg p-3 space-y-1">
              <h4 className="text-xs font-bold flex items-center gap-1.5">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>Smart Math Integrity Warnings:</span>
              </h4>
              <ul className="list-disc pl-5 text-[11px] font-medium leading-relaxed">
                {invoice.math_warnings.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Form Fields Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Supplier Name */}
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-500 uppercase">Supplier Name</label>
              <input
                type="text"
                value={invoice.supplier_name || ""}
                onChange={(e) => handleFieldChange("supplier_name", e.target.value)}
                className="w-full border border-slate-200 rounded-lg p-2 text-xs font-medium input-focus text-slate-800 bg-slate-50/50"
              />
            </div>

            {/* Supplier GSTIN */}
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-bold text-slate-500 uppercase">Supplier GSTIN</label>
                {invoice.supplier_gstin && (
                  <span className={`px-2 py-0.5 text-[9px] font-mono rounded border ${
                    gstinRegex.test(invoice.supplier_gstin) ? "bg-emerald-50 text-gst-green border-emerald-200" : "bg-red-50 text-gst-red border-red-200"
                  }`}>
                    {gstinRegex.test(invoice.supplier_gstin) ? "Valid Format" : "Invalid GSTIN"}
                  </span>
                )}
              </div>
              <input
                type="text"
                value={invoice.supplier_gstin || ""}
                onChange={(e) => handleFieldChange("supplier_gstin", e.target.value.toUpperCase())}
                className={`w-full border rounded-lg p-2 text-xs font-mono font-medium input-focus text-slate-800 ${
                  errors.supplier_gstin ? "border-gst-red bg-red-50/10" : "border-slate-200 bg-slate-50/50"
                }`}
              />
              {errors.supplier_gstin && (
                <p className="text-[10px] font-medium text-gst-red">{errors.supplier_gstin}</p>
              )}
            </div>

            {/* Buyer GSTIN */}
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-500 uppercase">Buyer GSTIN</label>
              <input
                type="text"
                value={invoice.buyer_gstin || ""}
                onChange={(e) => handleFieldChange("buyer_gstin", e.target.value.toUpperCase())}
                className={`w-full border rounded-lg p-2 text-xs font-mono font-medium input-focus text-slate-800 ${
                  errors.buyer_gstin ? "border-gst-red bg-red-50/10" : "border-slate-200 bg-slate-50/50"
                }`}
              />
              {errors.buyer_gstin && (
                <p className="text-[10px] font-medium text-gst-red">{errors.buyer_gstin}</p>
              )}
            </div>

            {/* Invoice Number */}
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-500 uppercase">Invoice Number</label>
              <input
                type="text"
                value={invoice.invoice_number || ""}
                onChange={(e) => handleFieldChange("invoice_number", e.target.value)}
                className="w-full border border-slate-200 rounded-lg p-2 text-xs font-mono font-medium input-focus text-slate-800 bg-slate-50/50"
              />
            </div>

            {/* Invoice Date */}
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-500 uppercase">Invoice Date (DD/MM/YYYY)</label>
              <input
                type="text"
                value={invoice.invoice_date || ""}
                onChange={(e) => handleFieldChange("invoice_date", e.target.value)}
                placeholder="e.g. 10/08/2025"
                className="w-full border border-slate-200 rounded-lg p-2 text-xs font-mono font-medium input-focus text-slate-800 bg-slate-50/50"
              />
            </div>

            {/* Total Invoice Value */}
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-500 uppercase">Total Invoice Value (₹)</label>
              <input
                type="number"
                step="0.01"
                value={invoice.total_amount || 0}
                onChange={(e) => handleFieldChange("total_amount", parseFloat(e.target.value) || 0.0)}
                className="w-full border border-slate-200 rounded-lg p-2 text-xs font-mono font-bold input-focus text-slate-800 bg-slate-50/50"
              />
            </div>
          </div>

          {/* Line items Section */}
          <div className="space-y-2.5 pt-2">
            <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
              <span className="text-[11px] font-bold text-slate-500 uppercase">Line Items & Taxes</span>
              <button
                onClick={addLineItem}
                className="px-2 py-1 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded text-[10px] font-bold text-slate-700 flex items-center space-x-1"
              >
                <Plus className="h-3 w-3" />
                <span>Add Line</span>
              </button>
            </div>

            <div className="overflow-x-auto border border-slate-150 rounded-lg shadow-sm">
              <table className="w-full text-left text-xs font-mono">
                <thead className="bg-slate-50 text-slate-500 font-sans border-b border-slate-150">
                  <tr>
                    <th className="p-2 font-bold text-[10px] uppercase">Description</th>
                    <th className="p-2 font-bold text-[10px] uppercase w-[110px]">HSN/SAC</th>
                    <th className="p-2 font-bold text-[10px] uppercase w-[100px]">Taxable</th>
                    <th className="p-2 font-bold text-[10px] uppercase w-[80px]">CGST</th>
                    <th className="p-2 font-bold text-[10px] uppercase w-[80px]">SGST</th>
                    <th className="p-2 font-bold text-[10px] uppercase w-[80px]">IGST</th>
                    <th className="p-2 text-center w-[40px]"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {invoice.line_items.map((item, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/50">
                      {/* Description */}
                      <td className="p-2">
                        <input
                          type="text"
                          value={item.description || ""}
                          onChange={(e) => handleLineItemChange(idx, "description", e.target.value)}
                          className="w-full border border-slate-100 focus:border-slate-300 rounded p-1 text-xs font-sans text-slate-700 bg-transparent"
                        />
                      </td>

                      {/* HSN & Suggestion */}
                      <td className="p-2 flex items-center space-x-1">
                        <input
                          type="text"
                          value={item.hsn_sac || ""}
                          onChange={(e) => handleLineItemChange(idx, "hsn_sac", e.target.value)}
                          className="w-14 border border-slate-100 focus:border-slate-300 rounded p-1 text-xs bg-transparent"
                        />
                        <button
                          onClick={() => runAiHsnClassification(idx, item.description)}
                          className="p-1 text-[9px] font-bold text-gst-navy bg-slate-100 hover:bg-slate-200 border border-slate-250 rounded shrink-0 flex items-center justify-center min-w-[34px] min-h-[22px]"
                          title="Auto classify HSN via Gemini"
                          disabled={classifyingIndex === idx}
                        >
                          {classifyingIndex === idx ? (
                            <RefreshCw className="h-2.5 w-2.5 animate-spin" />
                          ) : (
                            "AI"
                          )}
                        </button>
                      </td>

                      {/* Taxable Value */}
                      <td className="p-2">
                        <input
                          type="number"
                          value={item.taxable_amount || 0}
                          onChange={(e) => handleLineItemChange(idx, "taxable_amount", e.target.value)}
                          className="w-full border border-slate-100 focus:border-slate-300 rounded p-1 text-xs bg-transparent text-right"
                        />
                      </td>

                      {/* CGST */}
                      <td className="p-2">
                        <input
                          type="number"
                          value={item.cgst || 0}
                          onChange={(e) => handleLineItemChange(idx, "cgst", e.target.value)}
                          className="w-full border border-slate-100 focus:border-slate-300 rounded p-1 text-xs bg-transparent text-right"
                        />
                      </td>

                      {/* SGST */}
                      <td className="p-2">
                        <input
                          type="number"
                          value={item.sgst || 0}
                          onChange={(e) => handleLineItemChange(idx, "sgst", e.target.value)}
                          className="w-full border border-slate-100 focus:border-slate-300 rounded p-1 text-xs bg-transparent text-right"
                        />
                      </td>

                      {/* IGST */}
                      <td className="p-2">
                        <input
                          type="number"
                          value={item.igst || 0}
                          onChange={(e) => handleLineItemChange(idx, "igst", e.target.value)}
                          className="w-full border border-slate-100 focus:border-slate-300 rounded p-1 text-xs bg-transparent text-right"
                        />
                      </td>

                      {/* Delete Action */}
                      <td className="p-2 text-center">
                        <button
                          onClick={() => removeLineItem(idx)}
                          className="p-1 rounded text-slate-300 hover:text-gst-red hover:bg-red-50"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Confirm Navigation Action bar */}
          <div className="flex justify-between items-center pt-4 border-t border-slate-100">
            <span className="text-[11px] text-slate-400 font-semibold font-mono">
              Changes auto-saved to session register.
            </span>
            <div className="flex space-x-2">
              {currentIndex < extractedInvoices.length - 1 ? (
                <button
                  onClick={() => setCurrentIndex(currentIndex + 1)}
                  className="px-4.5 py-2 text-xs font-bold border border-slate-200 text-slate-700 bg-white hover:bg-slate-50 rounded-lg transition-colors"
                >
                  Next Invoice
                </button>
              ) : (
                <button
                  onClick={onNextStep}
                  className="px-5 py-2 text-xs font-bold bg-gst-navy text-white hover:bg-slate-800 rounded-lg shadow-md transition-colors flex items-center space-x-1 hover:translate-x-0.5"
                >
                  <span>Reconcile GSTR-2B</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
