import React, { useState, useEffect } from "react";
import { Bell, X, CheckCircle2, AlertTriangle, AlertOctagon, HelpCircle } from "lucide-react";

export default function MismatchAlerts({ reconciliationResults = [], itcItems = [], retPeriod }) {
  const [isOpen, setIsOpen] = useState(false);
  const [isHindi, setIsHindi] = useState(false);
  const [acknowledgedIds, setAcknowledgedIds] = useState(() => {
    const saved = localStorage.getItem("acknowledged_alerts");
    return saved ? JSON.parse(saved) : [];
  });

  const [alerts, setAlerts] = useState([]);

  useEffect(() => {
    const newAlerts = [];

    // 1. Process GSTR-2B mismatches from reconciliation results
    reconciliationResults.forEach((res, idx) => {
      const id = `recon-${res.supplier_gstin}-${res.invoice_number}-${idx}`;
      const tax = res.cgst + res.sgst + res.igst;
      
      if (res.status === "NOT_FOUND") {
        newAlerts.push({
          id,
          severity: "high",
          title: {
            en: "Supplier hasn't filed GSTR-1 yet",
            hi: "आपूर्तिकर्ता ने अभी तक GSTR-1 दाखिल नहीं किया है"
          },
          detail: {
            en: `GSTIN ${res.supplier_gstin} (${res.supplier_name}) — Invoice #${res.invoice_number} — ₹${tax.toLocaleString('en-IN')} tax at risk`,
            hi: `GSTIN ${res.supplier_gstin} (${res.supplier_name}) — चालान #${res.invoice_number} — ₹${tax.toLocaleString('en-IN')} का टैक्स जोखिम में`
          },
          fix: {
            en: `Contact your supplier and request GSTR-1 filing for ${retPeriod}`,
            hi: `अपने आपूर्तिकर्ता से संपर्क करें और ${retPeriod} के लिए GSTR-1 दाखिल करने का अनुरोध करें`
          },
          ref: "Ref: CBIC Circular 183/15/2022-GST"
        });
      } else if (res.status === "AMOUNT_MISMATCH") {
        newAlerts.push({
          id,
          severity: "medium",
          title: {
            en: "Invoice amount discrepancy",
            hi: "चालान राशि में विसंगति"
          },
          detail: {
            en: `GSTIN ${res.supplier_gstin} (${res.supplier_name}) — Invoice #${res.invoice_number} — Stated tax: ₹${tax.toLocaleString('en-IN')}`,
            hi: `GSTIN ${res.supplier_gstin} (${res.supplier_name}) — चालान #${res.invoice_number} — दर्ज टैक्स: ₹${tax.toLocaleString('en-IN')}`
          },
          fix: {
            en: "Contact supplier to verify taxable values and amend their filed return",
            hi: "करयोग्य मूल्यों को सत्यापित करने और उनके दाखिल रिटर्न में सुधार के लिए आपूर्तिकर्ता से संपर्क करें"
          },
          ref: "Ref: CBIC Circular 183/15/2022-GST"
        });
      } else if (res.status === "MISSED_INVOICE") {
        newAlerts.push({
          id,
          severity: "low",
          title: {
            en: "Unrecorded invoice found in GSTR-2B",
            hi: "GSTR-2B में बिना रिकॉर्ड किया गया चालान मिला"
          },
          detail: {
            en: `Supplier ${res.supplier_name} (${res.supplier_gstin}) filed Invoice #${res.invoice_number} — ₹${tax.toLocaleString('en-IN')} ITC claim opportunity`,
            hi: `आपूर्तिकर्ता ${res.supplier_name} (${res.supplier_gstin}) ने चालान #${res.invoice_number} दाखिल किया — ₹${tax.toLocaleString('en-IN')} ITC दावा करने का अवसर`
          },
          fix: {
            en: "Verify ledger logs and add this invoice to claim eligible ITC",
            hi: "खाता बही लॉग सत्यापित करें और पात्र ITC का दावा करने के लिए इस चालान को जोड़ें"
          },
          ref: "Ref: Section 16(2) of the CGST Act"
        });
      }
    });

    // 2. Process Blocked Credits from ITC calculations
    itcItems.forEach((item, idx) => {
      const id = `itc-block-${item.supplier_gstin}-${item.invoice_number}-${idx}`;
      if (!item.eligible && !item.reason.includes("GSTR-2B")) {
        newAlerts.push({
          id,
          severity: "high",
          title: {
            en: "Blocked ITC credit detected",
            hi: "अवरुद्ध ITC क्रेडिट का पता चला"
          },
          detail: {
            en: `Invoice #${item.invoice_number} from ${item.supplier_name} has HSN ${item.hsn_sac} — ₹${(item.cgst + item.sgst + item.igst).toLocaleString('en-IN')} ITC blocked`,
            hi: `चालान #${item.invoice_number} (${item.supplier_name}) में HSN ${item.hsn_sac} है — ₹${(item.cgst + item.sgst + item.igst).toLocaleString('en-IN')} का ITC अवरुद्ध`
          },
          fix: {
            en: "Claim must be reversed in Table 4(D)(1) of GSTR-3B return draft",
            hi: "दावे को GSTR-3B रिटर्न ड्राफ्ट के टेबल 4(D)(1) में उलटा (Reverse) जाना चाहिए"
          },
          ref: item.reason.includes("vehicle") ? "Ref: Section 17(5)(a) of CGST Act" : "Ref: Section 17(5) of CGST Act"
        });
      }
    });

    setAlerts(newAlerts);
  }, [reconciliationResults, itcItems, retPeriod]);

  const acknowledgeAlert = (id) => {
    const updated = [...acknowledgedIds, id];
    setAcknowledgedIds(updated);
    localStorage.setItem("acknowledged_alerts", JSON.stringify(updated));
  };

  const activeAlerts = alerts.filter(a => !acknowledgedIds.includes(a.id));
  const ackCount = acknowledgedIds.length;

  return (
    <>
      {/* Drawer Trigger Button (Floating Bell Icon) */}
      <button
        onClick={() => setIsOpen(true)}
        className="fixed bottom-20 right-6 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-gst-navy text-white shadow-xl hover:bg-slate-800 hover:scale-105 active:scale-95 transition-all"
        title="View Mismatch & Compliance Alerts"
      >
        <Bell className="h-6 w-6" />
        {activeAlerts.length > 0 && (
          <span className="absolute -top-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full bg-gst-red text-[11px] font-bold text-white border-2 border-white animate-pulse">
            {activeAlerts.length}
          </span>
        )}
      </button>

      {/* Drawer Overlay */}
      {isOpen && (
        <div 
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm transition-opacity duration-300"
          onClick={() => setIsOpen(false)}
        />
      )}

      {/* Drawer Content */}
      <div
        className={`fixed top-0 right-0 z-50 h-full w-[450px] max-w-full bg-gst-surface shadow-2xl transition-transform duration-300 ease-in-out transform border-l border-slate-200 flex flex-col ${
          isOpen ? "translate-x-0" : "translate-x-full"
        }`}
      >
        {/* Drawer Header */}
        <div className="flex items-center justify-between border-b border-slate-100 p-4 bg-gst-navy text-white">
          <div className="flex items-center space-x-2">
            <Bell className="h-5 w-5 text-amber-400" />
            <h2 className="text-lg font-bold tracking-tight">Compliance & Mismatch Alerts</h2>
          </div>
          <div className="flex items-center space-x-2">
            {/* Hindi Toggle */}
            <button
              onClick={() => setIsHindi(!isHindi)}
              className="px-2.5 py-1 text-xs font-semibold rounded bg-white/20 text-white hover:bg-white/30 border border-white/30 transition-colors"
            >
              {isHindi ? "English" : "हिन्दी"}
            </button>
            <button
              onClick={() => setIsOpen(false)}
              className="rounded p-1 text-white hover:bg-white/20 transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {activeAlerts.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 text-slate-400 text-center space-y-2">
              <CheckCircle2 className="h-12 w-12 text-gst-green" />
              <p className="font-semibold text-slate-600">All clear! No pending mismatches.</p>
              <p className="text-xs">Any GSTR-2B filing alerts or credit blocks will appear here.</p>
            </div>
          ) : (
            activeAlerts.map((alert) => (
              <div
                key={alert.id}
                className={`p-3.5 rounded-lg border flex flex-col space-y-2.5 transition-all duration-200 relative ${
                  alert.severity === "high" 
                    ? "bg-red-50 border-red-200 hover:border-red-300" 
                    : alert.severity === "medium" 
                    ? "bg-amber-50 border-amber-200 hover:border-amber-300"
                    : "bg-emerald-50 border-emerald-200 hover:border-emerald-300"
                }`}
              >
                {/* Acknowledge Button */}
                <button
                  onClick={() => acknowledgeAlert(alert.id)}
                  className="absolute top-3 right-3 text-slate-400 hover:text-slate-600 rounded-full p-1"
                  title="Acknowledge & Mute Alert"
                >
                  <X className="h-4.5 w-4.5" />
                </button>

                {/* Title & Icon */}
                <div className="flex items-center space-x-2 pr-6">
                  {alert.severity === "high" && <AlertOctagon className="h-5 w-5 text-gst-red shrink-0" />}
                  {alert.severity === "medium" && <AlertTriangle className="h-5 w-5 text-gst-amber shrink-0" />}
                  {alert.severity === "low" && <CheckCircle2 className="h-5 w-5 text-gst-green shrink-0" />}
                  <span className="font-bold text-sm text-slate-800">
                    {isHindi ? alert.title.hi : alert.title.en}
                  </span>
                </div>

                {/* Details */}
                <p className="text-xs text-slate-600 leading-relaxed font-medium">
                  {isHindi ? alert.detail.hi : alert.detail.en}
                </p>

                {/* Direct Actionable Fix */}
                <div className="text-xs bg-white/70 p-2 rounded border border-slate-100 flex flex-col space-y-1">
                  <span className="font-bold text-[10px] uppercase tracking-wider text-slate-400">
                    {isHindi ? "सुझाव / ACTIONABLE FIX" : "ACTIONABLE FIX"}
                  </span>
                  <span className="text-slate-700 font-medium leading-relaxed">
                    {isHindi ? alert.fix.hi : alert.fix.en}
                  </span>
                </div>

                {/* CBIC Reference */}
                <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono">
                  <span>{alert.ref}</span>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Drawer Footer */}
        {ackCount > 0 && (
          <div className="p-3 bg-slate-50 border-t border-slate-200 text-center text-xs text-slate-400">
            <span>Acknowledged {ackCount} alerts this filing session. </span>
            <button
              onClick={() => {
                setAcknowledgedIds([]);
                localStorage.removeItem("acknowledged_alerts");
              }}
              className="text-gst-navy font-semibold hover:underline"
            >
              Reset All
            </button>
          </div>
        )}
      </div>
    </>
  );
}
