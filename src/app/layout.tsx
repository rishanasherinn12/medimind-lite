import type { Metadata } from "next";
import "./globals.css";
import { AuthProvider } from "@/components/AuthProvider";
import Navbar from "@/components/Navbar";
import SetupBanner from "@/components/SetupBanner";
import { ToastProvider } from "@/components/ui/Toaster";

export const metadata: Metadata = {
  title: "MediMind Lite — AI Medical Assistant",
  description: "Intelligent RAG-powered medical document assistant",
};

const isConfigured = Boolean(process.env.NEXT_PUBLIC_FIREBASE_API_KEY);

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="dark">
      <body>
        <ToastProvider>
          {isConfigured ? (
            <AuthProvider>
              <Navbar />
              <main>{children}</main>
            </AuthProvider>
          ) : (
            <SetupBanner />
          )}
        </ToastProvider>
      </body>
    </html>
  );
}
