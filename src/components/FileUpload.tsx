"use client";

import { useState, useRef, DragEvent, ChangeEvent } from "react";
import { useAuth } from "./AuthProvider";
import { useToast } from "@/hooks/useToast";
import { Button } from "./ui/button";
import { Upload, FileText, X, CheckCircle, AlertCircle, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface FileUploadProps {
  onUploadComplete: () => void;
}

type UploadState = "idle" | "uploading" | "processing" | "done" | "error";

export default function FileUpload({ onUploadComplete }: FileUploadProps) {
  const { user }  = useAuth();
  const toast     = useToast();

  const [dragging,    setDragging]    = useState(false);
  const [file,        setFile]        = useState<File | null>(null);
  const [uploadState, setUploadState] = useState<UploadState>("idle");
  const [progress,    setProgress]    = useState(0);
  const [errorMsg,    setErrorMsg]    = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  // ── Drag & drop ──────────────────────────────────────────────────────────
  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const dropped = e.dataTransfer.files[0];
    if (dropped?.type === "application/pdf") {
      setFile(dropped);
    } else {
      toast.error("Only PDF files are supported.");
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (selected) setFile(selected);
  };

  // ── Upload ────────────────────────────────────────────────────────────────
  const handleUpload = async () => {
    if (!file || !user) return;

    console.log("[FileUpload] handleUpload called", { fileName: file.name, uid: user.uid });

    setUploadState("uploading");
    setProgress(0);
    setErrorMsg("");

    try {
      // Build FormData — send the file directly to the API route.
      // This bypasses Firebase Storage client-side upload (which requires
      // storage security rules and can stall at 0%). The API handles
      // everything server-side via the Admin SDK.
      const formData = new FormData();
      formData.append("file", file);
      formData.append("fileName", file.name);
      formData.append("fileSize", String(file.size));
      formData.append("uploadedBy", user.uid);

      console.log("[FileUpload] Sending POST /api/documents (FormData)…");

      // Use XMLHttpRequest so we get real upload-progress events
      const result = await new Promise<{ success: boolean; documentId: string; chunkCount?: number }>(
        (resolve, reject) => {
          const xhr = new XMLHttpRequest();

          // Track upload progress (bytes sent to server)
          xhr.upload.addEventListener("progress", (e) => {
            if (e.lengthComputable) {
              const pct = Math.round((e.loaded / e.total) * 100);
              console.log("[FileUpload] upload progress:", pct, "%");
              setProgress(pct);
              // Switch to "processing" label once bytes are fully sent
              if (pct === 100) setUploadState("processing");
            }
          });

          xhr.addEventListener("load", () => {
            console.log("[FileUpload] XHR load, status:", xhr.status, "body:", xhr.responseText);
            try {
              const json = JSON.parse(xhr.responseText);
              if (xhr.status >= 200 && xhr.status < 300) {
                resolve(json);
              } else {
                reject(new Error(json?.error || `Server error ${xhr.status}`));
              }
            } catch {
              reject(new Error(`Unexpected response (${xhr.status})`));
            }
          });

          xhr.addEventListener("error", () => {
            console.error("[FileUpload] XHR network error");
            reject(new Error("Network error — check your connection."));
          });

          xhr.addEventListener("abort", () => reject(new Error("Upload cancelled.")));

          xhr.open("POST", "/api/documents");
          // Do NOT set Content-Type — the browser sets it with the correct boundary
          xhr.send(formData);
        }
      );

      console.log("[FileUpload] Upload complete:", result);
      setUploadState("done");
      toast.success(`"${file.name}" uploaded successfully!`);

      setTimeout(() => {
        setFile(null);
        setUploadState("idle");
        setProgress(0);
        onUploadComplete();        // refreshes the documents list
      }, 1800);

    } catch (err) {
      const msg = err instanceof Error ? err.message : "Upload failed";
      console.error("[FileUpload] error:", msg);
      setErrorMsg(msg);
      setUploadState("error");
      toast.error(msg);
    }
  };

  const reset = () => {
    setFile(null);
    setUploadState("idle");
    setProgress(0);
    setErrorMsg("");
    if (inputRef.current) inputRef.current.value = "";
  };

  return (
    <div className="space-y-4">
      {/* Drop Zone */}
      <div
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        onClick={() => !file && inputRef.current?.click()}
        className={cn(
          "relative border-2 border-dashed rounded-xl p-8 text-center transition-all duration-200 cursor-pointer",
          dragging
            ? "border-primary bg-primary/10 shadow-glow"
            : "border-border hover:border-primary/50 hover:bg-surface-2/50",
          file && "cursor-default"
        )}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,application/pdf"
          className="hidden"
          onChange={handleFileChange}
        />

        {!file ? (
          <div className="flex flex-col items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-primary/10 border border-primary/30 flex items-center justify-center">
              <Upload className="w-5 h-5 text-primary-glow" />
            </div>
            <div>
              <p className="text-sm font-medium text-foreground-dim">
                Drop a PDF here or{" "}
                <span className="text-primary-glow underline underline-offset-2">browse</span>
              </p>
              <p className="text-xs text-muted mt-1">Medical documents, research papers, guidelines…</p>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-primary/10 border border-primary/30 flex items-center justify-center flex-shrink-0">
              <FileText className="w-5 h-5 text-primary-glow" />
            </div>
            <div className="flex-1 text-left min-w-0">
              <p className="text-sm font-medium text-foreground truncate">{file.name}</p>
              <p className="text-xs text-muted">
                {(file.size / 1024 / 1024).toFixed(2)} MB · PDF
              </p>
            </div>
            {uploadState === "idle" && (
              <button
                onClick={(e) => { e.stopPropagation(); reset(); }}
                className="text-muted hover:text-red-400 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Progress & Status */}
      {uploadState !== "idle" && (
        <div className="space-y-2 animate-fade-in">
          {(uploadState === "uploading" || uploadState === "processing") && (
            <div className="w-full bg-surface-2 rounded-full h-1.5 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-primary to-accent transition-all duration-300 rounded-full"
                style={{ width: uploadState === "processing" ? "100%" : `${progress}%` }}
              />
            </div>
          )}
          <div className="flex items-center gap-2 text-xs">
            {uploadState === "uploading" && (
              <>
                <Loader2 className="w-3.5 h-3.5 text-primary animate-spin" />
                <span className="text-muted-foreground">Uploading… {Math.round(progress)}%</span>
              </>
            )}
            {uploadState === "processing" && (
              <>
                <Loader2 className="w-3.5 h-3.5 text-accent animate-spin" />
                <span className="text-muted-foreground">Indexing with AI… this may take a moment</span>
              </>
            )}
            {uploadState === "done" && (
              <>
                <CheckCircle className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-emerald-400">Document uploaded successfully!</span>
              </>
            )}
            {uploadState === "error" && (
              <>
                <AlertCircle className="w-3.5 h-3.5 text-red-400" />
                <span className="text-red-400">{errorMsg}</span>
              </>
            )}
          </div>
        </div>
      )}

      {/* Action buttons */}
      {file && uploadState === "idle" && (
        <Button onClick={handleUpload} className="w-full gap-2 animate-fade-in">
          <Upload className="w-4 h-4" />
          Upload &amp; Index Document
        </Button>
      )}
      {uploadState === "error" && (
        <Button variant="outline" onClick={reset} className="w-full">
          Try Again
        </Button>
      )}
    </div>
  );
}
