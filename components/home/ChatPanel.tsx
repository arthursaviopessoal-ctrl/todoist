"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { Send, Sparkles, CheckCircle2, Loader2, ImagePlus, X, Trash2 } from "lucide-react";
import ReactMarkdown from "react-markdown";

type ImageAttachment = {
  base64: string;
  mediaType: string;
  preview: string;
};

type MessageContent =
  | { type: "text"; text: string }
  | { type: "image"; source: { type: "base64"; media_type: string; data: string } };

interface Message {
  role: "user" | "assistant";
  content: string | MessageContent[];
}

interface ToolResult {
  success: boolean;
  task_title?: string;
  error?: string;
}

const HISTORY_KEY = "routine-chat-history";

const SUGGESTIONS = [
  "Como está minha semana?",
  "Me ajuda a planejar amanhã",
  "Quais tarefas são urgentes?",
  "Cria 3 tarefas para hoje",
];

function getTextContent(msg: Message): string {
  if (typeof msg.content === "string") return msg.content;
  return msg.content
    .filter((b): b is { type: "text"; text: string } => b.type === "text")
    .map((b) => b.text)
    .join("");
}

const MarkdownContent = ({ content }: { content: string }) => (
  <ReactMarkdown
    components={{
      p: ({ children }) => <p className="mb-2 last:mb-0 leading-relaxed">{children}</p>,
      ul: ({ children }) => <ul className="list-disc pl-4 mb-2 space-y-1">{children}</ul>,
      ol: ({ children }) => <ol className="list-decimal pl-4 mb-2 space-y-1">{children}</ol>,
      li: ({ children }) => <li className="leading-snug">{children}</li>,
      strong: ({ children }) => <strong className="font-semibold text-white">{children}</strong>,
      em: ({ children }) => <em className="italic text-zinc-300">{children}</em>,
      h1: ({ children }) => <h1 className="text-base font-bold text-white mt-3 mb-1.5">{children}</h1>,
      h2: ({ children }) => <h2 className="text-sm font-bold text-zinc-100 mt-2 mb-1">{children}</h2>,
      h3: ({ children }) => <h3 className="text-sm font-semibold text-zinc-200 mt-2 mb-1">{children}</h3>,
      code: ({ children }) => (
        <code className="bg-zinc-800 px-1.5 py-0.5 rounded text-xs font-mono text-emerald-400">
          {children}
        </code>
      ),
      pre: ({ children }) => (
        <pre className="bg-zinc-800 rounded-lg p-3 overflow-x-auto text-xs mb-2">{children}</pre>
      ),
      blockquote: ({ children }) => (
        <blockquote className="border-l-2 border-emerald-600 pl-3 text-zinc-400 italic mb-2">
          {children}
        </blockquote>
      ),
      hr: () => <hr className="border-zinc-700 my-3" />,
    }}
  >
    {content}
  </ReactMarkdown>
);

