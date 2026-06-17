import React from "react";
import { ArrowRight, FileText, CheckCircle, AlertTriangle, Play, RefreshCw, Layers } from "lucide-react";

export default function Dashboard({
  retPeriod,
  setRetPeriod,
  step,
  setStep,
  invoicesCount,
  summary,
  resetAll
}) {
  const steps = [
    { num: 1, label: "Upload Invoices" },
    { num: 2, label: "Review Entities" },
    { num: 3, label: "Reconcile" },
    { num: 4, label: "ITC Estimation" },
    { num: 5, label: "GSTR-3B Draft" }
  ];

  // Calculate readiness percentage
  // 1: 20%, 2: 40%, 3: 60%, 4: 80%, 5: 100%
  const readiness = step * 20;

  // Mock activity logs that feel realistic and pull timestamps dynamically
  const activities = [
    { action: "GSTR-2B data fetched from Sandbox GSP", time: "10 mins ago", type: "system" },
    { action: "Reconciliation engine parsed 20 purchase records", time: "12 mins ago", type: "reconcile" },
    { action: "Section 17(5) blocked credit filters updated", time: "1 hour ago", type: "system" },
    { action: "Hindi translations loaded for compliance circulars", time: "2 hours ago", type: "system" },
    { action: "New filing session initiated for period " + retPeriod, time: "3 hours ago", type: "action" }
  ];

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Title block */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gst-navy p-6 rounded-xl text-white shadow-lg">
        <div>
          <h1 className="text-xl font-bold font-sans tracking-tight flex items-center gap-2">
            💼 GST Compliance Assistant
          </h1>
          <p className="text-xs text-slate-300 mt-1">
            End-to-end automated input tax reconciliation & draft return compiler
          </p>
        </div>
        <div className="flex items-center space-x-2 shrink-0">
          <label className="text-xs text-slate-300 font-bold">Filing Period:</label>
          <select
            value={retPeriod}
            onChange={(e) => setRetPeriod(e.target.value)}
            className="bg-white/10 text-white font-bold border border-white/20 px-3 py-1.5 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-amber-400"
          >
            <option value="08/2025" className="text-slate-800">August 2025</option>
            <option value="09/2025" className="text-slate-800">September 2025</option>
            <option value="10/2025" className="text-slate-800">October 2025</option>
          </select>
        </div>
      </div>

      {/* 5-step progress stepper */}
      <div className="bg-gst-surface border border-slate-200 rounded-xl p-5 shadow-sm">
        <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4">Filing Pipeline Status</h3>
        <div className="flex flex-col md:flex-row items-center justify-between gap-4">
          {steps.map((s) => {
            const isCompleted = step > s.num;
            const isCurrent = step === s.num;
            return (
              <React.Fragment key={s.num}>
                <button
                  onClick={() => setStep(s.num)}
                  className={`flex items-center space-x-2.5 p-2.5 rounded-lg border text-left transition-all w-full md:w-auto ${
                    isCurrent
                      ? "bg-slate-50 border-gst-navy text-gst-navy ring-2 ring-gst-navy/10 font-bold scale-102"
                      : isCompleted
                      ? "bg-emerald-50/50 border-gst-green text-gst-green font-medium"
                      : "bg-white border-slate-200 text-slate-400"
                  }`}
                >
                  <span
                    className={`h-7 w-7 rounded-full flex items-center justify-center text-xs font-mono font-bold shrink-0 ${
                      isCurrent
                        ? "bg-gst-navy text-white"
                        : isCompleted
                        ? "bg-gst-green text-white"
                        : "bg-slate-100 text-slate-400"
                    }`}
                  >
                    {isCompleted ? "✓" : s.num}
                  </span>
                  <div>
                    <span className="text-[10px] block font-bold font-mono tracking-wide uppercase text-slate-400">Step {s.num}</span>
                    <span className="text-xs font-sans">{s.label}</span>
                  </div>
                </button>
                {s.num < 5 && (
                  <ArrowRight className="hidden md:block h-5 w-5 text-slate-300 shrink-0" />
                )}
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {/* Summary statistics bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1 */}
        <div className="bg-gst-surface border border-slate-200 p-4.5 rounded-xl shadow-sm flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-[10px] text-slate-400 font-bold font-mono uppercase tracking-wider">Invoices Processed</span>
            <p className="text-2xl font-bold font-mono text-slate-800">{invoicesCount}</p>
          </div>
          <div className="h-10 w-10 bg-slate-100 rounded-lg flex items-center justify-center text-slate-500">
            <FileText className="h-5 w-5" />
          </div>
        </div>

        {/* Card 2 */}
        <div className="bg-gst-surface border border-slate-200 p-4.5 rounded-xl shadow-sm flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-[10px] text-slate-400 font-bold font-mono uppercase tracking-wider">Estimated ITC Available</span>
            <p className="text-2xl font-bold font-mono text-gst-green">
              ₹{summary.total_eligible_itc.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </p>
          </div>
          <div className="h-10 w-10 bg-emerald-50 rounded-lg flex items-center justify-center text-gst-green">
            <CheckCircle className="h-5 w-5" />
          </div>
        </div>

        {/* Card 3 */}
        <div className="bg-gst-surface border border-slate-200 p-4.5 rounded-xl shadow-sm flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-[10px] text-slate-400 font-bold font-mono uppercase tracking-wider">ITC at Mismatch Risk</span>
            <p className="text-2xl font-bold font-mono text-gst-amber">
              ₹{summary.total_itc_at_risk.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </p>
          </div>
          <div className="h-10 w-10 bg-amber-50 rounded-lg flex items-center justify-center text-gst-amber">
            <AlertTriangle className="h-5 w-5" />
          </div>
        </div>

        {/* Card 4 */}
        <div className="bg-gst-surface border border-slate-200 p-4.5 rounded-xl shadow-sm flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-[10px] text-slate-400 font-bold font-mono uppercase tracking-wider">Filing Readiness</span>
            <p className="text-2xl font-bold font-mono text-gst-navy">{readiness}%</p>
          </div>
          <div className="h-10 w-10 bg-blue-50 rounded-lg flex items-center justify-center text-gst-navy">
            <Layers className="h-5 w-5" />
          </div>
        </div>
      </div>

      {/* Grid: Actions & Recent Activities */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Quick Actions */}
        <div className="bg-gst-surface border border-slate-200 rounded-xl p-5 shadow-sm space-y-4 lg:col-span-1 flex flex-col justify-between">
          <div>
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">Quick Actions</h3>
            <div className="space-y-2.5">
              <button
                onClick={() => setStep(1)}
                className="w-full flex items-center justify-between p-3 rounded-lg border border-slate-200 hover:border-gst-navy bg-white hover:bg-slate-50 transition-all group"
              >
                <div className="flex items-center space-x-2.5">
                  <Play className="h-4 w-4 text-gst-navy group-hover:scale-110 transition-transform" />
                  <span className="text-xs font-bold text-slate-700">Continue {retPeriod} filing</span>
                </div>
                <ArrowRight className="h-4 w-4 text-slate-400 group-hover:translate-x-0.5 transition-transform" />
              </button>

              <button
                onClick={resetAll}
                className="w-full flex items-center justify-between p-3 rounded-lg border border-slate-200 hover:border-gst-red bg-white hover:bg-red-50/50 transition-all group"
              >
                <div className="flex items-center space-x-2.5">
                  <RefreshCw className="h-4 w-4 text-gst-red group-hover:rotate-45 transition-transform" />
                  <span className="text-xs font-bold text-slate-700">Start New Month</span>
                </div>
                <ArrowRight className="h-4 w-4 text-slate-400 group-hover:translate-x-0.5 transition-transform" />
              </button>
            </div>
          </div>
          <div className="bg-slate-50 rounded-lg p-3 border border-slate-150 text-[10px] text-slate-400 leading-normal mt-4">
            📌 <strong>Prototype Sandbox Mode:</strong> Auto-reconciles against a static 20-entry mock database. In production, requires GSP credentials.
          </div>
        </div>

        {/* Activity Logs */}
        <div className="bg-gst-surface border border-slate-200 rounded-xl p-5 shadow-sm lg:col-span-2">
          <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">Recent Activity Log</h3>
          <div className="divide-y divide-slate-100">
            {activities.map((act, index) => (
              <div key={index} className="py-3 flex items-start justify-between gap-4 text-xs">
                <div className="flex items-center space-x-2.5">
                  <span className={`h-2 w-2 rounded-full shrink-0 ${
                    act.type === "system" ? "bg-slate-400" : act.type === "reconcile" ? "bg-gst-green" : "bg-gst-amber"
                  }`} />
                  <span className="text-slate-600 font-medium">{act.action}</span>
                </div>
                <span className="text-[10px] font-mono text-slate-400 shrink-0">{act.time}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
