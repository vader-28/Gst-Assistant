import React, { useState, useEffect } from "react";
import { Download, CheckCircle2, AlertTriangle, FileJson, FileSpreadsheet } from "lucide-react";
import { api } from "../lib/api";

export default function Draft({
  retPeriod,
  itcResponse,
  gstr3bResponse,
  compileGstr3b,
  isLoading
}) {
  const [formState, setFormState] = useState({
    gstin: "27AABCU9603R1ZM",
    ret_period: retPeriod.replace("/", ""),
    // Table 3.1 Outward supplies placeholders
    outward_taxable: 0.0,
    outward_igst: 0.0,
    outward_cgst: 0.0,
    outward_sgst: 0.0,
    // Table 4 ITC (Pre-populated from step 4)
    eligible_igst: 0.0,
    eligible_cgst: 0.0,
    eligible_sgst: 0.0,
    reversed_igst: 0.0,
    reversed_cgst: 0.0,
    reversed_sgst: 0.0,
    blocked_igst: 0.0,
    blocked_cgst: 0.0,
    blocked_sgst: 0.0,
    // Table 5 Inward supplies Nil/exempt
    exempt_interstate: 0.0,
    exempt_intrastate: 0.0
  });

  const [validationErrors, setValidationErrors] = useState([]);
  const [validationSuccess, setValidationSuccess] = useState(false);

  useEffect(() => {
    // Populate formState from itcResponse totals
    if (itcResponse) {
      setFormState((prev) => ({
        ...prev,
        eligible_igst: itcResponse.summary.igst_eligible,
        eligible_cgst: itcResponse.summary.cgst_eligible,
        eligible_sgst: itcResponse.summary.sgst_eligible,
        blocked_igst: itcResponse.summary.blocked_igst,
        blocked_cgst: itcResponse.summary.blocked_cgst,
        blocked_sgst: itcResponse.summary.blocked_sgst
      }));
    }
  }, [itcResponse]);

  // Dynamically compile official JSON schema for preview on edit
  const getDynamicJson = () => {
    return {
      gstin: formState.gstin,
      ret_period: formState.ret_period,
      sup_details: {
        osup_det: {
          txval: formState.outward_taxable,
          iamt: formState.outward_igst,
          camt: formState.outward_cgst,
          samt: formState.outward_sgst,
          csamt: 0
        }
      },
      itc_elg: {
        itc_avl: [
          { ty: "IMPG", samt: 0, camt: 0, iamt: 0, csamt: 0 },
          { ty: "IMPS", samt: 0, camt: 0, iamt: 0, csamt: 0 },
          { ty: "ISRC", samt: 0, camt: 0, iamt: 0, csamt: 0 },
          { ty: "ISD", samt: 0, camt: 0, iamt: 0, csamt: 0 },
          {
            ty: "OTH",
            samt: formState.eligible_sgst,
            camt: formState.eligible_cgst,
            iamt: formState.eligible_igst,
            csamt: 0
          }
        ],
        itc_rev: [
          {
            ty: "RUL",
            samt: formState.reversed_sgst,
            camt: formState.reversed_cgst,
            iamt: formState.reversed_igst,
            csamt: 0
          },
          { ty: "OTH", samt: 0, camt: 0, iamt: 0, csamt: 0 }
        ],
        itc_net: {
          samt: roundVal(formState.eligible_sgst - formState.reversed_sgst),
          camt: roundVal(formState.eligible_cgst - formState.reversed_cgst),
          iamt: roundVal(formState.eligible_igst - formState.reversed_igst),
          csamt: 0
        },
        itc_inelg: [
          { ty: "RUL", samt: 0, camt: 0, iamt: 0, csamt: 0 },
          {
            ty: "OTH",
            samt: formState.blocked_sgst,
            camt: formState.blocked_cgst,
            iamt: formState.blocked_igst,
            csamt: 0
          }
        ]
      },
      inward_sup: {
        isup_details: [
          {
            ty: "EXEMPT",
            inter_state: formState.exempt_interstate,
            intra_state: formState.exempt_intrastate
          }
        ]
      }
    };
  };

  const handleFieldChange = (field, value) => {
    setFormState((prev) => ({
      ...prev,
      [field]: parseFloat(value) || 0.0
    }));
    setValidationSuccess(false);
  };

  const runValidation = () => {
    const errs = [];
    
    // Validate outward supplies math
    if (formState.outward_taxable > 0) {
      const taxTotal = formState.outward_igst + formState.outward_cgst + formState.outward_sgst;
      if (taxTotal === 0) {
        errs.push("Table 3.1: Taxable turnover is entered but tax amounts are ₹0.");
      }
    }
    
    // Validate negative net ITC
    if (formState.eligible_igst - formState.reversed_igst < 0) {
      errs.push("Table 4: Net IGST ITC cannot be negative (reversal exceeds credit).");
    }
    if (formState.eligible_cgst - formState.reversed_cgst < 0) {
      errs.push("Table 4: Net Central CGST ITC cannot be negative.");
    }
    if (formState.eligible_sgst - formState.reversed_sgst < 0) {
      errs.push("Table 4: Net State SGST ITC cannot be negative.");
    }

    setValidationErrors(errs);
    if (errs.length === 0) {
      setValidationSuccess(true);
    }
  };

  const downloadJson = () => {
    const payload = getDynamicJson();
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `GSTR3B_Offline_Draft_${formState.ret_period}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const downloadExcel = async () => {
    try {
      // Regenerate Excel on backend using formState overrides
      const eligible = {
        cgst: formState.eligible_cgst - formState.reversed_cgst,
        sgst: formState.eligible_sgst - formState.reversed_sgst,
        igst: formState.eligible_igst - formState.reversed_igst
      };
      const blocked = {
        cgst: formState.blocked_cgst,
        sgst: formState.blocked_sgst,
        igst: formState.blocked_igst
      };

      const res = await api.generateGstr3b(formState.gstin, retPeriod, eligible, blocked);
      
      const byteCharacters = atob(res.excel_draft_base64);
      const byteNumbers = new Array(byteCharacters.length);
      for (let i = 0; i < byteCharacters.length; i++) {
        byteNumbers[i] = byteCharacters.charCodeAt(i);
      }
      const byteArray = new Uint8Array(byteNumbers);
      const blob = new Blob([byteArray], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `GSTR3B_Draft_${formState.ret_period}.xlsx`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Excel download failed:", err);
    }
  };

  const roundVal = (v) => Math.round(v * 100) / 100;

  return (
    <div className="space-y-5 max-w-7xl mx-auto flex flex-col">
      {/* Warning Alert Banner */}
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 shadow-sm text-center text-xs text-slate-500 font-medium">
        ⚠️ <strong>Disclaimer:</strong> This return draft is for verification only. Validate all figures against official ledgers before uploading to the GST portal.
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left column: Interactive Return Designer Form */}
        <div className="lg:col-span-7 bg-gst-surface border border-slate-200 rounded-xl p-5 shadow-sm space-y-5 flex flex-col">
          <div className="border-b border-slate-100 pb-2.5 flex items-center justify-between">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">GSTR-3B Table Returns Form</h3>
            <button
              onClick={runValidation}
              className="px-3 py-1 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded text-xs font-bold text-slate-700 transition-colors"
            >
              Validate Return Form
            </button>
          </div>

          {/* Validation Logs */}
          {validationErrors.length > 0 && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-3 space-y-1">
              <span className="text-xs font-bold text-gst-red flex items-center gap-1">
                <AlertTriangle className="h-4 w-4" />
                <span>Errors Detected:</span>
              </span>
              <ul className="list-disc pl-5 text-[11px] font-medium text-gst-red">
                {validationErrors.map((e, idx) => <li key={idx}>{e}</li>)}
              </ul>
            </div>
          )}

          {validationSuccess && (
            <div className="bg-emerald-50 border border-emerald-200 text-gst-green rounded-lg p-3 text-xs font-bold flex items-center gap-1.5 shadow-sm">
              <CheckCircle2 className="h-4.5 w-4.5" />
              <span>Validation Successful. Ready to generate returns.</span>
            </div>
          )}

          <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-1">
            {/* Table 3.1 Outward supplies */}
            <div className="border border-slate-150 rounded-lg p-3 bg-slate-50/50 space-y-3 shadow-sm">
              <h4 className="text-xs font-bold text-slate-700 border-b border-slate-200 pb-1.5">
                Table 3.1: Details of Outward Supplies (Sales / Revenue)
              </h4>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="text-[10px] text-slate-400 font-bold uppercase block mb-1">Taxable Turnover (₹)</label>
                  <input
                    type="number"
                    value={formState.outward_taxable}
                    onChange={(e) => handleFieldChange("outward_taxable", e.target.value)}
                    className="w-full border border-slate-200 rounded p-1.5 font-mono input-focus"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-400 font-bold uppercase block mb-1">IGST Liability (₹)</label>
                  <input
                    type="number"
                    value={formState.outward_igst}
                    onChange={(e) => handleFieldChange("outward_igst", e.target.value)}
                    className="w-full border border-slate-200 rounded p-1.5 font-mono input-focus"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-400 font-bold uppercase block mb-1">CGST Liability (₹)</label>
                  <input
                    type="number"
                    value={formState.outward_cgst}
                    onChange={(e) => handleFieldChange("outward_cgst", e.target.value)}
                    className="w-full border border-slate-200 rounded p-1.5 font-mono input-focus"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-400 font-bold uppercase block mb-1">SGST Liability (₹)</label>
                  <input
                    type="number"
                    value={formState.outward_sgst}
                    onChange={(e) => handleFieldChange("outward_sgst", e.target.value)}
                    className="w-full border border-slate-200 rounded p-1.5 font-mono input-focus"
                  />
                </div>
              </div>
            </div>

            {/* Table 4 Eligible ITC */}
            <div className="border border-slate-150 rounded-lg p-3 bg-slate-50/50 space-y-3 shadow-sm">
              <h4 className="text-xs font-bold text-slate-700 border-b border-slate-200 pb-1.5">
                Table 4: Details of Input Tax Credit (ITC)
              </h4>

              {/* 4(A)(5) */}
              <div className="space-y-1.5">
                <span className="text-[11px] font-bold text-slate-500">4(A)(5) - Gross ITC Available (Auto-Populated)</span>
                <div className="grid grid-cols-3 gap-3 text-[11px] font-mono">
                  <div className="bg-white border p-2 rounded">
                    <span className="block text-[9px] font-sans text-slate-400 font-semibold mb-0.5">IGST</span>
                    <span className="font-bold text-slate-700">₹{formState.eligible_igst.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="bg-white border p-2 rounded">
                    <span className="block text-[9px] font-sans text-slate-400 font-semibold mb-0.5">CGST</span>
                    <span className="font-bold text-slate-700">₹{formState.eligible_cgst.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="bg-white border p-2 rounded">
                    <span className="block text-[9px] font-sans text-slate-400 font-semibold mb-0.5">SGST</span>
                    <span className="font-bold text-slate-700">₹{formState.eligible_sgst.toLocaleString('en-IN')}</span>
                  </div>
                </div>
              </div>

              {/* 4(B)(1) */}
              <div className="space-y-1.5 pt-1">
                <span className="text-[11px] font-bold text-slate-500">4(B)(1) - ITC Reversed (Rule 42/43 / Ineligible)</span>
                <div className="grid grid-cols-3 gap-3 text-xs">
                  <div>
                    <label className="text-[9px] text-slate-400 font-bold uppercase block mb-1">Reverse IGST</label>
                    <input
                      type="number"
                      value={formState.reversed_igst}
                      onChange={(e) => handleFieldChange("reversed_igst", e.target.value)}
                      className="w-full border border-slate-200 rounded p-1.5 font-mono input-focus"
                    />
                  </div>
                  <div>
                    <label className="text-[9px] text-slate-400 font-bold uppercase block mb-1">Reverse Central</label>
                    <input
                      type="number"
                      value={formState.reversed_cgst}
                      onChange={(e) => handleFieldChange("reversed_cgst", e.target.value)}
                      className="w-full border border-slate-200 rounded p-1.5 font-mono input-focus"
                    />
                  </div>
                  <div>
                    <label className="text-[9px] text-slate-400 font-bold uppercase block mb-1">Reverse State</label>
                    <input
                      type="number"
                      value={formState.reversed_sgst}
                      onChange={(e) => handleFieldChange("reversed_sgst", e.target.value)}
                      className="w-full border border-slate-200 rounded p-1.5 font-mono input-focus"
                    />
                  </div>
                </div>
              </div>

              {/* 4(D)(1) */}
              <div className="space-y-1.5 pt-1.5">
                <span className="text-[11px] font-bold text-slate-500">4(D)(1) - Ineligible ITC (Section 17(5) Blocked Credits)</span>
                <div className="grid grid-cols-3 gap-3 text-[11px] font-mono">
                  <div className="bg-white border p-2 rounded">
                    <span className="block text-[9px] font-sans text-slate-400 font-semibold mb-0.5">IGST</span>
                    <span className="font-bold text-slate-700">₹{formState.blocked_igst.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="bg-white border p-2 rounded">
                    <span className="block text-[9px] font-sans text-slate-400 font-semibold mb-0.5">CGST</span>
                    <span className="font-bold text-slate-700">₹{formState.blocked_cgst.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="bg-white border p-2 rounded">
                    <span className="block text-[9px] font-sans text-slate-400 font-semibold mb-0.5">SGST</span>
                    <span className="font-bold text-slate-700">₹{formState.blocked_sgst.toLocaleString('en-IN')}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Table 5 Inward Nil Supplies */}
            <div className="border border-slate-150 rounded-lg p-3 bg-slate-50/50 space-y-3 shadow-sm">
              <h4 className="text-xs font-bold text-slate-700 border-b border-slate-200 pb-1.5">
                Table 5: Inward supplies (Nil-rated, exempt, non-GST supplies)
              </h4>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="text-[10px] text-slate-400 font-bold uppercase block mb-1">Inter-State supplies (₹)</label>
                  <input
                    type="number"
                    value={formState.exempt_interstate}
                    onChange={(e) => handleFieldChange("exempt_interstate", e.target.value)}
                    className="w-full border border-slate-200 rounded p-1.5 font-mono input-focus"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-400 font-bold uppercase block mb-1">Intra-State supplies (₹)</label>
                  <input
                    type="number"
                    value={formState.exempt_intrastate}
                    onChange={(e) => handleFieldChange("exempt_intrastate", e.target.value)}
                    className="w-full border border-slate-200 rounded p-1.5 font-mono input-focus"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Download buttons bar */}
          <div className="pt-4 border-t border-slate-100 flex flex-wrap gap-2.5 justify-end">
            <button
              onClick={downloadJson}
              className="px-4 py-2 bg-slate-800 text-white hover:bg-slate-900 text-xs font-bold rounded-lg shadow flex items-center space-x-1.5 transition-all active:scale-97"
            >
              <FileJson className="h-4 w-4 text-amber-400" />
              <span>Download Portal JSON</span>
            </button>
            <button
              onClick={downloadExcel}
              className="px-4 py-2 bg-gst-green text-white hover:bg-emerald-800 text-xs font-bold rounded-lg shadow flex items-center space-x-1.5 transition-all active:scale-97"
            >
              <FileSpreadsheet className="h-4 w-4" />
              <span>Download Excel Draft</span>
            </button>
          </div>
        </div>

        {/* Right column: Interactive JSON Preview */}
        <div className="lg:col-span-5 border border-slate-200 rounded-xl bg-slate-900 text-slate-300 p-4 shadow-sm flex flex-col min-h-[500px]">
          <div className="border-b border-slate-800 pb-2 mb-3 flex items-center justify-between">
            <span className="text-[10px] uppercase font-mono tracking-wider font-bold text-slate-400">Live JSON Schema Preview</span>
            <span className="px-2 py-0.5 text-[9px] font-mono font-bold bg-slate-850 rounded text-slate-400">GSTN offline format</span>
          </div>
          <div className="flex-1 font-mono text-[10.5px] leading-relaxed overflow-y-auto bg-slate-950 p-3.5 rounded border border-slate-800/80">
            <pre className="text-emerald-400 leading-normal select-all">
              {JSON.stringify(getDynamicJson(), null, 2)}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
