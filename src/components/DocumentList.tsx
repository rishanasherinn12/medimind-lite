"use client";

import { MedDocument } from "@/types";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import { FileText, Trash2, Loader2, Database, Calendar } from "lucide-react";
import { formatBytes, formatDate } from "@/lib/utils";
import { useState } from "react";

interface DocumentListProps {
  documents: MedDocument[];
  onDelete: (id: string) => Promise<void>;
}

export default function DocumentList({ documents, onDelete }: DocumentListProps) {
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this document and all its indexed data?")) return;
    setDeletingId(id);
    await onDelete(id);
    setDeletingId(null);
  };

  if (documents.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <div className="w-12 h-12 rounded-full bg-surface-2 border border-border flex items-center justify-center mb-3">
          <Database className="w-5 h-5 text-muted" />
        </div>
        <p className="text-sm font-medium text-muted-foreground">No documents uploaded yet</p>
        <p className="text-xs text-muted mt-1">Upload a PDF to start indexing medical data</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {documents.map((doc) => (
        <div
          key={doc.id}
          className="flex items-center gap-3 p-3.5 rounded-xl border border-border bg-surface/50 hover:bg-surface-2/50 transition-all duration-200 group animate-fade-in"
        >
          {/* Icon */}
          <div className="flex-shrink-0 w-9 h-9 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center">
            <FileText className="w-4 h-4 text-primary-glow" />
          </div>

          {/* Info */}
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-foreground truncate">{doc.fileName}</p>
            <div className="flex items-center gap-2 mt-0.5 flex-wrap">
              <span className="text-xs text-muted flex items-center gap-1">
                <Calendar className="w-3 h-3" />
                {formatDate(doc.uploadedAt)}
              </span>
              <span className="text-muted text-xs">·</span>
              <span className="text-xs text-muted">{formatBytes(doc.fileSize)}</span>
              {doc.chunkCount > 0 && (
                <>
                  <span className="text-muted text-xs">·</span>
                  <span className="text-xs text-muted">{doc.chunkCount} chunks</span>
                </>
              )}
            </div>
          </div>

          {/* Status */}
          <Badge
            variant={
              doc.status === "ready"
                ? "success"
                : doc.status === "processing"
                ? "warning"
                : "error"
            }
          >
            {doc.status}
          </Badge>

          {/* Delete */}
          <Button
            variant="destructive"
            size="icon"
            className="w-8 h-8 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0"
            onClick={() => handleDelete(doc.id)}
            disabled={deletingId === doc.id}
          >
            {deletingId === doc.id ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Trash2 className="w-3.5 h-3.5" />
            )}
          </Button>
        </div>
      ))}
    </div>
  );
}
