import React, { useState } from "react";
import Dashboard from "./pages/Dashboard";
import Upload from "./pages/Upload";
import Review from "./pages/Review";
import Reconcile from "./pages/Reconcile";
import ITC from "./pages/ITC";
import Draft from "./pages/Draft";
import MismatchAlerts from "./components/MismatchAlerts";
import CoPilotSidebar from "./components/CoPilotSidebar";
import { useOCRPipeline } from "./hooks/useOCRPipeline";
import { useGSTR2B } from "./hooks/useGSTR2B";
import { Check, Layers, AlertCircle, ArrowRight, LayoutDashboard, UploadCloud, Eye, FileSpreadsheet, Percent, FileText } from "lucide-react";

export default function App() {
  const [step, setStep] = useState(0); // 0 is Dashboard, 1-5 represent the steps
  
  // Custom pipeline state managers
  const {
    filesProgress,
    extractedInvoices,
    isProcessing,
    startPipeline,
    updateInvoice,
    setExtractedInvoices,
    resetPipeline
  } = useOCRPipeline();

  const {
    retPeriod,
    setRetPeriod,
    reconciliationResponse,
    itcResponse,
    gstr3bResponse,
    isLoading: isGstrLoading,
    error: gstrError,
    runReconciliation,
    compileGstr3b,
    resetRecon
  } = useGSTR2B();

  const resetAll = () => {
    resetPipeline();
    resetRecon();
    setStep(0);
  };

  const handleNextFromUpload = () => {
    setStep(2);
  };

  const handleNextFromReview = async () => {
    setStep(3);
    try {
      await runReconciliation(extractedInvoices);
    } catch (err) {
      console.error("Reconcile triggering error:", err);
    }
  };

  const handleNextFromReconcile = () => {
    setStep(4);
  };

  const handleNextFromItc = async () => {
    setStep(5);
    try {
      await compileGstr3b("27AABCU9603R1ZM"); // Default prototype user GSTIN
    } catch (err) {
      console.error("Draft generation triggering error:", err);
    }
  };

  const stepsList = [
    { num: 1, label: "Upload", icon: <UploadCloud className="h-4 w-4" /> },
    { num: 2, label: "Review", icon: <Eye className="h-4 w-4" /> },
    { num: 3, label: "Reconcile", icon: <FileSpreadsheet className="h-4 w-4" /> },
    { num: 4, label: "ITC", icon: <Percent className="h-4 w-4" /> },
    { num: 5, label: "GSTR-3B Draft", icon: <FileText className="h-4 w-4" /> }
  ];

  // Global summary values
  const totalEligibleItc = itcResponse ? itcResponse.summary.total_eligible_itc : (reconciliationResponse ? reconciliationResponse.total_eligible_itc : 0.0);
  const totalBlockedItc = itcResponse ? itcResponse.summary.total_blocked_itc : 0.0;
  const totalAtRiskItc = itcResponse ? itcResponse.summary.total_at_risk_itc : (reconciliationResponse ? reconciliationResponse.total_itc_at_risk : 0.0);

  const summary = {
    total_eligible_itc: totalEligibleItc,
    total_itc_at_risk: totalAtRiskItc
  };

  return (
    <div className="min-h-screen bg-gst-bg pb-24 flex flex-col font-sans">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 bg-gst-navy text-white shadow-md border-b border-white/5">
        <div className="max-w-7xl mx-auto px-4 h-15 flex items-center justify-between">
          <button 
            onClick={() => setStep(0)}
            className="flex items-center space-x-2.5 font-bold tracking-tight text-white hover:opacity-95 transition-opacity py-3.5"
          >
            <span className="text-xl">💼</span>
            <div>
              <span className="text-sm block">GST Compliance Assistant</span>
              <span className="text-[10px] text-slate-300 font-medium font-mono uppercase tracking-wide">Prototype v1.0 · Sandbox.co.in GSP</span>
            </div>
          </button>
          
          <div className="flex items-center space-x-4">
            <button
              onClick={() => setStep(0)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center space-x-1.5 ${
                step === 0 
                  ? "bg-white/15 text-white ring-1 ring-white/10" 
                  : "text-slate-200 hover:bg-white/5 hover:text-white"
              }`}
            >
              <LayoutDashboard className="h-4 w-4" />
              <span className="hidden sm:inline">Dashboard</span>
            </button>
            <div className="hidden md:flex bg-slate-900 border border-white/10 px-3 py-1 rounded text-[11px] font-mono text-slate-300 items-baseline space-x-1">
              <span className="text-slate-500">GSTIN:</span>
              <span className="font-bold text-white">27AABCU9603R1ZM</span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Page Body Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-6">
        {gstrError && (
          <div className="bg-red-50 border border-red-200 rounded-xl p-4 mb-4 flex items-start space-x-3 text-xs text-gst-red shadow-sm">
            <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
            <div>
              <h4 className="font-bold">Compliance Pipeline Error</h4>
              <p className="mt-0.5 font-medium">{gstrError}</p>
            </div>
          </div>
        )}

        {step === 0 && (
          <Dashboard
            retPeriod={retPeriod}
            setRetPeriod={setRetPeriod}
            step={Math.max(1, extractedInvoices.length > 0 ? (reconciliationResponse ? 4 : 2) : 1)}
            setStep={setStep}
            invoicesCount={extractedInvoices.length}
            summary={summary}
            resetAll={resetAll}
          />
        )}

        {step === 1 && (
          <Upload
            filesProgress={filesProgress}
            isProcessing={isProcessing}
            startPipeline={startPipeline}
            setExtractedInvoices={setExtractedInvoices}
            onNextStep={handleNextFromUpload}
          />
        )}

        {step === 2 && (
          <Review
            extractedInvoices={extractedInvoices}
            updateInvoice={updateInvoice}
            onNextStep={handleNextFromReview}
          />
        )}

        {step === 3 && (
          <Reconcile
            retPeriod={retPeriod}
            reconciliationResponse={reconciliationResponse}
            isLoading={isGstrLoading}
            onNextStep={handleNextFromReconcile}
          />
        )}

        {step === 4 && (
          <ITC
            itcResponse={itcResponse}
            onNextStep={handleNextFromItc}
          />
        )}

        {step === 5 && (
          <Draft
            retPeriod={retPeriod}
            itcResponse={itcResponse}
            gstr3bResponse={gstr3bResponse}
            compileGstr3b={compileGstr3b}
            isLoading={isGstrLoading}
          />
        )}
      </main>

      {/* Persistent bottom Pipeline Status Bar */}
      <div className="fixed bottom-0 left-0 right-0 z-30 bg-slate-900 border-t border-slate-800 shadow-xl px-4 py-3 shrink-0 flex items-center justify-between text-xs text-white">
        <div className="max-w-7xl w-full mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {/* Left Summary indicators */}
          <div className="flex items-center space-x-4 shrink-0 font-mono text-[11px]">
            <div className="flex flex-col">
              <span className="text-[9px] text-slate-500 font-sans font-bold uppercase tracking-wider">Eligible ITC:</span>
              <span className="font-bold text-gst-green">₹{totalEligibleItc.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
            </div>
            <div className="flex flex-col">
              <span className="text-[9px] text-slate-500 font-sans font-bold uppercase tracking-wider">Risk ITC:</span>
              <span className="font-bold text-gst-amber">₹{totalAtRiskItc.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
            </div>
          </div>

          {/* Stepper bar */}
          <div className="flex items-center space-x-1.5 md:space-x-3 overflow-x-auto py-1">
            {stepsList.map((s) => {
              const isCompleted = step > s.num;
              const isCurrent = step === s.num;
              
              // Prevent jumping forward to uncomputed stages
              const disabled = s.num > 1 && extractedInvoices.length === 0 && s.num > step;

              return (
                <button
                  key={s.num}
                  disabled={disabled}
                  onClick={() => setStep(s.num)}
                  className={`flex items-center space-x-1.5 px-2.5 py-1.5 rounded-lg transition-all text-[11px] font-sans font-bold ${
                    isCurrent
                      ? "bg-gst-navy text-white ring-1 ring-white/20"
                      : isCompleted
                      ? "text-gst-green hover:bg-slate-800"
                      : "text-slate-500 hover:text-slate-300 disabled:opacity-30 disabled:pointer-events-none"
                  }`}
                >
                  <span className={`h-4.5 w-4.5 rounded-full flex items-center justify-center text-[9px] font-mono ${
                    isCurrent ? "bg-white text-slate-900" : isCompleted ? "bg-gst-green text-white" : "bg-slate-800 text-slate-500"
                  }`}>
                    {isCompleted ? "✓" : s.num}
                  </span>
                  <span className="hidden md:inline">{s.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Floating mismatch alert drawer */}
      <MismatchAlerts
        reconciliationResults={reconciliationResponse ? reconciliationResponse.results : []}
        itcItems={itcResponse ? itcResponse.items : []}
        retPeriod={retPeriod}
      />

      {/* Floating regulation chat co-pilot */}
      <CoPilotSidebar 
        invoiceContext={extractedInvoices.length > 0 ? JSON.stringify(extractedInvoices[0]) : ""} 
      />
    </div>
  );
}