export function ChatPanel() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [images, setImages] = useState<ImageAttachment[]>([]);
  const [streaming, setStreaming] = useState(false);
  const [toolResults, setToolResults] = useState<ToolResult[]>([]);
  const bottomRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Load history from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem(HISTORY_KEY);
      if (saved) setMessages(JSON.parse(saved));
    } catch {}
  }, []);

  // Save history to localStorage
  useEffect(() => {
    if (messages.length > 0) {
      try {
        localStorage.setItem(HISTORY_KEY, JSON.stringify(messages));
      } catch {}
    }
  }, [messages]);

  // Auto-scroll
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, streaming, toolResults]);

  // Auto-resize textarea
  useEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = `${Math.min(ta.scrollHeight, 200)}px`;
  }, [input]);

  function clearHistory() {
    setMessages([]);
    setToolResults([]);
    localStorage.removeItem(HISTORY_KEY);
  }

  async function handleImageFiles(files: FileList) {
    const newImages: ImageAttachment[] = [];
    for (const file of Array.from(files)) {
      if (!file.type.startsWith("image/")) continue;
      const base64 = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = (e) => resolve((e.target?.result as string).split(",")[1]);
        reader.readAsDataURL(file);
      });
      newImages.push({
        base64,
        mediaType: file.type,
        preview: URL.createObjectURL(file),
      });
    }
    setImages((prev) => [...prev, ...newImages]);
  }

  async function sendMessage(text: string) {
    if ((!text.trim() && images.length === 0) || streaming) return;

    // Build content
    const content: MessageContent[] = [];
    for (const img of images) {
      content.push({
        type: "image",
        source: { type: "base64", media_type: img.mediaType, data: img.base64 },
      });
    }
    if (text.trim()) {
      content.push({ type: "text", text: text.trim() });
    }

    const userMsg: Message = {
      role: "user",
      content: content.length === 1 && content[0].type === "text" ? text.trim() : content,
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInput("");
    setImages([]);
    setStreaming(true);
    setToolResults([]);

    let assistantText = "";
    setMessages((prev) => [...prev, { role: "assistant", content: "" }]);
    const assistantIndex = nextMessages.length;

    try {
      const res = await fetch("/api/chat", {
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

            if (event.type === "tool_result") {
              setToolResults((prev) => [...prev, event]);
              assistantText = "";
            }

            if (event.type === "final_text") {
              assistantText = event.text;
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

  const canSend = (input.trim().length > 0 || images.length > 0) && !streaming;

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-800 flex-shrink-0">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-600/20">
            <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
          </div>
          <div>
            <p className="text-sm font-semibold text-zinc-100">Assistente IA</p>
            <p className="text-[10px] text-emerald-500">Online · claude-sonnet-4-6</p>
          </div>
        </div>
        {messages.length > 0 && (
          <button
            onClick={clearHistory}
            className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-zinc-600 hover:text-red-400 hover:bg-zinc-800 transition-colors"
            title="Limpar conversa"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Limpar
          </button>
        )}
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-4 flex flex-col gap-3 min-h-0">
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full gap-4 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-zinc-900 border border-zinc-800">
              <Sparkles className="h-5 w-5 text-emerald-400" />
            </div>
            <div>
              <p className="text-sm font-medium text-zinc-300">Como posso te ajudar?</p>
              <p className="text-xs text-zinc-600 mt-1">
                Tenho acesso às suas tarefas, metas e hábitos.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 justify-center">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  onClick={() => sendMessage(s)}
                  className="rounded-full border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200 transition-colors"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((msg, i) => {
          const text = getTextContent(msg);
          const msgImages =
            Array.isArray(msg.content)
              ? msg.content.filter(
                  (b): b is { type: "image"; source: { type: "base64"; media_type: string; data: string } } =>
                    b.type === "image"
                )
              : [];

          return (
            <div
              key={i}
              className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"} gap-2`}
            >
              {msg.role === "assistant" && (
                <div className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-emerald-600/20 mt-1">
                  <Sparkles className="h-3 w-3 text-emerald-400" />
                </div>
              )}
              <div className="flex flex-col gap-1.5 max-w-[85%]">
                {/* Image previews in message */}
                {msgImages.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {msgImages.map((img, j) => (
                      <img
                        key={j}
                        src={`data:${img.source.media_type};base64,${img.source.data}`}
                        alt="imagem"
                        className="h-32 rounded-lg object-cover border border-zinc-700"
                      />
                    ))}
                  </div>
                )}
                {/* Text bubble */}
                {(text || (msg.role === "assistant" && streaming && i === messages.length - 1)) && (
                  <div
                    className={[
                      "rounded-2xl px-3.5 py-2.5 text-sm",
                      msg.role === "user"
                        ? "bg-emerald-600 text-white rounded-tr-sm"
                        : "bg-zinc-900 border border-zinc-800 text-zinc-200 rounded-tl-sm",
                    ].join(" ")}
                  >
                    {msg.role === "assistant" && !text && streaming ? (
                      <span className="flex items-center gap-1.5 text-zinc-500">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Pensando...
                      </span>
                    ) : msg.role === "assistant" ? (
                      <MarkdownContent content={text} />
                    ) : (
                      <span className="whitespace-pre-wrap">{text}</span>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {/* Tool result toasts */}
        {toolResults.map((r, i) => (
          <div key={i} className="flex justify-center">
            <span
              className={[
                "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs",
                r.success
                  ? "bg-emerald-500/10 text-emerald-400"
                  : "bg-red-500/10 text-red-400",
              ].join(" ")}
            >
              <CheckCircle2 className="h-3 w-3" />
              {r.success
                ? `✓ Tarefa "${r.task_title}" criada`
                : `Erro: ${r.error}`}
            </span>
          </div>
        ))}

        <div ref={bottomRef} />
      </div>

      {/* Input area */}
      <div className="px-4 pb-4 pt-2 border-t border-zinc-800 flex-shrink-0">
        {/* Image previews */}
        {images.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-2">
            {images.map((img, i) => (
              <div key={i} className="relative group">
                <img
                  src={img.preview}
                  alt="preview"
                  className="h-16 w-16 rounded-lg object-cover border border-zinc-700"
                />
                <button
                  onClick={() => setImages((prev) => prev.filter((_, j) => j !== i))}
                  className="absolute -top-1.5 -right-1.5 hidden group-hover:flex h-4 w-4 items-center justify-center rounded-full bg-red-600 text-white"
                >
                  <X className="h-2.5 w-2.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="flex items-end gap-2 rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 focus-within:border-emerald-600 transition-colors">
          {/* Image upload */}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={streaming}
            className="flex-shrink-0 mb-0.5 text-zinc-600 hover:text-zinc-400 disabled:opacity-40 transition-colors"
            title="Adicionar imagem"
          >
            <ImagePlus className="h-4 w-4" />
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => e.target.files && handleImageFiles(e.target.files)}
          />

          <textarea
            ref={textareaRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Mensagem... (Enter para enviar, Shift+Enter para nova linha)"
            rows={1}
            disabled={streaming}
            className="flex-1 resize-none bg-transparent text-sm text-zinc-200 placeholder-zinc-600 outline-none disabled:opacity-50 overflow-hidden"
            style={{ minHeight: "24px", maxHeight: "200px" }}
          />

          <button
            onClick={() => sendMessage(input)}
            disabled={!canSend}
            className="flex-shrink-0 rounded-lg p-1.5 text-emerald-500 hover:bg-emerald-600/20 disabled:text-zinc-700 disabled:hover:bg-transparent transition-colors mb-0.5"
          >
            {streaming ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
