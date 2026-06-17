import React, { useRef, useState } from "react";
import { UploadCloud, File, AlertCircle, CheckCircle2, ArrowRight } from "lucide-react";

export default function Upload({
  filesProgress,
  isProcessing,
  startPipeline,
  setExtractedInvoices,
  onNextStep
}) {
  const fileInputRef = useRef(null);
  const [dragActive, setDragActive] = useState(false);

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const files = Array.from(e.dataTransfer.files);
      startPipeline(files);
    }
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      const files = Array.from(e.target.files);
      startPipeline(files);
    }
  };

  // Loads our mock text files via backend
  const loadMockInvoices = async () => {
    const mockFiles = [
      "invoice_matched.txt",
      "invoice_amount_mismatch.txt",
      "invoice_supplier_not_filed.txt",
      "invoice_blocked_hsn.txt",
      "invoice_hindi_mixed.txt"
    ];

    try {
      const filesData = await Promise.all(
        mockFiles.map(async (filename) => {
          // Fetch mock content from backend public folder or static service
          const res = await fetch(`/backend/mock/sample_invoices/${filename}`);
          // Wait, if backend isn't serving static files directly from mock folder, we can fetch
          // it dynamically, or since it's a mock we can also fetch it from our code directly!
          // Let's query a mock fetcher helper, or build actual File objects with our mock texts!
          // Creating custom mock File objects is 100% offline-compatible and works instantly!
          let text = "";
          if (filename === "invoice_matched.txt") {
            text = `TAX INVOICE
ABC Traders
GSTIN: 27AABCU9603R1ZM
Address: 402, Corporate Plaza, Andheri East, Mumbai, MH - 400069
Invoice Number: INV-2025-441
Invoice Date: 10/08/2025
Bill To: Nihar Solutions Pvt Ltd
GSTIN: 27AABCU9603R1ZM
1. IT Development Services 998314 1 100000 100000.00
Subtotal: Rs. 100000.00
IGST (18%): Rs. 18000.00
Total Invoice Value: Rs. 118000.00`;
          } else if (filename === "invoice_amount_mismatch.txt") {
            text = `TAX INVOICE
ABC Traders
GSTIN: 27AABCU9603R1ZM
Invoice Number: INV-2025-442
Invoice Date: 11/08/2025
Bill To: Nihar Solutions Pvt Ltd
GSTIN: 27AABCU9603R1ZM
1. Office Supplies 3926 1 6000 6000.00
Subtotal: Rs. 6000.00
IGST (18%): Rs. 1080.00
Total Invoice Value: Rs. 7080.00`;
          } else if (filename === "invoice_supplier_not_filed.txt") {
            text = `TAX INVOICE
Apex IT Services
GSTIN: 27HHHHH9999I1Z9
Invoice Number: AIS-2025-78
Invoice Date: 15/08/2025
Bill To: Nihar Solutions Pvt Ltd
GSTIN: 27AABCU9603R1ZM
1. Cloud Server Hosting Services 998315 1 60000 60000.00
Subtotal: Rs. 60000.00
IGST (18%): Rs. 10800.00
Total Invoice Value: Rs. 70800.00`;
          } else if (filename === "invoice_blocked_hsn.txt") {
            text = `TAX INVOICE
Pawan Automotive Ltd
GSTIN: 27EEEEE6666F1Z6
Invoice Number: PA/AU/401
Invoice Date: 22/08/2025
Bill To: Nihar Solutions Pvt Ltd
GSTIN: 27AABCU9603R1ZM
1. Mahindra Thar SUV 8703 1 500000 500000.00
Subtotal: Rs. 500000.00
CGST (14%): Rs. 70000.00
SGST (14%): Rs. 70000.00
Total Invoice Value: Rs. 640000.00`;
          } else { // invoice_hindi_mixed.txt
            text = `कर बीजक / TAX INVOICE
पवन ऑटोमोटिव लिमिटेड (Pawan Automotive Ltd)
GSTIN: 27EEEEE6666F1Z6
Invoice Number: PA/AU/402
Invoice Date: 23/08/2025
Bill To: Nihar Solutions Pvt Ltd
GSTIN: 27AABCU9603R1ZM
1. वाहन मरम्मत सेवा (Vehicle Repair) 998714 1 10000 10000.00
कुल करयोग्य मूल्य / Taxable: ₹ 10000.00
CGST (9%): ₹ 900.00
SGST (9%): ₹ 900.00
कुल मूल्य / Total Value: ₹ 11800.00`;
          }

          const file = new File([text], filename, { type: "text/plain" });
          return file;
        })
      );
      
      startPipeline(filesData);
    } catch (err) {
      console.error("Failed loading local mock invoices:", err);
    }
  };

  const progressArray = Object.values(filesProgress);
  const isAllDone = progressArray.length > 0 && progressArray.every((f) => f.status === "Done");

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Header Info */}
      <div className="space-y-1">
        <h2 className="text-lg font-bold text-gst-navy tracking-tight">Step 1 — Upload Monthly Purchase Invoices</h2>
        <p className="text-xs text-slate-500">
          Upload up to 50 sales receipts, cash memos, or purchase invoices (PDF, JPG, PNG, WEBP, TIFF, or TXT).
        </p>
      </div>

      {/* Drag Zone */}
      <div
        onDragEnter={handleDrag}
        onDragOver={handleDrag}
        onDragLeave={handleDrag}
        onDrop={handleDrop}
        className={`border-2 border-dashed rounded-xl p-10 text-center flex flex-col items-center justify-center space-y-4 transition-all ${
          dragActive
            ? "border-gst-navy bg-slate-50 scale-101"
            : "border-slate-300 hover:border-slate-400 bg-white"
        }`}
      >
        <UploadCloud className="h-12 w-12 text-slate-400" />
        <div className="space-y-1">
          <p className="text-sm font-semibold text-slate-700">Drag & drop your invoices here</p>
          <p className="text-xs text-slate-400">or click to browse from local computer</p>
        </div>
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileChange}
          multiple
          className="hidden"
          accept=".pdf,.png,.jpg,.jpeg,.webp,.tiff,.txt"
        />
        <div className="flex flex-wrap gap-2.5 justify-center pt-2">
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={isProcessing}
            className="px-4 py-2 text-xs font-bold bg-gst-navy text-white hover:bg-slate-800 rounded-lg shadow-sm transition-all focus:outline-none focus:ring-2 focus:ring-slate-300"
          >
            Choose Files
          </button>
          
          <button
            onClick={loadMockInvoices}
            disabled={isProcessing}
            className="px-4 py-2 text-xs font-bold bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg shadow-sm transition-all focus:outline-none"
          >
            Load 5 Sample Invoices (Matched, Mismatched, Blocked)
          </button>
        </div>
      </div>

      {/* Invoices List Grid */}
      {progressArray.length > 0 && (
        <div className="bg-gst-surface border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
          <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">File Processing Queue ({progressArray.length})</h3>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {progressArray.map((file) => {
              const isError = file.status.startsWith("Error");
              const isCompleted = file.status === "Done";
              
              return (
                <div
                  key={file.name}
                  className={`border p-3.5 rounded-lg flex items-center justify-between gap-4 transition-all shadow-sm ${
                    isError 
                      ? "bg-red-50/50 border-red-200" 
                      : isCompleted 
                      ? "bg-emerald-50/30 border-emerald-100" 
                      : "bg-white border-slate-100"
                  }`}
                >
                  <div className="flex items-center space-x-3 min-w-0">
                    <File className={`h-8 w-8 shrink-0 ${isError ? "text-gst-red" : isCompleted ? "text-gst-green" : "text-slate-400"}`} />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-800 truncate">{file.name}</p>
                      <p className="text-[10px] text-slate-400 font-mono mt-0.5">{file.size}</p>
                    </div>
                  </div>

                  <div className="text-right shrink-0 min-w-[120px]">
                    <div className="flex items-center justify-end space-x-1.5 mb-1.5">
                      {isError ? (
                        <AlertCircle className="h-4 w-4 text-gst-red" />
                      ) : isCompleted ? (
                        <CheckCircle2 className="h-4 w-4 text-gst-green" />
                      ) : (
                        <div className="h-3 w-3 border-2 border-gst-navy border-t-transparent rounded-full animate-spin"></div>
                      )}
                      <span className={`text-[11px] font-bold ${
                        isError ? "text-gst-red" : isCompleted ? "text-gst-green" : "text-gst-navy"
                      }`}>
                        {file.status}
                      </span>
                    </div>
                    {/* Tiny Progress bar */}
                    <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                      <div
                        className={`h-1.5 rounded-full transition-all duration-300 ${
                          isError ? "bg-gst-red" : isCompleted ? "bg-gst-green" : "bg-gst-navy"
                        }`}
                        style={{ width: `${file.progress}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Navigation */}
      {isAllDone && (
        <div className="flex justify-end pt-2">
          <button
            onClick={onNextStep}
            className="px-6 py-2.5 text-xs font-bold bg-gst-navy text-white hover:bg-slate-800 rounded-lg shadow-md transition-all flex items-center space-x-1 hover:translate-x-0.5"
          >
            <span>Proceed to Entity Review</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
