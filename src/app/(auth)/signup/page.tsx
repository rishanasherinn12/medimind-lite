"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { signUpWithEmail } from "@/firebase/auth";
import { useToast } from "@/hooks/useToast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Brain,
  Mail,
  Lock,
  User,
  AlertCircle,
  CheckCircle,
  Loader2,
  Activity,
} from "lucide-react";
import Link from "next/link";

export default function SignupPage() {
  const router = useRouter();
  const toast  = useToast();

  const [name,     setName]     = useState("");
  const [email,    setEmail]    = useState("");
  const [password, setPassword] = useState("");
  const [confirm,  setConfirm]  = useState("");
  const [loading,  setLoading]  = useState(false);
  const [error,    setError]    = useState("");

  const passwordsMatch = confirm.length > 0 && password === confirm;
  const passwordWeak   = password.length > 0 && password.length < 6;

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirm) { setError("Passwords do not match."); return; }
    if (password.length < 6)  { setError("Password must be at least 6 characters."); return; }

    setLoading(true);
    setError("");

    try {
      await signUpWithEmail(email, password, name.trim());
      toast.success("Account created! Welcome to MediMind.");
      router.push("/chat");
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code ?? "";
      const msg =
        code === "auth/email-already-in-use"
          ? "An account with this email already exists."
          : code === "auth/invalid-email"
          ? "Please enter a valid email address."
          : code === "auth/weak-password"
          ? "Password is too weak. Use at least 6 characters."
          : "Failed to create account. Please try again.";
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid-bg flex items-center justify-center px-4 py-16">
      <div className="fixed top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-primary/5 rounded-full blur-3xl pointer-events-none" />

      <div className="w-full max-w-md relative">
        {/* Logo */}
        <div className="flex flex-col items-center mb-8">
          <div className="relative mb-4">
            <div className="w-16 h-16 rounded-2xl bg-primary/20 border border-primary/40 shadow-glow flex items-center justify-center animate-float">
              <Brain className="w-8 h-8 text-primary-glow" />
            </div>
            <div className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-emerald-400/90 border-2 border-background flex items-center justify-center shadow-[0_0_8px_rgba(52,211,153,0.8)]">
              <Activity className="w-2 h-2 text-white" />
            </div>
          </div>
          <h1 className="text-2xl font-bold gradient-text glow-text">MediMind Lite</h1>
          <p className="text-sm text-muted mt-1">Create your account</p>
        </div>

        <Card className="shadow-glow">
          <CardHeader>
            <CardTitle>Sign up</CardTitle>
            <CardDescription>
              New accounts are created as{" "}
              <span className="text-primary-glow font-medium">user</span> role by default.
              Admins are assigned manually in Firestore.
            </CardDescription>
          </CardHeader>

          <CardContent>
            <form onSubmit={handleSignup} className="space-y-4">
              {/* Name */}
              <div className="space-y-1.5">
                <Label htmlFor="name">Full name</Label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
                  <Input
                    id="name"
                    type="text"
                    placeholder="Dr. Jane Smith"
                    className="pl-9"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    autoComplete="name"
                  />
                </div>
              </div>

              {/* Email */}
              <div className="space-y-1.5">
                <Label htmlFor="email">Email</Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
                  <Input
                    id="email"
                    type="email"
                    placeholder="doctor@hospital.com"
                    className="pl-9"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    autoComplete="email"
                  />
                </div>
              </div>

              {/* Password */}
              <div className="space-y-1.5">
                <Label htmlFor="password">Password</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
                  <Input
                    id="password"
                    type="password"
                    placeholder="Min. 6 characters"
                    className={`pl-9 ${passwordWeak ? "border-amber-500/60" : ""}`}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    autoComplete="new-password"
                  />
                </div>
                {passwordWeak && (
                  <p className="text-xs text-amber-400">Password must be at least 6 characters.</p>
                )}
              </div>

              {/* Confirm */}
              <div className="space-y-1.5">
                <Label htmlFor="confirm">Confirm password</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
                  <Input
                    id="confirm"
                    type="password"
                    placeholder="Repeat password"
                    className="pl-9 pr-9"
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                    required
                    autoComplete="new-password"
                  />
                  {confirm && (
                    <div className="absolute right-3 top-1/2 -translate-y-1/2">
                      {passwordsMatch
                        ? <CheckCircle className="w-4 h-4 text-emerald-400" />
                        : <AlertCircle className="w-4 h-4 text-red-400" />
                      }
                    </div>
                  )}
                </div>
              </div>

              {/* Inline error */}
              {error && (
                <div className="flex items-center gap-2 text-red-400 text-sm bg-red-500/10 border border-red-500/20 rounded-lg p-3 animate-fade-in">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  {error}
                </div>
              )}

              <Button type="submit" className="w-full" disabled={loading}>
                {loading
                  ? <><Loader2 className="w-4 h-4 animate-spin" /> Creating account…</>
                  : "Create Account"}
              </Button>
            </form>

            <p className="text-center text-sm text-muted mt-4">
              Already have an account?{" "}
              <Link href="/login" className="text-primary-glow hover:underline underline-offset-2">
                Sign in
              </Link>
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
