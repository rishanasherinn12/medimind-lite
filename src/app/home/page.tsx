"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/AuthProvider";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";
import {
  Brain,
  MessageSquare,
  LayoutDashboard,
  Shield,
  Zap,
  BookOpen,
  Activity,
  ArrowRight,
  Loader2,
} from "lucide-react";

export default function HomePage() {
  const { user, profile, isAdmin, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [user, loading, router]);

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-primary" />
      </div>
    );
  }

  const displayName = profile?.name || profile?.email || user.email || "there";
  const firstName   = displayName.split(" ")[0].split("@")[0];

  return (
    <div className="min-h-screen grid-bg pt-20 pb-16">
      {/* Background glows */}
      <div className="fixed top-0 right-0 w-[700px] h-[700px] bg-primary/4 rounded-full blur-3xl pointer-events-none" />
      <div className="fixed bottom-0 left-0 w-[500px] h-[500px] bg-accent/4 rounded-full blur-3xl pointer-events-none" />

      <div className="relative max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">

        {/* ── Hero ───────────────────────────────────────────────────────────── */}
        <div className="text-center mb-14 pt-8">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-primary/15 border border-primary/30 shadow-glow mb-6">
            <Brain className="w-10 h-10 text-primary-glow" />
          </div>

          <div className="flex items-center justify-center gap-2 mb-3">
            <h1 className="text-3xl sm:text-4xl font-bold text-foreground tracking-tight">
              Welcome back,{" "}
              <span className="text-primary-glow capitalize">{firstName}</span>
            </h1>
            <Badge variant={isAdmin ? "accent" : "muted"} className="self-center">
              {isAdmin ? "Admin" : "User"}
            </Badge>
          </div>

          <p className="text-muted-foreground text-base sm:text-lg max-w-xl mx-auto leading-relaxed">
            MediMind Lite is your AI-powered medical assistant. Ask questions,
            explore documents, and get answers grounded in your knowledge base.
          </p>
        </div>

        {/* ── Quick-action cards ──────────────────────────────────────────────── */}
        <div className={`grid gap-5 mb-10 ${isAdmin ? "sm:grid-cols-2" : "max-w-md mx-auto"}`}>

          {/* Chat */}
          <Link href="/chat" className="group block">
            <Card className="h-full border border-border hover:border-primary/50 bg-surface-1/50 hover:bg-surface-1 transition-all duration-200 hover:shadow-glow-sm cursor-pointer">
              <CardContent className="p-6 flex flex-col gap-4">
                <div className="flex items-center justify-between">
                  <div className="w-12 h-12 rounded-xl bg-primary/15 border border-primary/30 flex items-center justify-center group-hover:shadow-glow-sm transition-all duration-200">
                    <MessageSquare className="w-6 h-6 text-primary-glow" />
                  </div>
                  <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-primary-glow group-hover:translate-x-0.5 transition-all duration-200" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-foreground mb-1">AI Chat</h2>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    Ask medical questions and get answers sourced directly from uploaded documents.
                  </p>
                </div>
                <Button size="sm" className="w-full gap-2 mt-auto">
                  <MessageSquare className="w-3.5 h-3.5" />
                  Open Chat
                </Button>
              </CardContent>
            </Card>
          </Link>

          {/* Admin — shown only to admins */}
          {isAdmin && (
            <Link href="/admin" className="group block">
              <Card className="h-full border border-border hover:border-accent/50 bg-surface-1/50 hover:bg-surface-1 transition-all duration-200 hover:shadow-[0_0_20px_rgba(6,182,212,0.12)] cursor-pointer">
                <CardContent className="p-6 flex flex-col gap-4">
                  <div className="flex items-center justify-between">
                    <div className="w-12 h-12 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center group-hover:shadow-[0_0_12px_rgba(6,182,212,0.25)] transition-all duration-200">
                      <LayoutDashboard className="w-6 h-6 text-cyan-400" />
                    </div>
                    <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-cyan-400 group-hover:translate-x-0.5 transition-all duration-200" />
                  </div>
                  <div>
                    <h2 className="text-lg font-semibold text-foreground mb-1">Admin Dashboard</h2>
                    <p className="text-sm text-muted-foreground leading-relaxed">
                      Upload PDFs, manage the knowledge base, and monitor document indexing.
                    </p>
                  </div>
                  <Button size="sm" variant="outline" className="w-full gap-2 mt-auto border-cyan-500/30 text-cyan-400 hover:bg-cyan-500/10">
                    <LayoutDashboard className="w-3.5 h-3.5" />
                    Open Dashboard
                  </Button>
                </CardContent>
              </Card>
            </Link>
          )}
        </div>

        {/* ── Feature highlights ──────────────────────────────────────────────── */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            {
              icon: Zap,
              color: "text-yellow-400",
              bg:    "bg-yellow-500/10 border-yellow-500/20",
              title: "Instant Answers",
              desc:  "Powered by Groq's ultra-fast LLaMA 3.3 inference.",
            },
            {
              icon: BookOpen,
              color: "text-primary-glow",
              bg:    "bg-primary/10 border-primary/20",
              title: "Document Grounded",
              desc:  "Every answer is sourced from your uploaded PDFs via RAG.",
            },
            {
              icon: Shield,
              color: "text-emerald-400",
              bg:    "bg-emerald-500/10 border-emerald-500/20",
              title: "Role-Based Access",
              desc:  "Admins manage documents; users chat securely.",
            },
          ].map(({ icon: Icon, color, bg, title, desc }) => (
            <div key={title} className={`flex items-start gap-3 p-4 rounded-xl border ${bg}`}>
              <div className={`w-8 h-8 rounded-lg ${bg} border flex items-center justify-center flex-shrink-0 mt-0.5`}>
                <Icon className={`w-4 h-4 ${color}`} />
              </div>
              <div>
                <p className="text-sm font-semibold text-foreground mb-0.5">{title}</p>
                <p className="text-xs text-muted-foreground leading-relaxed">{desc}</p>
              </div>
            </div>
          ))}
        </div>

        {/* ── Footer note ─────────────────────────────────────────────────────── */}
        <div className="flex items-center justify-center gap-2 mt-10 text-xs text-muted-foreground">
          <Activity className="w-3 h-3 text-emerald-400" />
          <span>MediMind Lite — for informational use only. Always consult a qualified healthcare professional.</span>
        </div>
      </div>
    </div>
  );
}
