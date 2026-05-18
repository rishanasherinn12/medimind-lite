"use client";

import { useState, useCallback, useEffect } from "react";
import { ToastContext, ToastItem, ToastType } from "@/hooks/useToast";
import { CheckCircle2, XCircle, Info, AlertTriangle, X } from "lucide-react";
import { cn } from "@/lib/utils";

// ─── Provider ─────────────────────────────────────────────────────────────────
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const addToast = useCallback((message: string, type: ToastType) => {
    const id = Math.random().toString(36).slice(2, 9);
    setToasts((prev) => [...prev.slice(-4), { id, message, type }]); // max 5 visible
    return id;
  }, []);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  return (
    <ToastContext.Provider
      value={{
        success: (m) => addToast(m, "success"),
        error:   (m) => addToast(m, "error"),
        info:    (m) => addToast(m, "info"),
        warning: (m) => addToast(m, "warning"),
        dismiss,
      }}
    >
      {children}
      <ToastStack toasts={toasts} onDismiss={dismiss} />
    </ToastContext.Provider>
  );
}

// ─── Stack renderer ───────────────────────────────────────────────────────────
function ToastStack({
  toasts,
  onDismiss,
}: {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}) {
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-6 right-6 z-[9999] flex flex-col gap-2 pointer-events-none">
      {toasts.map((t) => (
        <ToastCard key={t.id} toast={t} onDismiss={onDismiss} />
      ))}
    </div>
  );
}

// ─── Single toast ─────────────────────────────────────────────────────────────
const ICONS = {
  success: CheckCircle2,
  error:   XCircle,
  info:    Info,
  warning: AlertTriangle,
};

const STYLES = {
  success: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
  error:   "border-red-500/40 bg-red-500/10 text-red-300",
  info:    "border-blue-500/40 bg-blue-500/10 text-blue-300",
  warning: "border-amber-500/40 bg-amber-500/10 text-amber-300",
};

const ICON_STYLES = {
  success: "text-emerald-400",
  error:   "text-red-400",
  info:    "text-blue-400",
  warning: "text-amber-400",
};

const AUTO_DISMISS_MS = 4500;

function ToastCard({
  toast,
  onDismiss,
}: {
  toast: ToastItem;
  onDismiss: (id: string) => void;
}) {
  const Icon = ICONS[toast.type];

  useEffect(() => {
    const timer = setTimeout(() => onDismiss(toast.id), AUTO_DISMISS_MS);
    return () => clearTimeout(timer);
  }, [toast.id, onDismiss]);

  return (
    <div
      className={cn(
        "pointer-events-auto flex items-start gap-3 rounded-xl border px-4 py-3",
        "backdrop-blur-md shadow-lg shadow-black/30 min-w-[280px] max-w-[360px]",
        "animate-slide-up",
        STYLES[toast.type]
      )}
    >
      <Icon className={cn("w-4 h-4 mt-0.5 flex-shrink-0", ICON_STYLES[toast.type])} />
      <p className="flex-1 text-sm leading-snug">{toast.message}</p>
      <button
        onClick={() => onDismiss(toast.id)}
        className="flex-shrink-0 opacity-60 hover:opacity-100 transition-opacity"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
