import React, { useState, useRef, useEffect } from "react";
import { MessageSquare, X, Send, Bot, User, CornerDownLeft } from "lucide-react";
import { api } from "../lib/api";

export default function CoPilotSidebar({ invoiceContext = "" }) {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      content: "Hello! I am your **GST Regulation Co-pilot**. Ask me any compliance question regarding **Section 16** (eligibility) or **Section 17(5)** (blocked credits) of the CGST Act. How can I help you today?",
    },
  ]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  
  const messagesEndRef = useRef(null);

  const quickPrompts = [
    "Can I claim ITC on corporate cabs?",
    "Explain Section 17(5) food credit rules",
    "What is the filing deadline for August ITC?",
    "What to do if supplier hasn't filed GSTR-1?",
  ];

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isOpen]);

  const handleSendMessage = async (textToSend) => {
    const text = textToSend || input;
    if (!text.trim() || isLoading) return;

    if (!textToSend) setInput("");

    const newMessages = [...messages, { role: "user", content: text }];
    setMessages(newMessages);
    setIsLoading(true);

    try {
      const response = await api.chatCopilot(newMessages, invoiceContext);
      setMessages((prev) => [...prev, { role: "assistant", content: response.response }]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: "Sorry, I encountered an error connecting to the compliance service. Please try again.",
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const parseMarkdown = (text) => {
    // Simple parser for bold **text** and bullet items
    let formatted = text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
    formatted = formatted.replace(/\*(.*?)\*/g, '<em>$1</em>');
    formatted = formatted.split('\n').map((line, i) => {
      if (line.trim().startsWith('* ')) {
        return `<li key=${i} class="ml-4 list-disc text-xs mt-1">${line.trim().substring(2)}</li>`;
      }
      return line;
    }).join('\n');
    return formatted;
  };

  return (
    <>
      {/* Floating Chat Trigger */}
      <button
        onClick={() => setIsOpen(true)}
        className="fixed bottom-36 right-6 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-slate-800 text-white shadow-xl hover:bg-gst-navy hover:scale-105 active:scale-95 transition-all"
        title="Ask GST Co-pilot"
      >
        <MessageSquare className="h-6 w-6 text-amber-400" />
      </button>

      {/* Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm transition-opacity duration-300"
          onClick={() => setIsOpen(false)}
        />
      )}

      {/* Sidebar Panel */}
      <div
        className={`fixed top-0 right-0 z-50 h-full w-[450px] max-w-full bg-gst-surface shadow-2xl transition-transform duration-300 ease-in-out transform border-l border-slate-200 flex flex-col ${
          isOpen ? "translate-x-0" : "translate-x-full"
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 p-4 bg-slate-800 text-white">
          <div className="flex items-center space-x-2.5">
            <Bot className="h-5.5 w-5.5 text-amber-400" />
            <div>
              <h2 className="text-sm font-bold tracking-tight">GST Regulation Co-pilot</h2>
              <span className="text-[10px] text-slate-300 font-mono font-medium">Compliance Rulebook AI</span>
            </div>
          </div>
          <button
            onClick={() => setIsOpen(false)}
            className="rounded p-1 text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Chat Feed */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50">
          {messages.map((msg, idx) => (
            <div
              key={idx}
              className={`flex items-start space-x-2.5 max-w-[85%] ${
                msg.role === "user" ? "ml-auto flex-row-reverse space-x-reverse" : "mr-auto"
              }`}
            >
              {/* Avatar */}
              <div
                className={`flex h-8 w-8 items-center justify-center rounded-full shrink-0 shadow-sm ${
                  msg.role === "user" ? "bg-gst-navy text-white" : "bg-white text-slate-800 border border-slate-200"
                }`}
              >
                {msg.role === "user" ? <User className="h-4.5 w-4.5" /> : <Bot className="h-4.5 w-4.5 text-amber-500" />}
              </div>

              {/* Message Bubble */}
              <div
                className={`p-3 rounded-2xl text-xs leading-relaxed shadow-sm ${
                  msg.role === "user"
                    ? "bg-gst-navy text-white rounded-tr-none"
                    : "bg-white text-slate-700 border border-slate-100 rounded-tl-none"
                }`}
              >
                <div
                  dangerouslySetInnerHTML={{ __html: parseMarkdown(msg.content) }}
                  className="space-y-1.5"
                />
              </div>
            </div>
          ))}

          {isLoading && (
            <div className="flex items-start space-x-2.5 max-w-[85%] mr-auto">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-slate-800 border border-slate-200 shadow-sm">
                <Bot className="h-4.5 w-4.5 text-amber-500 animate-bounce" />
              </div>
              <div className="p-3 rounded-2xl text-xs bg-white text-slate-500 border border-slate-100 rounded-tl-none flex items-center space-x-1">
                <span>Co-pilot is analyzing regulations...</span>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Quick Chips & Input Footer */}
        <div className="border-t border-slate-150 p-3 bg-gst-surface flex flex-col space-y-3 shrink-0">
          {/* Quick chips (only show when idle) */}
          {!isLoading && messages.length <= 3 && (
            <div className="flex flex-wrap gap-1.5">
              {quickPrompts.map((chip, i) => (
                <button
                  key={i}
                  onClick={() => handleSendMessage(chip)}
                  className="px-2.5 py-1 text-[10px] font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 hover:text-slate-800 rounded-full border border-slate-200 transition-colors text-left"
                >
                  {chip}
                </button>
              ))}
            </div>
          )}

          {/* Text Input Row */}
          <div className="flex items-center space-x-2 bg-slate-50 rounded-xl border border-slate-200 p-1.5 focus-within:ring-2 focus-within:ring-gst-navy/15 focus-within:border-gst-navy transition-all">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSendMessage()}
              placeholder="Ask about Sections 16, 17(5)..."
              className="flex-1 bg-transparent px-2 text-xs focus:outline-none text-slate-800"
              disabled={isLoading}
            />
            <button
              onClick={() => handleSendMessage()}
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-gst-navy text-white hover:bg-slate-800 active:scale-95 transition-all shrink-0"
              disabled={isLoading || !input.trim()}
            >
              <Send className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
