"use client";

export default function SetupBanner() {
  return (
    <div className="min-h-screen bg-[#050c1a] flex items-center justify-center p-6">
      {/* Ambient glow */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[600px] h-[400px] bg-blue-600/10 rounded-full blur-3xl" />
      </div>

      <div className="relative w-full max-w-2xl">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2 mb-4">
            <div className="w-10 h-10 rounded-xl bg-blue-600/20 border border-blue-500/30 flex items-center justify-center">
              <span className="text-xl">🧠</span>
            </div>
            <h1 className="text-2xl font-bold text-white tracking-tight">MediMind Lite</h1>
          </div>
          <div className="inline-flex items-center gap-2 bg-amber-500/10 border border-amber-500/30 text-amber-400 text-sm px-4 py-2 rounded-full">
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
            Environment variables not configured
          </div>
        </div>

        {/* Main card */}
        <div className="bg-white/[0.03] border border-white/10 rounded-2xl p-8 backdrop-blur-sm shadow-[0_0_40px_rgba(59,130,246,0.08)]">
          <h2 className="text-lg font-semibold text-white mb-1">
            Setup Required
          </h2>
          <p className="text-slate-400 text-sm mb-6">
            Create a <code className="text-blue-400 bg-blue-400/10 px-1.5 py-0.5 rounded font-mono text-xs">.env.local</code> file
            in your project root with the following keys:
          </p>

          {/* Steps */}
          <div className="space-y-4">
            {/* Step 1 */}
            <div className="flex gap-4">
              <div className="flex-shrink-0 w-7 h-7 rounded-full bg-blue-600/20 border border-blue-500/40 text-blue-400 text-xs font-bold flex items-center justify-center">1</div>
              <div className="flex-1">
                <p className="text-sm font-medium text-slate-200 mb-1">Get Firebase credentials</p>
                <p className="text-xs text-slate-500">
                  Go to <span className="text-blue-400">console.firebase.google.com</span> → your project →
                  Project Settings → General → Your apps → SDK config
                </p>
              </div>
            </div>

            {/* Step 2 */}
            <div className="flex gap-4">
              <div className="flex-shrink-0 w-7 h-7 rounded-full bg-blue-600/20 border border-blue-500/40 text-blue-400 text-xs font-bold flex items-center justify-center">2</div>
              <div className="flex-1">
                <p className="text-sm font-medium text-slate-200 mb-1">Get a Groq API key</p>
                <p className="text-xs text-slate-500">
                  Visit <span className="text-blue-400">console.groq.com</span> → API Keys → Create new key (free tier available)
                </p>
              </div>
            </div>

            {/* Step 3 */}
            <div className="flex gap-4">
              <div className="flex-shrink-0 w-7 h-7 rounded-full bg-blue-600/20 border border-blue-500/40 text-blue-400 text-xs font-bold flex items-center justify-center">3</div>
              <div className="flex-1">
                <p className="text-sm font-medium text-slate-200 mb-2">Create <code className="text-blue-400 bg-blue-400/10 px-1 py-0.5 rounded font-mono text-xs">.env.local</code> in the project root</p>
                <pre className="bg-[#050c1a] border border-white/10 rounded-xl p-4 text-xs text-slate-300 font-mono overflow-x-auto leading-relaxed">{`# Firebase (from Firebase Console)
NEXT_PUBLIC_FIREBASE_API_KEY=AIza...
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=your-app.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=your-project-id
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=your-app.appspot.com
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=123456789
NEXT_PUBLIC_FIREBASE_APP_ID=1:123...

# Firebase Admin (Service Account JSON → Project Settings → Service accounts)
FIREBASE_ADMIN_PROJECT_ID=your-project-id
FIREBASE_ADMIN_CLIENT_EMAIL=firebase-adminsdk@...iam.gserviceaccount.com
FIREBASE_ADMIN_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\\n...\\n-----END PRIVATE KEY-----\\n"

# Groq (console.groq.com)
GROQ_API_KEY=gsk_...

# ChromaDB (run: docker run -p 8000:8000 chromadb/chroma)
CHROMA_URL=http://localhost:8000`}</pre>
              </div>
            </div>

            {/* Step 4 */}
            <div className="flex gap-4">
              <div className="flex-shrink-0 w-7 h-7 rounded-full bg-blue-600/20 border border-blue-500/40 text-blue-400 text-xs font-bold flex items-center justify-center">4</div>
              <div className="flex-1">
                <p className="text-sm font-medium text-slate-200 mb-1">Restart the dev server</p>
                <code className="text-xs text-slate-400 bg-white/5 border border-white/10 px-3 py-1.5 rounded-lg font-mono block">
                  npm run dev
                </code>
              </div>
            </div>
          </div>

          {/* Tip */}
          <div className="mt-6 p-3 bg-blue-600/5 border border-blue-500/20 rounded-xl flex gap-3">
            <span className="text-blue-400 flex-shrink-0">💡</span>
            <p className="text-xs text-slate-400">
              After adding <code className="text-blue-400 font-mono">.env.local</code>, Next.js will automatically pick up the variables on the next server restart.
              No rebuild needed.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
