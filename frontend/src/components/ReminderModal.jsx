import React, { useState, useEffect } from "react";
import { X, Copy, Mail, Share2, Check } from "lucide-react";
import { api } from "../lib/api";

export default function ReminderModal({ isOpen, onClose, supplierName, invoiceNumber, invoiceDate, amount, status }) {
  const [language, setLanguage] = useState("english");
  const [loading, setLoading] = useState(false);
  const [draft, setDraft] = useState({ subject: "", email_body: "", whatsapp_message: "" });
  const [copiedSubject, setCopiedSubject] = useState(false);
  const [copiedBody, setCopiedBody] = useState(false);
  const [copiedWa, setCopiedWa] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    
    const fetchDraft = async () => {
      setLoading(true);
      try {
        const data = await api.generateReminder(
          supplierName,
          invoiceNumber,
          invoiceDate,
          amount,
          status,
          language
        );
        setDraft(data);
      } catch (err) {
        console.error("Failed to generate communication:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchDraft();
  }, [isOpen, supplierName, invoiceNumber, invoiceDate, amount, status, language]);

  if (!isOpen) return null;

  const copyToClipboard = (text, setCopiedState) => {
    navigator.clipboard.writeText(text);
    setCopiedState(true);
    setTimeout(() => setCopiedState(false), 2000);
  };

  const getMailtoLink = () => {
    return `mailto:?subject=${encodeURIComponent(draft.subject)}&body=${encodeURIComponent(draft.email_body)}`;
  };

  const getWaLink = () => {
    return `https://wa.me/?text=${encodeURIComponent(draft.whatsapp_message)}`;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
      <div className="bg-gst-surface rounded-xl shadow-2xl border border-slate-200 max-w-lg w-full flex flex-col overflow-hidden max-h-[90vh]">
        {/* Header */}
        <div className="bg-gst-navy text-white p-4 flex items-center justify-between">
          <div>
            <h3 className="font-bold text-sm tracking-wide">AI Supplier Reminder Drafter</h3>
            <p className="text-[10px] text-slate-300 font-mono">Invoice #{invoiceNumber} Mismatch Resolution</p>
          </div>
          <button onClick={onClose} className="rounded p-1 hover:bg-white/20 transition-colors">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Action Bar */}
        <div className="bg-slate-50 border-b border-slate-200 px-4 py-2.5 flex items-center justify-between">
          <span className="text-xs text-slate-500 font-medium">Select Language:</span>
          <div className="flex space-x-1.5">
            <button
              onClick={() => setLanguage("english")}
              className={`px-3 py-1 text-xs font-bold rounded-lg border transition-all ${
                language === "english"
                  ? "bg-gst-navy text-white border-gst-navy"
                  : "bg-white text-slate-600 border-slate-200 hover:bg-slate-100"
              }`}
            >
              English
            </button>
            <button
              onClick={() => setLanguage("hindi")}
              className={`px-3 py-1 text-xs font-bold rounded-lg border transition-all ${
                language === "hindi"
                  ? "bg-gst-navy text-white border-gst-navy"
                  : "bg-white text-slate-600 border-slate-200 hover:bg-slate-100"
              }`}
            >
              हिन्दी
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-20 space-y-3">
              <div className="h-8 w-8 border-4 border-gst-navy border-t-transparent rounded-full animate-spin"></div>
              <p className="text-xs text-slate-500 font-medium font-mono">Generating template draft...</p>
            </div>
          ) : (
            <>
              {/* Email Draft Card */}
              <div className="border border-slate-200 rounded-lg overflow-hidden bg-white shadow-sm flex flex-col">
                <div className="bg-slate-50 border-b border-slate-100 px-3 py-2 flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700 flex items-center space-x-1">
                    <Mail className="h-4 w-4 text-gst-navy" />
                    <span>Email Template</span>
                  </span>
                  <div className="flex items-center space-x-1.5">
                    <button
                      onClick={() => copyToClipboard(draft.email_body, setCopiedBody)}
                      className="p-1 rounded text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors flex items-center space-x-1"
                      title="Copy email body"
                    >
                      {copiedBody ? <Check className="h-3.5 w-3.5 text-gst-green" /> : <Copy className="h-3.5 w-3.5" />}
                    </button>
                    <a
                      href={getMailtoLink()}
                      className="p-1 rounded text-slate-400 hover:text-gst-navy hover:bg-slate-100 transition-colors"
                      title="Open in Mail client"
                    >
                      <Share2 className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </div>
                <div className="p-3 space-y-2 text-xs">
                  <div className="flex border-b border-slate-100 pb-1.5 items-baseline">
                    <span className="font-bold text-slate-400 mr-2 shrink-0">Subject:</span>
                    <span className="text-slate-800 font-semibold">{draft.subject}</span>
                  </div>
                  <pre className="text-slate-600 whitespace-pre-wrap font-sans text-xs pt-1.5 leading-relaxed leading-5 select-text">
                    {draft.email_body}
                  </pre>
                </div>
              </div>

              {/* WhatsApp Draft Card */}
              <div className="border border-slate-200 rounded-lg overflow-hidden bg-white shadow-sm flex flex-col">
                <div className="bg-slate-50 border-b border-slate-100 px-3 py-2 flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700 flex items-center space-x-1">
                    <Share2 className="h-4 w-4 text-emerald-600" />
                    <span>WhatsApp / SMS Short Note</span>
                  </span>
                  <div className="flex items-center space-x-1.5">
                    <button
                      onClick={() => copyToClipboard(draft.whatsapp_message, setCopiedWa)}
                      className="p-1 rounded text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors flex items-center space-x-1"
                      title="Copy short text"
                    >
                      {copiedWa ? <Check className="h-3.5 w-3.5 text-gst-green" /> : <Copy className="h-3.5 w-3.5" />}
                    </button>
                    <a
                      href={getWaLink()}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-1 rounded text-slate-400 hover:text-emerald-600 hover:bg-slate-100 transition-colors"
                      title="Send WhatsApp"
                    >
                      <Share2 className="h-3.5 w-3.5 text-emerald-600" />
                    </a>
                  </div>
                </div>
                <div className="p-3 text-xs bg-slate-50/50">
                  <p className="text-slate-600 font-medium leading-relaxed select-text">
                    {draft.whatsapp_message}
                  </p>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="bg-slate-50 border-t border-slate-200 p-3 flex justify-end space-x-2">
          <button
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-200 rounded-lg transition-colors border border-slate-200"
          >
            Close
          </button>
          <a
            href={getMailtoLink()}
            className="px-4 py-1.5 text-xs font-bold bg-gst-navy text-white hover:bg-slate-800 rounded-lg transition-colors flex items-center space-x-1"
          >
            <Mail className="h-3.5 w-3.5" />
            <span>Send Email</span>
          </a>
        </div>
      </div>
    </div>
  );
}
