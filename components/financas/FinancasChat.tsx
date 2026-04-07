"use client";

import { useState, useRef, useEffect } from "react";
import { Send, Sparkles, Loader2, Trash2, TrendingUp } from "lucide-react";
import ReactMarkdown from "react-markdown";

interface Message {
  role: "user" | "assistant";
  content: string;
}

const HISTORY_KEY = "financas-chat-history";

const SUGGESTIONS = [
  "Como está meu saldo?",
  "Quanto gastei no cartão este mês?",
  "Quais contas vencem essa semana?",
  "Posso comprar algo de R$ 500?",
  "Qual meu maior gasto por categoria?",
];

const MarkdownContent = ({ content }: { content: string }) => (
  <ReactMarkdown
    components={{
      p: ({ children }) => <p className="mb-2 last:mb-0 leading-relaxed">{children}</p>,
      ul: ({ children }) => <ul className="list-disc pl-4 mb-2 space-y-1">{children}</ul>,
      ol: ({ children }) => <ol className="list-decimal pl-4 mb-2 space-y-1">{children}</ol>,
      li: ({ children }) => <li className="leading-snug">{children}</li>,
      strong: ({ children }) => <strong className="font-semibold text-white">{children}</strong>,
      em: ({ children }) => <em className="italic text-zinc-300">{children}</em>,
      h2: ({ children }) => <h2 className="text-sm font-bold text-zinc-100 mt-2 mb-1">{children}</h2>,
      h3: ({ children }) => <h3 className="text-sm font-semibold text-zinc-200 mt-1.5 mb-1">{children}</h3>,
      code: ({ children }) => (
        <code className="bg-zinc-800 px-1.5 py-0.5 rounded text-xs font-mono text-emerald-400">
          {children}
        </code>
      ),
      blockquote: ({ children }) => (
        <blockquote className="border-l-2 border-emerald-600 pl-3 text-zinc-400 italic mb-2">
          {children}
        </blockquote>
      ),
      hr: () => <hr className="border-zinc-700 my-2" />,
    }}
  >
    {content}
  </ReactMarkdown>
);

export function FinancasChat() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(HISTORY_KEY);
      if (saved) setMessages(JSON.parse(saved));
    } catch {}
  }, []);

  useEffect(() => {
    if (messages.length > 0) {
      try { localStorage.setItem(HISTORY_KEY, JSON.stringify(messages)); } catch {}
    }
  }, [messages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, streaming]);

  useEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = `${Math.min(ta.scrollHeight, 120)}px`;
  }, [input]);

  function clearHistory() {
    setMessages([]);
    localStorage.removeItem(HISTORY_KEY);
  }

  async function sendMessage(text: string) {
    if (!text.trim() || streaming) return;

    const userMsg: Message = { role: "user", content: text.trim() };
    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInput("");
    setStreaming(true);

    let assistantText = "";
    setMessages((prev) => [...prev, { role: "assistant", content: "" }]);
    const assistantIndex = nextMessages.length;

    try {
      const res = await fetch("/api/financas-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: nextMessages }),
      });

      if (!res.ok) throw new Error("Erro na API");

      const reader = res.body!.getReader();
      const decoder = new TextDecoder();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value);
        for (const line of chunk.split("\n")) {
          if (!line.startsWith("data: ")) continue;
          try {
            const event = JSON.parse(line.slice(6));
            if (event.type === "text") {
              assistantText += event.text;
              setMessages((prev) => {
                const next = [...prev];
                next[assistantIndex] = { role: "assistant", content: assistantText };
                return next;
              });
            }
          } catch {}
        }
      }
    } catch {
      setMessages((prev) => {
        const next = [...prev];
        next[assistantIndex] = {
          role: "assistant",
          content: "Desculpe, ocorreu um erro. Tente novamente.",
        };
        return next;
      });
    } finally {
      setStreaming(false);
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input);
    }
  }

  const canSend = input.trim().length > 0 && !streaming;

  return (
    <div className="flex flex-col h-full border border-zinc-800 rounded-2xl overflow-hidden bg-zinc-950">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-800 flex-shrink-0 bg-zinc-900/60">
        <div className="flex items-center gap-2">
          <div className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-600/20">
            <TrendingUp className="h-3 w-3 text-emerald-400" />
          </div>
          <div>
            <p className="text-xs font-semibold text-zinc-100">Assistente Financeiro</p>
            <p className="text-[10px] text-emerald-500 leading-none mt-0.5">IA · acesso aos seus dados</p>
          </div>
        </div>
        {messages.length > 0 && (
          <button
            onClick={clearHistory}
            className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-zinc-600 hover:text-red-400 hover:bg-zinc-800 transition-colors"
            title="Limpar conversa"
          >
            <Trash2 className="h-3 w-3" />
            Limpar
          </button>
        )}
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-3 py-3 flex flex-col gap-3 min-h-0">
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full gap-3 text-center px-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-zinc-900 border border-zinc-800">
              <Sparkles className="h-4 w-4 text-emerald-400" />
            </div>
            <div>
              <p className="text-xs font-medium text-zinc-300">Como posso te ajudar?</p>
              <p className="text-[11px] text-zinc-600 mt-0.5">
                Tenho acesso a contas, cartões, gastos e receitas.
              </p>
            </div>
            <div className="flex flex-col gap-1.5 w-full">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  onClick={() => sendMessage(s)}
                  className="rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-[11px] text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200 transition-colors text-left"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((msg, i) => (
          <div
            key={i}
            className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"} gap-2`}
          >
            {msg.role === "assistant" && (
              <div className="flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full bg-emerald-600/20 mt-1">
                <Sparkles className="h-2.5 w-2.5 text-emerald-400" />
              </div>
            )}
            <div
              className={[
                "rounded-2xl px-3 py-2 text-xs max-w-[88%]",
                msg.role === "user"
                  ? "bg-emerald-600 text-white rounded-tr-sm"
                  : "bg-zinc-900 border border-zinc-800 text-zinc-200 rounded-tl-sm",
              ].join(" ")}
            >
              {msg.role === "assistant" && !msg.content && streaming && i === messages.length - 1 ? (
                <span className="flex items-center gap-1.5 text-zinc-500">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  Analisando...
                </span>
              ) : msg.role === "assistant" ? (
                <MarkdownContent content={msg.content} />
              ) : (
                <span className="whitespace-pre-wrap">{msg.content}</span>
              )}
            </div>
          </div>
        ))}

        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="px-3 pb-3 pt-2 border-t border-zinc-800 flex-shrink-0">
        <div className="flex items-end gap-2 rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 focus-within:border-emerald-600 transition-colors">
          <textarea
            ref={textareaRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Pergunte sobre seus gastos..."
            rows={1}
            disabled={streaming}
            className="flex-1 resize-none bg-transparent text-xs text-zinc-200 placeholder-zinc-600 outline-none disabled:opacity-50 overflow-hidden"
            style={{ minHeight: "20px", maxHeight: "120px" }}
          />
          <button
            onClick={() => sendMessage(input)}
            disabled={!canSend}
            className="flex-shrink-0 rounded-lg p-1.5 text-emerald-500 hover:bg-emerald-600/20 disabled:text-zinc-700 disabled:hover:bg-transparent transition-colors mb-0.5"
          >
            {streaming ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
