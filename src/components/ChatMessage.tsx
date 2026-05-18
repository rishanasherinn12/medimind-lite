"use client";

import { ChatMessage as ChatMessageType } from "@/types";
import { Brain, User, FileText, ChevronDown, ChevronUp } from "lucide-react";
import { useState } from "react";
import { Badge } from "./ui/badge";
import { cn } from "@/lib/utils";

interface ChatMessageProps {
  message: ChatMessageType;
}

export default function ChatMessage({ message }: ChatMessageProps) {
  const [showSources, setShowSources] = useState(false);
  const isAssistant = message.role === "assistant";

  return (
    <div
      className={cn(
        "flex gap-3 animate-slide-up",
        isAssistant ? "flex-row" : "flex-row-reverse"
      )}
    >
      {/* Avatar */}
      <div
        className={cn(
          "flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center",
          isAssistant
            ? "bg-primary/20 border border-primary/40 shadow-glow-sm"
            : "bg-surface-2 border border-border"
        )}
      >
        {isAssistant ? (
          <Brain className="w-4 h-4 text-primary-glow" />
        ) : (
          <User className="w-4 h-4 text-muted-foreground" />
        )}
      </div>

      {/* Message */}
      <div
        className={cn(
          "flex flex-col gap-2 max-w-[80%]",
          isAssistant ? "items-start" : "items-end"
        )}
      >
        <div
          className={cn(
            "rounded-2xl px-4 py-3 text-sm leading-relaxed",
            isAssistant
              ? "bg-surface/80 border border-border text-foreground-dim rounded-tl-none"
              : "bg-primary/20 border border-primary/30 text-foreground rounded-tr-none"
          )}
        >
          <p className="whitespace-pre-wrap">{message.content}</p>
        </div>

        {/* Sources */}
        {isAssistant && message.sources && message.sources.length > 0 && (
          <div className="w-full">
            <button
              onClick={() => setShowSources(!showSources)}
              className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-primary-glow transition-colors"
            >
              <FileText className="w-3 h-3" />
              {message.sources.length} source{message.sources.length > 1 ? "s" : ""}
              {showSources ? (
                <ChevronUp className="w-3 h-3" />
              ) : (
                <ChevronDown className="w-3 h-3" />
              )}
            </button>

            {showSources && (
              <div className="mt-2 space-y-2 animate-fade-in">
                {message.sources.map((source, i) => (
                  <div
                    key={i}
                    className="rounded-lg border border-border bg-surface/50 p-3"
                  >
                    <div className="flex items-center gap-2 mb-1.5">
                      <FileText className="w-3 h-3 text-accent" />
                      <Badge variant="accent" className="text-[10px]">
                        {source.fileName}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      {source.excerpt}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <span className="text-[10px] text-muted px-1">
          {new Date(message.timestamp).toLocaleTimeString("en-US", {
            hour: "2-digit",
            minute: "2-digit",
          })}
        </span>
      </div>
    </div>
  );
}
