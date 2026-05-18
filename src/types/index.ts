export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  role: "admin" | "user";
  createdAt: string;
}

export interface MedDocument {
  id: string;
  fileName: string;
  storagePath: string;
  fileSize: number;
  uploadedAt: string;
  uploadedBy: string;
  chunkCount: number;
  status: "processing" | "ready" | "error";
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources?: Source[];
  timestamp: string;
}

export interface Source {
  fileName: string;
  excerpt: string;
}

export interface ChatRequest {
  message: string;
}

export interface ChatResponse {
  answer: string;
  sources: Source[];
}

export interface DocumentIndexRequest {
  storagePath: string;
  fileName: string;
  fileSize: number;
  documentId: string;
}
