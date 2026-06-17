import React, { useState } from "react";
import { CheckCircle2, XCircle, AlertTriangle, ChevronDown, ChevronUp, ExternalLink, ArrowRight } from "lucide-react";

export default function ITC({
  itcResponse,
  onNextStep
}) {
  const [expandedRow, setExpandedRow] = useState(null);

  if (!itcResponse) {
    return (
      <div className="flex flex-col items-center justify-center py-20 bg-white border border-slate-200 rounded-xl shadow-sm space-y-3">
        <AlertTriangle className="h-12 w-12 text-slate-300" />
        <p className="text-sm font-semibold text-slate-500">Run reconciliation first to calculate ITC credit limits.</p>
      </div>
    );
  }

  const { items, summary } = itcResponse;

  const toggleExpandRow = (idx) => {
    setExpandedRow(expandedRow === idx ? null : idx);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Warning banner */}
      {summary.total_at_risk_itc > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-start space-x-3 text-slate-800 shadow-sm animate-pulse">
          <AlertTriangle className="h-5 w-5 text-gst-amber shrink-0 mt-0.5" />
          <div className="text-xs">
            <h4 className="font-bold text-slate-900">Warning: Actionable ITC at Risk</h4>
            <p className="font-medium text-slate-600 mt-0.5 leading-relaxed">
              ₹{summary.total_at_risk_itc.toLocaleString('en-IN', { minimumFractionDigits: 2 })} ITC cannot be claimed in your current GSTR-3B draft return. These credits are blocked per Section 16(2)(c) because the suppliers have not filed their GSTR-1/IFF statements.
            </p>
          </div>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1 */}
        <div className="bg-white border border-slate-200 p-4.5 rounded-xl shadow-sm flex flex-col justify-between space-y-3">
          <span className="text-[10px] text-slate-400 font-bold font-mono uppercase tracking-wider">Gross ITC Available</span>
          <div>
            <p className="text-xl font-bold font-mono text-slate-800">
              ₹{summary.total_gross_itc.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </p>
            <p className="text-[10px] text-slate-400 font-sans mt-0.5">Total GST in purchases</p>
          </div>
        </div>

        {/* Card 2 */}
        <div className="bg-white border border-slate-200 p-4.5 rounded-xl shadow-sm flex flex-col justify-between space-y-3 border-l-4 border-l-gst-green">
          <span className="text-[10px] text-slate-400 font-bold font-mono uppercase tracking-wider">Eligible ITC Claim</span>
          <div>
            <p className="text-xl font-bold font-mono text-gst-green">
              ₹{summary.total_eligible_itc.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </p>
            <p className="text-[10px] text-slate-400 font-sans mt-0.5">Ready to file in Table 4(A)(5)</p>
          </div>
        </div>

        {/* Card 3 */}
        <div className="bg-white border border-slate-200 p-4.5 rounded-xl shadow-sm flex flex-col justify-between space-y-3 border-l-4 border-l-gst-red">
          <span className="text-[10px] text-slate-400 font-bold font-mono uppercase tracking-wider">Blocked Credits (17(5))</span>
          <div>
            <p className="text-xl font-bold font-mono text-gst-red">
              ₹{summary.total_blocked_itc.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </p>
            <p className="text-[10px] text-slate-400 font-sans mt-0.5">To be reversed under 4(D)(1)</p>
          </div>
        </div>

        {/* Card 4 */}
        <div className="bg-white border border-slate-200 p-4.5 rounded-xl shadow-sm flex flex-col justify-between space-y-3 border-l-4 border-l-gst-amber">
          <span className="text-[10px] text-slate-400 font-bold font-mono uppercase tracking-wider">At Risk (Unfiled)</span>
          <div>
            <p className="text-xl font-bold font-mono text-gst-amber">
              ₹{summary.total_at_risk_itc.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </p>
            <p className="text-[10px] text-slate-400 font-sans mt-0.5">Contact supplier to release</p>
          </div>
        </div>
      </div>

      {/* Tax splits */}
      <div className="bg-gst-surface border border-slate-200 rounded-xl p-5 shadow-sm">
        <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4">Input Credit Account Balances</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 divide-y md:divide-y-0 md:divide-x divide-slate-150">
          {/* IGST */}
          <div className="space-y-3 pb-3 md:pb-0">
            <span className="text-xs font-bold text-slate-700">Integrated Tax (IGST)</span>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <span className="text-[10px] text-slate-400 font-medium">Eligible Credit:</span>
                <p className="text-sm font-bold font-mono text-gst-green">₹{summary.igst_eligible.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</p>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 font-medium">Blocked Credit:</span>
                <p className="text-sm font-bold font-mono text-gst-red">₹{summary.blocked_igst.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</p>
              </div>
            </div>
          </div>

          {/* CGST */}
          <div className="space-y-3 pt-3 md:pt-0 md:pl-6 pb-3 md:pb-0">
            <span className="text-xs font-bold text-slate-700">Central Tax (CGST)</span>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <span className="text-[10px] text-slate-400 font-medium">Eligible Credit:</span>
                <p className="text-sm font-bold font-mono text-gst-green">₹{summary.cgst_eligible.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</p>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 font-medium">Blocked Credit:</span>
                <p className="text-sm font-bold font-mono text-gst-red">₹{summary.blocked_cgst.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</p>
              </div>
            </div>
          </div>

          {/* SGST */}
          <div className="space-y-3 pt-3 md:pt-0 md:pl-6">
            <span className="text-xs font-bold text-slate-700">State / UT Tax (SGST)</span>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <span className="text-[10px] text-slate-400 font-medium">Eligible Credit:</span>
                <p className="text-sm font-bold font-mono text-gst-green">₹{summary.sgst_eligible.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</p>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 font-medium">Blocked Credit:</span>
                <p className="text-sm font-bold font-mono text-gst-red">₹{summary.blocked_sgst.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Blocked Credits Explanation Panel (expandable) */}
      <div className="bg-gst-surface border border-slate-200 rounded-xl p-5 shadow-sm space-y-3">
        <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Section 17(5) Credit Blocks & circulars</h3>
        <div className="divide-y divide-slate-100">
          <div className="py-2.5 flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-700 w-1/3">Motor Vehicles (8703, 8704, 8705)</span>
            <span className="text-slate-500 w-1/2">Ineligible unless used for passenger transport, driving schools, or further resale.</span>
            <a href="https://cbic-gst.gov.in" target="_blank" rel="noopener noreferrer" className="text-gst-navy font-bold flex items-center space-x-0.5 hover:underline shrink-0 font-sans">
              <span>Sec 17(5)(a)</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
          <div className="py-2.5 flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-700 w-1/3">Food & Beverages (2201, 2202, 2203)</span>
            <span className="text-slate-500 w-1/2">Blocked for employee self-use. Eligible only for outward supply sub-contracting.</span>
            <a href="https://cbic-gst.gov.in" target="_blank" rel="noopener noreferrer" className="text-gst-navy font-bold flex items-center space-x-0.5 hover:underline shrink-0 font-sans">
              <span>Sec 17(5)(b)(i)</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
          <div className="py-2.5 flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-700 w-1/3">Club Memberships (9996)</span>
            <span className="text-slate-500 w-1/2">Gym, sports, or country club membership expenses for employees are fully blocked.</span>
            <a href="https://cbic-gst.gov.in" target="_blank" rel="noopener noreferrer" className="text-gst-navy font-bold flex items-center space-x-0.5 hover:underline shrink-0 font-sans">
              <span>Sec 17(5)(b)(ii)</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
      </div>

      {/* Invoices List Eligibility Checklist */}
      <div className="bg-gst-surface border border-slate-200 rounded-xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[11px] font-mono">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-sans text-left">
              <tr>
                <th className="p-3 font-bold text-[10px] uppercase w-[60px]">Eligible</th>
                <th className="p-3 font-bold text-[10px] uppercase w-[100px]">Invoice</th>
                <th className="p-3 font-bold text-[10px] uppercase w-[160px]">Supplier Details</th>
                <th className="p-3 font-bold text-[10px] uppercase w-[80px]">HSN/SAC</th>
                <th className="p-3 font-bold text-[10px] uppercase text-right w-[110px]">Taxable</th>
                <th className="p-3 font-bold text-[10px] uppercase text-right w-[110px]">IGST/CGST/SGST</th>
                <th className="p-3 font-bold text-[10px] uppercase w-[220px]">Eligibility Reason</th>
                <th className="p-3 text-center w-[50px]">Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {items.map((item, idx) => (
                <React.Fragment key={idx}>
                  <tr className="hover:bg-slate-50/50">
                    {/* Eligibility Icon */}
                    <td className="p-3 text-center">
                      {item.eligible ? (
                        <CheckCircle2 className="h-5 w-5 text-gst-green mx-auto" />
                      ) : (
                        <XCircle className="h-5 w-5 text-gst-red mx-auto" />
                      )}
                    </td>

                    {/* Invoice Num / Date */}
                    <td className="p-3 font-bold text-slate-800">
                      <div>#{item.invoice_number}</div>
                      <div className="text-[9px] text-slate-400 font-normal mt-0.5">{item.invoice_date}</div>
                    </td>

                    {/* Supplier */}
                    <td className="p-3">
                      <div className="font-sans font-bold text-slate-800 truncate max-w-[150px]">{item.supplier_name}</div>
                      <div className="text-[9px] text-slate-400 font-mono mt-0.5">{item.supplier_gstin}</div>
                    </td>

                    {/* HSN */}
                    <td className="p-3 font-semibold text-slate-700">{item.hsn_sac}</td>

                    {/* Taxable Amount */}
                    <td className="p-3 text-right font-semibold text-slate-700">
                      ₹{item.taxable_amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>

                    {/* Taxes Split details */}
                    <td className="p-3 text-right">
                      {item.igst > 0 ? (
                        <div>
                          <span className="font-semibold text-slate-750">₹{item.igst.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                          <span className="text-[9px] text-slate-400 block font-sans">IGST</span>
                        </div>
                      ) : (
                        <div>
                          <span className="font-semibold text-slate-750">₹{(item.cgst + item.sgst).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                          <span className="text-[9px] text-slate-400 block font-sans">C:₹{item.cgst.toLocaleString('en-IN')} | S:₹{item.sgst.toLocaleString('en-IN')}</span>
                        </div>
                      )}
                    </td>

                    {/* Reason */}
                    <td className={`p-3 font-sans text-xs font-semibold ${item.eligible ? "text-gst-green" : "text-gst-red"}`}>
                      {item.reason}
                    </td>

                    {/* Expand Details Trigger */}
                    <td className="p-3 text-center">
                      <button
                        onClick={() => toggleExpandRow(idx)}
                        className="p-1 rounded text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                      >
                        {expandedRow === idx ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                      </button>
                    </td>
                  </tr>

                  {/* Expanded circular detail row */}
                  {expandedRow === idx && (
                    <tr className="bg-slate-50/50">
                      <td colSpan="8" className="p-3.5 border-t border-slate-150 text-xs text-slate-600 leading-relaxed font-sans">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div>
                            <span className="font-bold text-slate-400 text-[10px] uppercase font-mono">Department Audit Guidance:</span>
                            <p className="mt-1 font-medium text-slate-750">
                              {item.eligible 
                                ? "This credit is fully reconciled and complies with Section 16(2)(c) criteria. Retain this transaction invoice copy for future GSTR-9 audits."
                                : `This transaction represents blocked credit under Section 17(5). Do not claim this ITC. In case of verification, this transaction code HSN ${item.hsn_sac} is directly auditable.`
                              }
                            </p>
                          </div>
                          <div>
                            <span className="font-bold text-slate-400 text-[10px] uppercase font-mono">Filing Checklist:</span>
                            <ul className="list-disc pl-4 mt-1 font-medium space-y-0.5">
                              <li>Inward goods/services received: <strong>Yes</strong></li>
                              <li>Payment made within 180 days: <strong>Yes</strong></li>
                              <li>Supplier filed GSTR-1 return: <strong>{item.reason.includes("GSTR-2B") ? "No" : "Yes"}</strong></li>
                            </ul>
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              ))}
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
          <span>Generate GSTR-3B Return Draft</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
