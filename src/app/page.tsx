"use client";

import { Brain, Loader2 } from "lucide-react";

// Root "/" is handled by middleware — logged-in → /home, logged-out → /login.
// This component only renders for a brief flash before the redirect fires.
export default function RootPage() {
  return (
    <div className="min-h-screen grid-bg flex items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <div className="w-16 h-16 rounded-2xl bg-primary/20 border border-primary/40 shadow-glow flex items-center justify-center animate-pulse-glow">
          <Brain className="w-8 h-8 text-primary-glow" />
        </div>
        <div className="flex items-center gap-2 text-muted-foreground">
          <Loader2 className="w-4 h-4 animate-spin text-primary" />
          <span className="text-sm">Loading MediMind…</span>
        </div>
      </div>
    </div>
  );
}
