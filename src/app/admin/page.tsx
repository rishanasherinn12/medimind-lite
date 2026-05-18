"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/AuthProvider";
import FileUpload from "@/components/FileUpload";
import DocumentList from "@/components/DocumentList";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { MedDocument } from "@/types";
import {
  Brain,
  Upload,
  Database,
  Shield,
  Activity,
  RefreshCw,
  Loader2,
  Zap,
  Wifi,
  WifiOff,
} from "lucide-react";
import { Button } from "@/components/ui/button";

export default function AdminPage() {
  const { user, isAdmin, loading } = useAuth();
  const router = useRouter();
  const [documents,   setDocuments]   = useState<MedDocument[]>([]);
  const [fetching,    setFetching]    = useState(true);
  const [reindexing,  setReindexing]  = useState(false);
  const [chromaOk,    setChromaOk]    = useState<boolean | null>(null);
  const [totalChunks, setTotalChunks] = useState(0);

  useEffect(() => {
    if (!loading) {
      if (!user) router.replace("/login");
      else if (!isAdmin) router.replace("/chat");
    }
  }, [user, isAdmin, loading, router]);

  const fetchDocuments = useCallback(async () => {
    setFetching(true);
    try {
      const [docsRes, statsRes] = await Promise.all([
        fetch("/api/documents"),
        fetch("/api/documents/reindex"),   // GET returns collection stats
      ]);
      const docsData  = await docsRes.json();
      const statsData = await statsRes.json().catch(() => ({}));
      setDocuments(docsData.documents || []);
      setChromaOk(statsData.totalChunks !== undefined ? true : false);
      setTotalChunks(statsData.totalChunks ?? 0);
    } catch {
      console.error("Failed to fetch documents");
      setChromaOk(false);
    } finally {
      setFetching(false);
    }
  }, []);

  const handleReindex = async () => {
    setReindexing(true);
    try {
      const res  = await fetch("/api/documents/reindex", { method: "POST", body: JSON.stringify({}) });
      const data = await res.json();
      setTotalChunks(data.totalChunks ?? 0);
      setChromaOk(true);
      await fetchDocuments();
    } catch (e) {
      console.error("Re-index failed", e);
    } finally {
      setReindexing(false);
    }
  };

  useEffect(() => {
    if (isAdmin) fetchDocuments();
  }, [isAdmin, fetchDocuments]);

  const handleDelete = async (id: string) => {
    await fetch(`/api/documents/${id}`, { method: "DELETE" });
    setDocuments((prev) => prev.filter((d) => d.id !== id));
  };

  if (loading || !isAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-primary" />
      </div>
    );
  }

  const readyDocs      = documents.filter((d) => d.status === "ready").length;
  const processingDocs = documents.filter((d) => d.status === "processing").length;

  return (
    <div className="min-h-screen grid-bg pt-20 pb-12">
      {/* Background Glow */}
      <div className="fixed top-0 right-0 w-[600px] h-[600px] bg-primary/3 rounded-full blur-3xl pointer-events-none" />
      <div className="fixed bottom-0 left-0 w-[400px] h-[400px] bg-accent/3 rounded-full blur-3xl pointer-events-none" />

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-xl bg-primary/20 border border-primary/40 shadow-glow-sm flex items-center justify-center">
              <Shield className="w-5 h-5 text-primary-glow" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-foreground">Admin Dashboard</h1>
              <p className="text-sm text-muted-foreground">
                Manage medical document knowledge base
              </p>
            </div>
            <Badge variant="accent" className="ml-auto">
              <Activity className="w-3 h-3 mr-1" />
              Administrator
            </Badge>
          </div>
        </div>

        {/* ChromaDB Status Banner */}
        <div className={`flex items-center gap-3 mb-5 px-4 py-3 rounded-xl border text-sm ${
          chromaOk === null
            ? "bg-surface-2/50 border-border text-muted-foreground"
            : chromaOk
            ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
            : "bg-red-500/10 border-red-500/30 text-red-400"
        }`}>
          {chromaOk === null ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : chromaOk ? (
            <Wifi className="w-4 h-4" />
          ) : (
            <WifiOff className="w-4 h-4" />
          )}
          <span className="flex-1">
            {chromaOk === null
              ? "Checking ChromaDB…"
              : chromaOk
              ? `ChromaDB connected — ${totalChunks} chunks indexed across all documents`
              : "ChromaDB offline — documents are saved but not indexed for RAG"}
          </span>
          {(chromaOk || totalChunks === 0) && (
            <Button
              size="sm"
              variant="outline"
              className="gap-1.5 h-7 text-xs"
              onClick={handleReindex}
              disabled={reindexing}
            >
              {reindexing
                ? <><Loader2 className="w-3 h-3 animate-spin" /> Indexing…</>
                : <><Zap className="w-3 h-3" /> Re-index All</>}
            </Button>
          )}
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-3 gap-4 mb-8">
          {[
            {
              label: "Documents",
              value: documents.length,
              icon: Database,
              color: "text-primary-glow",
              bg: "bg-primary/10 border-primary/20",
            },
            {
              label: "Indexed",
              value: readyDocs,
              icon: Brain,
              color: "text-emerald-400",
              bg: "bg-emerald-500/10 border-emerald-500/20",
            },
            {
              label: "Chunks",
              value: totalChunks,
              icon: Activity,
              color: "text-accent",
              bg: "bg-cyan-500/10 border-cyan-500/20",
            },
          ].map(({ label, value, icon: Icon, color, bg }) => (
            <Card key={label} className={`border ${bg}`}>
              <CardContent className="p-5 flex items-center gap-3">
                <div className={`w-10 h-10 rounded-lg ${bg} border flex items-center justify-center flex-shrink-0`}>
                  <Icon className={`w-5 h-5 ${color}`} />
                </div>
                <div>
                  <p className={`text-2xl font-bold ${color}`}>{value}</p>
                  <p className="text-xs text-muted-foreground">{label}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="grid lg:grid-cols-2 gap-6">
          {/* Upload Section */}
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Upload className="w-4 h-4 text-primary-glow" />
                <CardTitle className="text-base">Upload Document</CardTitle>
              </div>
              <CardDescription>
                Upload PDF medical documents to the knowledge base. They will be automatically
                indexed for AI retrieval.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <FileUpload onUploadComplete={fetchDocuments} />
            </CardContent>
          </Card>

          {/* Documents Section */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Database className="w-4 h-4 text-primary-glow" />
                  <CardTitle className="text-base">Documents</CardTitle>
                  {processingDocs > 0 && (
                    <Badge variant="warning">{processingDocs} processing</Badge>
                  )}
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="w-8 h-8"
                  onClick={fetchDocuments}
                  disabled={fetching}
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${fetching ? "animate-spin" : ""}`} />
                </Button>
              </div>
              <CardDescription>
                {documents.length} document{documents.length !== 1 ? "s" : ""} in knowledge base
              </CardDescription>
            </CardHeader>
            <CardContent>
              {fetching ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="w-5 h-5 animate-spin text-primary" />
                </div>
              ) : (
                <div className="max-h-[400px] overflow-y-auto pr-1">
                  <DocumentList documents={documents} onDelete={handleDelete} />
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
