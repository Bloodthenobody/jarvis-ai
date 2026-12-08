import { useCallback, useEffect, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Loader2, PanelLeft, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { base44 } from "@/api/base44Client";
import { createChatThread, sendChatMessage } from "@/lib/server-fns";
import { useAuth } from "@/lib/AuthContext";
import { PERSONAS, useMode } from "@/lib/mode";
import { useLanguage } from "@/lib/i18n";
import { useVoiceChat } from "@/hooks/useVoiceChat";
import ThreadList from "@/components/chat/ThreadList";
import MessageBubble from "@/components/chat/MessageBubble";
import ChatComposer from "@/components/chat/ChatComposer";
import ModeToggle from "@/components/shell/ModeToggle";
import ArcReactor from "@/components/shell/ArcReactor";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";

export const Route = createFileRoute("/_authed/chat")({
  ssr: false,
  head: () => ({ meta: [{ title: "AI Chat — JARVIS AS 2.0" }] }),
  component: ChatPage,
});

const SUGGESTIONS = {
  jarvis: [
    "Build me a €900 gaming PC for Minecraft and GTA V",
    "Explain what a PSU does, simply",
    "Which GPU is better value under €300?",
  ],
  ultron: [
    "Rank these GPUs by performance per euro",
    "Will a Ryzen 5 5600 bottleneck an RTX 4060?",
    "Cut my €1200 build down to €800 without losing FPS",
  ],
};

function ChatPage() {
  const { mode } = useMode();
  const { user } = useAuth();
  const { language, t } = useLanguage();
  const persona = PERSONAS[mode];

  const [threads, setThreads] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [sheetOpen, setSheetOpen] = useState(false);
  const bottomRef = useRef(null);
  const writeVersion = useRef(0);
  const handleSendRef = useRef(null);
  const voice = useVoiceChat({
    onTranscript: (text) => handleSendRef.current?.(text),
  });

  const loadThreads = useCallback(async () => {
    const page = await base44.entities.ChatThread.list({ sort: "-updated_date", limit: 100 });
    const items = page?.items || [];
    setThreads(items);
    return items;
  }, []);

  useEffect(() => {
    let alive = true;
    loadThreads().then((items) => {
      if (!alive) return;
      setActiveId((current) => current || items[0]?.id || null);
    });
    const draft = window.sessionStorage.getItem("jarvis-draft");
    if (draft) {
      setInput(draft);
      window.sessionStorage.removeItem("jarvis-draft");
    }
    return () => {
      alive = false;
    };
  }, [loadThreads]);

  useEffect(() => {
    if (!activeId) {
      setMessages([]);
      return;
    }
    let alive = true;
    const version = writeVersion.current;
    setLoadingMessages(true);
    base44.entities.ChatMessage
      .filter({ thread_id: activeId }, { sort: "created_date", limit: 200 })
      .then((page) => {
        if (alive && writeVersion.current === version) setMessages(page?.items || []);
      })
      .finally(() => {
        if (alive) setLoadingMessages(false);
      });
    return () => {
      alive = false;
    };
  }, [activeId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, sending]);

  useEffect(() => {
    handleSendRef.current = handleSend;
  });

  // When voice mode is turned on in an empty conversation, JARVIS greets you aloud.
  useEffect(() => {
    if (!voice.voiceMode || loadingMessages || messages.length > 0) return;
    voice.speak("Hello sir, how can I help you today?", mode).catch((err) =>
      toast.error(err?.message || "Voice reply failed."),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voice.voiceMode]);

  const activeThread = threads.find((thread) => thread.id === activeId) || null;

  const handleSend = async (text) => {
    if (sending) return;
    setError("");
    setSending(true);
    setInput("");
    writeVersion.current += 1;
    let threadId = activeId;
    try {
      if (!threadId) {
        const personaThread = threads.find((thread) => thread.kind === "persona" && thread.mode === mode);
        if (personaThread) {
          threadId = personaThread.id;
          setActiveId(personaThread.id);
        } else {
          const thread = await createChatThread({ data: { mode, kind: "persona" } });
          threadId = thread.id;
          setThreads((prev) => [thread, ...prev]);
          setActiveId(thread.id);
        }
      }
      const optimistic = { id: `pending-${Date.now()}`, role: "user", content: text, mode };
      setMessages((prev) => [...prev, optimistic]);
      const result = await sendChatMessage({
        data: {
          threadId,
          content: text,
          mode,
          language,
          verbosity: user?.ai_verbosity || "balanced",
          voice: voice.voiceMode,
        },
      });
      const saved = await base44.entities.ChatMessage.filter(
        { thread_id: threadId },
        { sort: "created_date", limit: 200 },
      );
      writeVersion.current += 1;
      setMessages(saved?.items || []);
      await loadThreads();
      if (voice.voiceMode && result?.reply) {
        voice.speak(result.reply, mode).catch((err) => toast.error(err?.message || "Voice failed."));
      }
    } catch (err) {
      setMessages((prev) => prev.filter((m) => !String(m.id).startsWith("pending-")));
      setError(err?.message || "The AI could not answer. Please try again.");
    } finally {
      setSending(false);
    }
  };

  const handleNew = async () => {
    try {
      const thread = await createChatThread({ data: { mode, kind: "custom" } });
      setThreads((prev) => [thread, ...prev]);
      setActiveId(thread.id);
      setSheetOpen(false);
    } catch (err) {
      toast.error(err?.message || "Could not create a new chat.");
    }
  };

  const handleRename = async (id, title) => {
    setThreads((prev) => prev.map((thread) => (thread.id === id ? { ...thread, title } : thread)));
    await base44.entities.ChatThread.update(id, { title });
  };

  const handleDelete = async (id) => {
    await base44.entities.ChatMessage.deleteMany({ thread_id: id });
    await base44.entities.ChatThread.delete(id);
    setThreads((prev) => {
      const next = prev.filter((thread) => thread.id !== id);
      if (activeId === id) setActiveId(next[0]?.id || null);
      return next;
    });
  };

  const visibleThreads = search.trim()
    ? threads.filter((thread) => thread.title?.toLowerCase().includes(search.trim().toLowerCase()))
    : threads;

  const list = (
    <ThreadList
      threads={visibleThreads}
      activeId={activeId}
      onSelect={(id) => {
        setActiveId(id);
        setSheetOpen(false);
      }}
      onNew={handleNew}
      onRename={handleRename}
      onDelete={handleDelete}
      search={search}
      onSearch={setSearch}
    />
  );

  return (
    <div className="flex h-[calc(100dvh-56px)] md:h-[100dvh]">
      <div className="hidden w-64 shrink-0 border-r border-mode/15 bg-sidebar/40 lg:block">{list}</div>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center gap-2 border-b border-mode/15 bg-background/70 px-3 py-2.5 backdrop-blur">
          <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Conversations">
                <PanelLeft className="h-4 w-4" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-[280px] border-mode/20 bg-sidebar p-0">
              {list}
            </SheetContent>
          </Sheet>
          <div className="min-w-0 flex-1">
            <p className="truncate font-display text-[12px] uppercase tracking-[0.18em] text-foreground">
              {activeThread?.title || t("chat.title", "AI Chat")}
            </p>
            <p className="truncate font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
              {persona.name} · {persona.tagline}
            </p>
          </div>
          <ModeToggle compact />
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-4">
          <div className="mx-auto flex max-w-3xl flex-col gap-4">
            {loadingMessages && (
              <div className="flex items-center justify-center gap-2 py-6 text-xs text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" /> Loading history…
              </div>
            )}

            {!loadingMessages && messages.length === 0 && (
              <div className="flex flex-col items-center py-8 text-center">
                <ArcReactor size={84} letter={persona.letter} />
                <p className="mt-5 font-display text-sm uppercase tracking-[0.2em] text-foreground">
                  {persona.name} online
                </p>
                <p className="mt-2 max-w-md text-xs leading-relaxed text-muted-foreground">
                  {t("chat.empty", "Start a conversation. Your history is saved to your account.")}
                </p>
                <div className="mt-5 w-full">
                  <MessageBubble
                    message={{ role: "assistant", content: "Hello Tony Stark, how can I help you today?" }}
                    mode={mode}
                  />
                </div>
                <div className="mt-5 grid w-full max-w-xl gap-2 sm:grid-cols-3">
                  {SUGGESTIONS[mode].map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      onClick={() => handleSend(suggestion)}
                      className="rounded-lg border border-mode/20 bg-card/50 px-3 py-2.5 text-left text-[11px] leading-relaxed text-muted-foreground transition hover:border-mode/50 hover:text-foreground"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((message) => (
              <MessageBubble key={message.id} message={message} mode={message.mode || mode} />
            ))}

            {sending && (
              <div className="flex items-center gap-2 pl-10 text-[11px] text-muted-foreground">
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> {t("chat.thinking", "AI is analysing…")}
              </div>
            )}
            <div ref={bottomRef} />
          </div>
        </div>

        <ChatComposer
          value={input}
          onChange={setInput}
          onSend={handleSend}
          sending={sending}
          hint={mode === "ultron" ? "State your objective…" : "Ask JARVIS anything…"}
          voice={voice}
        />

        {error && (
          <div className="flex items-center gap-2 border-t border-destructive/30 bg-destructive/10 px-4 py-2 text-[11px] text-destructive">
            <TriangleAlert className="h-3.5 w-3.5 shrink-0" /> {error}
          </div>
        )}
      </div>
    </div>
  );
}
