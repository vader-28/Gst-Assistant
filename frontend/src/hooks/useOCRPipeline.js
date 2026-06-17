import { useState } from "react";
import { api } from "../lib/api";

export function useOCRPipeline() {
  const [filesProgress, setFilesProgress] = useState({});
  const [extractedInvoices, setExtractedInvoices] = useState([]);
  const [isProcessing, setIsProcessing] = useState(false);

  const startPipeline = async (files) => {
    setIsProcessing(true);
    const progressMap = {};
    
    // Initializing progress
    files.forEach((file) => {
      progressMap[file.name] = {
        name: file.name,
        size: (file.size / 1024).toFixed(1) + " KB",
        status: "Uploading",
        progress: 25,
      };
    });
    setFilesProgress({ ...progressMap });

    try {
      // Step 1: Batch Upload and OCR
      const ocrResults = await api.uploadInvoices(files);
      
      // Update status to OCR & extracting
      ocrResults.forEach((res) => {
        if (progressMap[res.filename]) {
          if (res.error) {
            progressMap[res.filename].status = "Error: " + (res.error || "OCR Failed");
            progressMap[res.filename].progress = 100;
          } else {
            progressMap[res.filename].status = "Extracting";
            progressMap[res.filename].progress = 75;
          }
        }
      });
      setFilesProgress({ ...progressMap });

      // Step 2: Entity Extraction for successfully OCR-ed invoices
      const extractionPromises = ocrResults.map(async (ocrRes) => {
        if (ocrRes.error || ocrRes.status !== "success") {
          return null;
        }
        try {
          const invoiceData = await api.extractEntities(ocrRes.raw_text, ocrRes.filename);
          // Set invoice unique ID
          invoiceData.id = ocrRes.file_id;
          
          progressMap[ocrRes.filename].status = "Done";
          progressMap[ocrRes.filename].progress = 100;
          setFilesProgress({ ...progressMap });
          return invoiceData;
        } catch (err) {
          console.error("Extraction failed for", ocrRes.filename, err);
          progressMap[ocrRes.filename].status = "Error: Extraction Failed";
          progressMap[ocrRes.filename].progress = 100;
          setFilesProgress({ ...progressMap });
          return null;
        }
      });

      const extractedResults = await Promise.all(extractionPromises);
      const successfulInvoices = extractedResults.filter(Boolean);
      
      setExtractedInvoices(successfulInvoices);
      setIsProcessing(false);
      return successfulInvoices;
    } catch (error) {
      console.error("Pipeline failure:", error);
      setIsProcessing(false);
      throw error;
    }
  };

  const updateInvoice = (index, updatedInvoice) => {
    setExtractedInvoices((prev) => {
      const copy = [...prev];
      copy[index] = updatedInvoice;
      return copy;
    });
  };

  const resetPipeline = () => {
    setFilesProgress({});
    setExtractedInvoices([]);
    setIsProcessing(false);
  };

  return {
    filesProgress,
    extractedInvoices,
    isProcessing,
    startPipeline,
    updateInvoice,
    setExtractedInvoices,
    resetPipeline,
  };
}
