'use client';

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ReceptionistSession,
  createInitialSession,
  getCompletionRatio,
  getReadableSummary,
  handleUserMessage,
  TOTAL_STEPS,
  ORDER_SUMMARY_FIELDS,
} from "@/lib/receptionist";

type MessageRole = "assistant" | "user";

type ChatMessage = {
  id: string;
  role: MessageRole;
  content: string;
};

export default function Home() {
  const initial = useMemo(() => createInitialSession(), []);
  const [session, setSession] = useState<ReceptionistSession>(initial.session);
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    const base: ChatMessage[] = [
      {
        id: "assistant-0",
        role: "assistant",
        content: initial.welcome,
      },
    ];
    if (initial.question) {
      base.push({
        id: "assistant-1",
        role: "assistant",
        content: initial.question,
      });
    }
    return base;
  });
  const sequenceRef = useRef(messages.length);
  const nextId = (role: MessageRole) => {
    const id = `${role}-${sequenceRef.current}`;
    sequenceRef.current += 1;
    return id;
  };
  const [suggestions, setSuggestions] = useState<string[]>(initial.suggestions);
  const [inputValue, setInputValue] = useState<string>("");
  const [isProcessing, setIsProcessing] = useState<boolean>(false);

  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!listRef.current) return;
    listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages]);

  const progress = Math.round(getCompletionRatio(session.order) * 100);
  const summary = getReadableSummary(session.order);

  const handleSuggestion = (suggestion: string) => {
    submitMessage(suggestion);
  };

  const submitMessage = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed || isProcessing) return;
    setIsProcessing(true);

    const userMessage: ChatMessage = {
      id: nextId("user"),
      role: "user",
      content: trimmed,
    };

    setMessages((prev) => [...prev, userMessage]);
    setInputValue("");

    const result = handleUserMessage({
      session,
      message: trimmed,
    });

    setSession(result.session);
    setSuggestions(result.suggestions);

    const assistantMessages = result.replies.map((reply) => ({
      id: nextId("assistant"),
      role: "assistant" as MessageRole,
      content: reply,
    }));

    setMessages((prev) => [...prev, ...assistantMessages]);
    setIsProcessing(false);
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    submitMessage(inputValue);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      submitMessage(inputValue);
    }
  };

  const remainingFields = useMemo(() => {
    return ORDER_SUMMARY_FIELDS.filter(({ key }) => !session.order[key]);
  }, [session.order]);

  return (
    <div className="min-h-screen bg-milky flex flex-col">
      <header className="border-b border-rose-100/50 bg-white/60 backdrop-blur">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-5">
          <div>
            <p className="text-xs uppercase tracking-[0.35em] text-rose-300">SweetSprout Bakery</p>
            <h1 className="text-2xl font-semibold text-slate-900">AI Receptionist Concierge</h1>
          </div>
          <div className="hidden md:flex flex-col items-end">
            <span className="text-sm font-medium text-slate-600">Order intake progress</span>
            <div className="mt-2 flex items-center gap-3">
              <div className="h-2 w-40 overflow-hidden rounded-full bg-rose-100">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-rose-400 via-amber-300 to-emerald-300 transition-all"
                  style={{ width: `${Math.max(8, progress)}%` }}
                />
              </div>
              <span className="text-sm font-semibold text-slate-700">{progress}%</span>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-8 md:flex-row md:px-6">
        <section className="flex h-[70vh] flex-1 flex-col rounded-3xl border border-rose-100 bg-white shadow-[0_20px_60px_-40px_rgba(244,114,182,0.8)] md:h-[75vh] md:min-h-[640px]">
          <div className="flex items-center justify-between border-b border-rose-100 px-6 py-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Chat with Sprinkles</h2>
              <p className="text-sm text-slate-500">
                I’ll collect the details and pass them to our pastry team.
              </p>
            </div>
            <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-medium uppercase tracking-wide text-emerald-700">
              Online
            </span>
          </div>

          <div ref={listRef} className="flex-1 space-y-4 overflow-y-auto px-6 py-6">
            {messages.map((message) => (
              <MessageBubble key={message.id} message={message} />
            ))}
            {isProcessing && (
              <div className="flex gap-2">
                <span className="h-8 w-8 rounded-full bg-rose-100/70" />
                <div className="flex items-center gap-2 rounded-3xl bg-rose-50 px-4 py-2 text-sm text-rose-500">
                  <span className="flex h-2 w-2 animate-bounce rounded-full bg-rose-400" />
                  <span className="flex h-2 w-2 animate-bounce delay-150 rounded-full bg-rose-400" />
                  <span className="flex h-2 w-2 animate-bounce delay-300 rounded-full bg-rose-400" />
                </div>
              </div>
            )}
          </div>

          <div className="border-t border-rose-100 bg-white px-4 pb-5 pt-4">
            {suggestions.length > 0 && (
              <div className="mb-3 flex flex-wrap gap-2">
                {suggestions.slice(0, 5).map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => handleSuggestion(suggestion)}
                    className="rounded-full border border-rose-100 bg-rose-50 px-3 py-1 text-xs font-medium text-rose-600 transition hover:border-rose-200 hover:bg-rose-100"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            )}
            <form onSubmit={handleSubmit} className="flex items-center gap-3 rounded-full border border-rose-100 bg-white px-4 py-2 shadow-sm">
              <input
                ref={inputRef}
                value={inputValue}
                onChange={(event) => setInputValue(event.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Type your response…"
                className="flex-1 border-none bg-transparent text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none"
                disabled={isProcessing}
              />
              <button
                type="submit"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-rose-500 text-white transition hover:bg-rose-400 disabled:opacity-40"
                disabled={!inputValue.trim() || isProcessing}
                aria-label="Send message"
              >
                <svg
                  viewBox="0 0 20 20"
                  fill="none"
                  className="h-4 w-4"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    d="M2.5 3.5L17.5 10L2.5 16.5L5 10L2.5 3.5Z"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M5 10H11.5"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            </form>
            <p className="mt-2 text-[11px] text-slate-400">
              Tip: you can say “start over” or “update flavor to pistachio” any time.
            </p>
          </div>
        </section>

        <aside className="flex w-full flex-col gap-4 md:w-[340px]">
          <div className="rounded-3xl border border-rose-100 bg-white/80 p-6 shadow-[0_18px_50px_-45px_rgba(244,114,182,0.8)]">
            <h3 className="text-lg font-semibold text-slate-900">Order Snapshot</h3>
            <p className="mt-2 text-sm text-slate-500">
              Sprinkles keeps this live summary synced with your chat responses.
            </p>
            <div className="mt-5 space-y-3">
              {summary.length === 0 ? (
                <p className="rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-500">
                  I’ll start filling this in as soon as you share details.
                </p>
              ) : (
                summary.map(({ label, value }) => (
                  <div key={label} className="rounded-2xl border border-rose-100 px-4 py-3">
                    <p className="text-xs uppercase tracking-wide text-rose-300">{label}</p>
                    <p className="mt-1 text-sm font-medium text-slate-800">{value}</p>
                  </div>
                ))
              )}
            </div>
          </div>
          {remainingFields.length > 0 && (
            <div className="rounded-3xl border border-emerald-100 bg-emerald-50/70 p-5 text-sm text-emerald-800">
              <h4 className="text-sm font-semibold uppercase tracking-wide text-emerald-600">
                Still to capture ({TOTAL_STEPS - summary.length})
              </h4>
              <ul className="mt-3 space-y-2">
                {remainingFields.slice(0, 5).map(({ label }) => (
                  <li key={label} className="flex items-center gap-2">
                    <span className="inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                    {label}
                  </li>
                ))}
              </ul>
              {remainingFields.length > 5 && (
                <p className="mt-2 text-xs text-emerald-600">
                  +{remainingFields.length - 5} more details queued.
                </p>
              )}
            </div>
          )}
          <div className="rounded-3xl border border-slate-100 bg-white/70 p-5">
            <h4 className="text-sm font-semibold text-slate-800">Need inspiration?</h4>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              <li>• Signature flavors: pistachio rose, brown butter maple, ube coconut.</li>
              <li>• Lead time: 3–5 days for custom pieces.</li>
              <li>• Delivery available within 10 miles (fee applies).</li>
            </ul>
          </div>
        </aside>
      </main>
    </div>
  );
}

function MessageBubble({ message }: { message: ChatMessage }) {
  const isAssistant = message.role === "assistant";
  return (
    <div className={`flex w-full gap-3 ${isAssistant ? "" : "justify-end"}`}>
      {isAssistant && <Avatar isAssistant />}
      <div
        className={`max-w-[80%] rounded-3xl px-4 py-3 text-sm leading-relaxed shadow-sm ${
          isAssistant
            ? "rounded-bl-md bg-gradient-to-br from-rose-50 via-white to-amber-50 text-slate-700"
            : "rounded-br-md bg-rose-500 text-white"
        }`}
      >
        {message.content.split("\n").map((line, index) => (
          <p key={`${message.id}-${index}`} className="whitespace-pre-wrap">
            {line}
          </p>
        ))}
      </div>
      {!isAssistant && <Avatar isAssistant={false} />}
    </div>
  );
}

function Avatar({ isAssistant }: { isAssistant: boolean }) {
  if (isAssistant) {
    return (
      <span className="mt-1 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-rose-100 bg-rose-50 text-rose-500">
        🎂
      </span>
    );
  }
  return (
    <span className="mt-1 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-800 text-sm font-semibold text-white">
      You
    </span>
  );
}
