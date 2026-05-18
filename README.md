# MediMind Lite 🧠

AI-powered RAG medical chatbot built with Next.js, Firebase, LangChain, Groq, and ChromaDB.

## Tech Stack

- **Frontend**: Next.js 14 (App Router) + TypeScript + Tailwind CSS
- **Auth & Storage**: Firebase Authentication + Firestore + Firebase Storage
- **AI/LLM**: Groq API (llama-3.3-70b)
- **Embeddings**: HuggingFace Transformers (local, no API key needed)
- **Vector Store**: ChromaDB
- **RAG Pipeline**: LangChain

---

## Prerequisites

- Node.js 18+
- Python 3.8+ (for ChromaDB server)
- Firebase project
- Groq API key (free at console.groq.com)

---

## Setup Instructions

### 1. Clone / Navigate to project

```bash
cd medimind-lite
```

### 2. Install dependencies

```bash
npm install
```

### 3. Start ChromaDB server

**Option A — Python (recommended for dev):**
```bash
pip install chromadb
chroma run --host localhost --port 8000
```

**Option B — Docker:**
```bash
docker run -p 8000:8000 chromadb/chroma
```

Keep this running in a separate terminal.

### 4. Firebase Setup

1. Go to [Firebase Console](https://console.firebase.google.com)
2. Create a new project
3. Enable **Authentication** → Email/Password sign-in
4. Enable **Firestore Database** (start in test mode initially)
5. Enable **Storage**
6. Go to **Project Settings → General** → copy the Web App config
7. Go to **Project Settings → Service Accounts** → Generate new private key (downloads JSON)

#### Firestore Security Rules (Production)
```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{uid} {
      allow read, write: if request.auth.uid == uid;
    }
    match /documents/{docId} {
      allow read: if request.auth != null;
      allow write: if false; // only server writes
    }
  }
}
```

#### Storage Rules
```
rules_version = '2';
service firebase.storage {
  match /b/{bucket}/o {
    match /documents/{allPaths=**} {
      allow read, write: if request.auth != null;
    }
  }
}
```

### 5. Environment Variables

Copy `.env.local.example` to `.env.local` and fill in your values:

```bash
cp .env.local.example .env.local
```

```env
# Firebase Client
NEXT_PUBLIC_FIREBASE_API_KEY=AIza...
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=yourproject.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=yourproject
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=yourproject.appspot.com
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=123456789
NEXT_PUBLIC_FIREBASE_APP_ID=1:123:web:abc

# Firebase Admin (from service account JSON)
FIREBASE_ADMIN_PROJECT_ID=yourproject
FIREBASE_ADMIN_CLIENT_EMAIL=firebase-adminsdk-xxx@yourproject.iam.gserviceaccount.com
FIREBASE_ADMIN_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nYOUR_KEY_HERE\n-----END PRIVATE KEY-----\n"

# Groq
GROQ_API_KEY=gsk_...

# ChromaDB
CHROMA_URL=http://localhost:8000
```

> **Note on FIREBASE_ADMIN_PRIVATE_KEY**: Copy the `private_key` field from the downloaded JSON file exactly as-is (with `\n` characters preserved), wrapped in double quotes.

### 6. Create Admin User

1. Start the app: `npm run dev`
2. Sign up at `http://localhost:3000/signup`
3. Go to Firebase Console → Firestore
4. Find your user in the `users` collection
5. Edit the `role` field from `"user"` to `"admin"`
6. Refresh the app — you'll see the Admin dashboard

### 7. Run the app

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

---

## How It Works

### RAG Pipeline

```
PDF Upload → Firebase Storage
     ↓
API Route downloads PDF
     ↓
pdf-parse extracts text
     ↓
LangChain splits into 1000-char chunks
     ↓
HuggingFace creates embeddings (all-MiniLM-L6-v2, ~22MB, auto-downloaded)
     ↓
ChromaDB stores vector embeddings
     ↓
Metadata saved to Firestore
```

### Chat Flow

```
User question
     ↓
Create embedding of question
     ↓
ChromaDB similarity search (top 5 chunks)
     ↓
Groq LLM (llama-3.3-70b) answers with context
     ↓
Response + source references shown
```

---

## Project Structure

```
src/
├── app/
│   ├── (auth)/login/     # Login page
│   ├── (auth)/signup/    # Signup page
│   ├── admin/            # Admin dashboard (upload/manage docs)
│   ├── chat/             # User chat interface
│   └── api/
│       ├── documents/    # List + index documents
│       └── chat/         # Chat with RAG
├── components/
│   ├── ui/               # Button, Card, Input, Badge, etc.
│   ├── AuthProvider.tsx  # Firebase auth context
│   ├── Navbar.tsx        # Top navigation
│   ├── ChatMessage.tsx   # Individual chat bubble
│   ├── FileUpload.tsx    # PDF drag & drop upload
│   └── DocumentList.tsx  # Admin document list
└── lib/
    ├── firebase.ts       # Firebase client SDK
    ├── firebase-admin.ts # Firebase Admin SDK
    ├── rag.ts            # RAG pipeline (index + query)
    └── utils.ts          # Helpers
```

---

## First Run Notes

- On first upload, HuggingFace will download the embedding model (~22MB). This is automatic and cached.
- ChromaDB must be running before uploading or chatting.
- The `medimind_documents` collection in ChromaDB is created automatically.

---

## Deployment (Vercel)

```bash
npm install -g vercel
vercel
```

Add all env vars in Vercel dashboard. Note: ChromaDB must be hosted (e.g., Railway, Render, or a VPS) — set `CHROMA_URL` to the hosted URL.

For hosted ChromaDB on Railway:
```bash
# Railway will expose CHROMA_URL automatically
```
