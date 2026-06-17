import { useState } from "react";
import { api } from "../lib/api";

export function useGSTR2B() {
  const [retPeriod, setRetPeriod] = useState("08/2025");
  const [reconciliationResponse, setReconciliationResponse] = useState(null);
  const [itcResponse, setItcResponse] = useState(null);
  const [gstr3bResponse, setGstr3bResponse] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  const runReconciliation = async (purchaseRegister) => {
    setIsLoading(true);
    setError(null);
    try {
      const reconData = await api.reconcile(purchaseRegister, retPeriod);
      setReconciliationResponse(reconData);
      
      // Automatically chain ITC calculation
      const itcData = await api.computeItc(reconData.results, retPeriod);
      setItcResponse(itcData);
      
      setIsLoading(false);
      return { reconData, itcData };
    } catch (err) {
      setError(err.message || "Reconciliation failed.");
      setIsLoading(false);
      throw err;
    }
  };

  const compileGstr3b = async (gstin) => {
    if (!itcResponse) return null;
    setIsLoading(true);
    setError(null);
    try {
      const eligible = {
        cgst: itcResponse.summary.cgst_eligible,
        sgst: itcResponse.summary.sgst_eligible,
        igst: itcResponse.summary.igst_eligible,
      };
      const blocked = {
        cgst: itcResponse.summary.blocked_cgst,
        sgst: itcResponse.summary.blocked_sgst,
        igst: itcResponse.summary.blocked_igst,
      };
      
      const gstr3bData = await api.generateGstr3b(gstin, retPeriod, eligible, blocked);
      setGstr3bResponse(gstr3bData);
      setIsLoading(false);
      return gstr3bData;
    } catch (err) {
      setError(err.message || "GSTR-3B draft compilation failed.");
      setIsLoading(false);
      throw err;
    }
  };

  const resetRecon = () => {
    setReconciliationResponse(null);
    setItcResponse(null);
    setGstr3bResponse(null);
    setError(null);
  };

  return {
    retPeriod,
    setRetPeriod,
    reconciliationResponse,
    itcResponse,
    gstr3bResponse,
    isLoading,
    error,
    runReconciliation,
    compileGstr3b,
    resetRecon,
  };
}
