"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/AuthProvider";
import ChatMessage from "@/components/ChatMessage";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { ChatMessage as ChatMessageType } from "@/types";
import { generateId } from "@/lib/utils";
import {
  Brain,
  Send,
  Loader2,
  Sparkles,
  Stethoscope,
  Pill,
  HeartPulse,
  FlaskConical,
} from "lucide-react";

const SUGGESTIONS = [
  { icon: Stethoscope, text: "What are the symptoms of diabetes?" },
  { icon: Pill, text: "What medications treat hypertension?" },
  { icon: HeartPulse, text: "How is cardiovascular disease diagnosed?" },
  { icon: FlaskConical, text: "Explain the complete blood count test." },
];

export default function ChatPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [messages, setMessages] = useState<ChatMessageType[]>([]);
  const [input, setInput] = useState("");
  const [thinking, setThinking] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [user, loading, router]);

  const scrollToBottom = useCallback(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, thinking, scrollToBottom]);

  const sendMessage = async (text: string) => {
    if (!text.trim() || thinking) return;

    const userMsg: ChatMessageType = {
      id: generateId(),
      role: "user",
      content: text.trim(),
      timestamp: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setThinking(true);
    inputRef.current?.focus();

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text.trim() }),
      });

      const data = await res.json();

      const assistantMsg: ChatMessageType = {
        id: generateId(),
        role: "assistant",
        content: res.ok
          ? data.answer
          : "I'm having trouble processing your question. Please try again.",
        sources: data.sources || [],
        timestamp: new Date().toISOString(),
      };

      setMessages((prev) => [...prev, assistantMsg]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: generateId(),
          role: "assistant",
          content: "Connection error. Please check your internet connection and try again.",
          timestamp: new Date().toISOString(),
        },
      ]);
    } finally {
      setThinking(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input);
    }
  };

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-primary" />
      </div>
    );
  }

  const isEmpty = messages.length === 0;

  return (
    <div className="min-h-screen grid-bg flex flex-col pt-16">
      {/* Background glows */}
      <div className="fixed top-1/4 left-1/4 w-[500px] h-[500px] bg-primary/4 rounded-full blur-3xl pointer-events-none" />
      <div className="fixed bottom-1/4 right-1/4 w-[400px] h-[400px] bg-accent/3 rounded-full blur-3xl pointer-events-none" />

      <div className="flex-1 flex flex-col max-w-3xl mx-auto w-full px-4 py-6 relative">
        {/* Empty State */}
        {isEmpty && (
          <div className="flex-1 flex flex-col items-center justify-center pb-8 animate-fade-in">
            <div className="relative mb-6">
              <div className="w-20 h-20 rounded-2xl bg-primary/15 border border-primary/30 shadow-glow flex items-center justify-center animate-float">
                <Brain className="w-10 h-10 text-primary-glow" />
              </div>
              <div className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-emerald-400/90 border-2 border-background flex items-center justify-center shadow-[0_0_10px_rgba(52,211,153,0.8)]">
                <Sparkles className="w-2.5 h-2.5 text-white" />
              </div>
            </div>

            <h2 className="text-xl font-bold gradient-text glow-text mb-2">
              How can I help you today?
            </h2>
            <p className="text-sm text-muted-foreground mb-8 text-center max-w-md">
              I&apos;m MediMind, your AI medical assistant. Ask me anything about the uploaded
              medical documents.
            </p>

            {/* Suggestion Chips */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 w-full max-w-lg">
              {SUGGESTIONS.map(({ icon: Icon, text }) => (
                <button
                  key={text}
                  onClick={() => sendMessage(text)}
                  className="flex items-center gap-2.5 px-4 py-3 rounded-xl border border-border bg-surface/50 hover:bg-surface-2 hover:border-primary/40 hover:shadow-glow-sm text-left text-sm text-foreground-dim hover:text-foreground transition-all duration-200 group"
                >
                  <Icon className="w-4 h-4 text-muted group-hover:text-primary-glow transition-colors flex-shrink-0" />
                  {text}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Messages */}
        {!isEmpty && (
          <div
            ref={scrollRef}
            className="flex-1 overflow-y-auto space-y-4 pb-4 pr-1"
            style={{ maxHeight: "calc(100vh - 200px)" }}
          >
            {messages.map((msg) => (
              <ChatMessage key={msg.id} message={msg} />
            ))}

            {/* Thinking indicator */}
            {thinking && (
              <div className="flex gap-3 animate-slide-up">
                <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary/20 border border-primary/40 shadow-glow-sm flex items-center justify-center">
                  <Brain className="w-4 h-4 text-primary-glow" />
                </div>
                <div className="bg-surface/80 border border-border rounded-2xl rounded-tl-none px-4 py-3 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 bg-primary/60 rounded-full animate-bounce [animation-delay:0ms]" />
                  <span className="w-1.5 h-1.5 bg-primary/60 rounded-full animate-bounce [animation-delay:150ms]" />
                  <span className="w-1.5 h-1.5 bg-primary/60 rounded-full animate-bounce [animation-delay:300ms]" />
                </div>
              </div>
            )}
          </div>
        )}

        {/* Input */}
        <div className="mt-auto pt-4">
          <div className="flex gap-2 p-3 rounded-2xl border border-border bg-surface/80 backdrop-blur-sm shadow-glow focus-within:border-primary/50 focus-within:shadow-glow transition-all duration-200">
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask about a medical condition, medication, or procedure..."
              rows={1}
              className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted resize-none outline-none leading-relaxed max-h-32 overflow-y-auto"
              style={{ minHeight: "24px" }}
            />
            <Button
              size="icon"
              className="flex-shrink-0 w-9 h-9 self-end"
              onClick={() => sendMessage(input)}
              disabled={!input.trim() || thinking}
            >
              {thinking ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
            </Button>
          </div>
          <p className="text-center text-[11px] text-muted mt-2">
            MediMind uses uploaded medical documents · Not a substitute for professional medical advice
          </p>
        </div>
      </div>
    </div>
  );
}
