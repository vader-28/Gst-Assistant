import React, { useState } from "react";
import { CheckCircle2, AlertTriangle, AlertOctagon, HelpCircle, Download, ArrowRight, Mail } from "lucide-react";
import * as XLSX from "xlsx";
import ReminderModal from "../components/ReminderModal";

export default function Reconcile({
  retPeriod,
  reconciliationResponse,
  isLoading,
  onNextStep
}) {
  const [filter, setFilter] = useState("ALL");
  const [selectedChaser, setSelectedChaser] = useState(null);

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 bg-white border border-slate-200 rounded-xl shadow-sm space-y-3">
        <div className="h-8 w-8 border-4 border-gst-navy border-t-transparent rounded-full animate-spin"></div>
        <p className="text-xs text-slate-500 font-bold font-mono">Running GSTR-2B Reconciliation Engine...</p>
      </div>
    );
  }

  if (!reconciliationResponse) {
    return (
      <div className="flex flex-col items-center justify-center py-20 bg-white border border-slate-200 rounded-xl shadow-sm space-y-3">
        <AlertTriangle className="h-12 w-12 text-slate-300" />
        <p className="text-sm font-semibold text-slate-500">Run upload and review first to generate reconciliation data.</p>
      </div>
    );
  }

  const { results, matched_count, mismatched_count, missing_count, missed_in_register, total_itc_at_risk } = reconciliationResponse;

  // Filter items
  const filteredResults = results.filter((item) => {
    if (filter === "ALL") return true;
    if (filter === "MATCHED") return item.status === "MATCHED";
    if (filter === "MISMATCHED") return item.status === "AMOUNT_MISMATCH";
    if (filter === "MISSING") return item.status === "NOT_FOUND" || item.status === "MISSED_INVOICE";
    return true;
  });

  const exportToExcel = () => {
    // Flatten reconciliation results for Excel sheet output
    const rows = results.map((r) => ({
      "Match Status": r.status,
      "Supplier Name": r.supplier_name,
      "Supplier GSTIN": r.supplier_gstin,
      "Invoice Number": r.invoice_number,
      "Invoice Date": r.invoice_date,
      "Your Taxable (₹)": r.taxable_amount,
      "Your IGST (₹)": r.igst,
      "Your CGST (₹)": r.cgst,
      "Your SGST (₹)": r.sgst,
      "Your Total (₹)": r.total_amount,
      "GSTR-2B Taxable (₹)": r.gstr2b_record ? r.gstr2b_record.taxable_amount : 0.0,
      "GSTR-2B IGST (₹)": r.gstr2b_record ? r.gstr2b_record.igst : 0.0,
      "GSTR-2B CGST (₹)": r.gstr2b_record ? r.gstr2b_record.cgst : 0.0,
      "GSTR-2B SGST (₹)": r.gstr2b_record ? r.gstr2b_record.sgst : 0.0,
      "Filing Status": r.gstr2b_record ? r.gstr2b_record.filing_status : "N",
      "Mismatch Reason": r.reason
    }));

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Reconciliation");
    XLSX.writeFile(wb, `GSTR-2B_Reconciled_${retPeriod.replace("/", "_")}.xlsx`);
  };

  const getStatusBadgeClass = (status) => {
    switch (status) {
      case "MATCHED":
        return "bg-emerald-50 text-gst-green border-emerald-200";
      case "AMOUNT_MISMATCH":
        return "bg-amber-50 text-gst-amber border-amber-200";
      case "NOT_FOUND":
        return "bg-red-50 text-gst-red border-red-200";
      case "MISSED_INVOICE":
        return "bg-blue-50 text-sky-700 border-blue-200";
      default:
        return "bg-slate-50 text-slate-500 border-slate-200";
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case "MATCHED":
        return <CheckCircle2 className="h-4.5 w-4.5 text-gst-green shrink-0" />;
      case "AMOUNT_MISMATCH":
        return <AlertTriangle className="h-4.5 w-4.5 text-gst-amber shrink-0" />;
      case "NOT_FOUND":
        return <AlertOctagon className="h-4.5 w-4.5 text-gst-red shrink-0" />;
      case "MISSED_INVOICE":
        return <HelpCircle className="h-4.5 w-4.5 text-sky-600 shrink-0" />;
      default:
        return null;
    }
  };

  return (
    <div className="space-y-5 max-w-7xl mx-auto">
      {/* Header Stat Panel */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-bold text-gst-navy uppercase tracking-wider">Step 3 — GSTR-2B Reconciliation</h2>
          <p className="text-xl font-bold font-mono text-slate-800 mt-1">
            {matched_count} of {results.length - missed_in_register} invoices matched · 
            <span className="text-gst-red"> ₹{total_itc_at_risk.toLocaleString('en-IN', { minimumFractionDigits: 2 })} ITC at risk</span>
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={exportToExcel}
            className="px-4 py-2 border border-slate-200 text-slate-700 hover:bg-slate-50 rounded-lg text-xs font-bold flex items-center space-x-1.5 shadow-sm transition-all"
          >
            <Download className="h-4 w-4" />
            <span>Export to Excel</span>
          </button>
        </div>
      </div>

      {/* Tabs Filter Bar */}
      <div className="bg-slate-100 p-1 rounded-xl flex space-x-1 border border-slate-200/50 max-w-md shadow-inner">
        {[
          { key: "ALL", label: "All Records" },
          { key: "MATCHED", label: "Matched" },
          { key: "MISMATCHED", label: "Mismatched" },
          { key: "MISSING", label: "Missing / Missed" }
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setFilter(tab.key)}
            className={`flex-1 py-1.5 px-3 text-xs font-bold rounded-lg transition-all ${
              filter === tab.key
                ? "bg-white text-gst-navy shadow-sm"
                : "text-slate-500 hover:text-slate-700"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Reconciliation Table */}
      <div className="bg-gst-surface border border-slate-200 rounded-xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[11px] font-mono">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-sans text-left">
              <tr>
                <th className="p-3 font-bold text-[10px] uppercase w-[120px]">Filing Match</th>
                <th className="p-3 font-bold text-[10px] uppercase w-[100px]">Inv Details</th>
                <th className="p-3 font-bold text-[10px] uppercase w-[180px]">Supplier Name & GSTIN</th>
                <th className="p-3 font-bold text-[10px] uppercase text-right w-[150px]">Your Ledger (₹)</th>
                <th className="p-3 font-bold text-[10px] uppercase text-right w-[150px]">GSTR-2B Filed (₹)</th>
                <th className="p-3 font-bold text-[10px] uppercase w-[220px]">Status & Reason</th>
                <th className="p-3 text-center w-[70px]">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {filteredResults.length === 0 ? (
                <tr>
                  <td colSpan="7" className="p-10 text-center text-xs font-sans text-slate-400 font-semibold">
                    No records matched the selected filter.
                  </td>
                </tr>
              ) : (
                filteredResults.map((item, idx) => {
                  const itemTaxes = item.cgst + item.sgst + item.igst;
                  const itemFilingTaxes = item.gstr2b_record 
                    ? (item.gstr2b_record.cgst + item.gstr2b_record.sgst + item.gstr2b_record.igst) 
                    : 0.0;
                    
                  return (
                    <tr key={idx} className="hover:bg-slate-50/50">
                      {/* Match Status Cell */}
                      <td className="p-3">
                        <div className={`px-2 py-1 rounded border text-[9px] font-sans font-bold flex items-center space-x-1.5 ${getStatusBadgeClass(item.status)}`}>
                          {getStatusIcon(item.status)}
                          <span>{item.status}</span>
                        </div>
                      </td>

                      {/* Invoice Number / Date */}
                      <td className="p-3 font-semibold text-slate-800">
                        <div>#{item.invoice_number}</div>
                        <div className="text-[9px] text-slate-400 font-normal mt-0.5">{item.invoice_date}</div>
                      </td>

                      {/* Supplier */}
                      <td className="p-3">
                        <div className="font-sans font-bold text-slate-800 truncate max-w-[170px]">{item.supplier_name}</div>
                        <div className="text-[10px] text-slate-400 mt-0.5 font-mono">{item.supplier_gstin}</div>
                      </td>

                      {/* Our Ledger details */}
                      <td className="p-3 text-right text-slate-700">
                        {item.status === "MISSED_INVOICE" ? (
                          <span className="text-slate-400 italic font-sans text-[10px]">Unrecorded</span>
                        ) : (
                          <>
                            <div className="font-semibold">Tx: ₹{item.taxable_amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</div>
                            <div className="text-[9px] text-slate-400 mt-0.5">GST: ₹{itemTaxes.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</div>
                          </>
                        )}
                      </td>

                      {/* GSTR-2B details */}
                      <td className="p-3 text-right text-slate-700">
                        {item.status === "NOT_FOUND" ? (
                          <span className="text-gst-red font-semibold font-sans text-[10px]">Not Filed</span>
                        ) : (
                          <>
                            <div className="font-semibold">Tx: ₹{item.gstr2b_record.taxable_amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</div>
                            <div className="text-[9px] text-slate-400 mt-0.5">GST: ₹{itemFilingTaxes.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</div>
                          </>
                        )}
                      </td>

                      {/* Reason */}
                      <td className="p-3 text-slate-500 font-sans text-xs font-medium leading-normal">
                        {item.reason}
                      </td>

                      {/* Action trigger */}
                      <td className="p-3 text-center">
                        {item.status !== "MATCHED" && item.status !== "MISSED_INVOICE" ? (
                          <button
                            onClick={() => setSelectedChaser({
                              name: item.supplier_name,
                              invoice_number: item.invoice_number,
                              invoice_date: item.invoice_date,
                              amount: item.status === "AMOUNT_MISMATCH" 
                                ? Math.abs(item.taxable_amount - (item.gstr2b_record ? item.gstr2b_record.taxable_amount : 0))
                                : itemTaxes,
                              status: item.status
                            })}
                            className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:border-gst-navy hover:text-gst-navy hover:bg-slate-50 transition-colors flex items-center justify-center mx-auto"
                            title="Generate AI Chaser Message"
                          >
                            <Mail className="h-4 w-4 text-gst-navy" />
                          </button>
                        ) : (
                          <span className="text-slate-300">-</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Navigation */}
      <div className="flex justify-end pt-2">
        <button
          onClick={onNextStep}
          className="px-6 py-2.5 text-xs font-bold bg-gst-navy text-white hover:bg-slate-800 rounded-lg shadow-md transition-all flex items-center space-x-1 hover:translate-x-0.5"
        >
          <span>Claim ITC Credits</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>

      {/* Communication Modal */}
      {selectedChaser && (
        <ReminderModal
          isOpen={true}
          onClose={() => setSelectedChaser(null)}
          supplierName={selectedChaser.name}
          invoiceNumber={selectedChaser.invoice_number}
          invoiceDate={selectedChaser.invoice_date}
          amount={selectedChaser.amount}
          status={selectedChaser.status}
        />
      )}
    </div>
  );
}
