"use client";

import { useEffect, useRef, useState } from "react";
import {
  Bookmark,
  ClipboardList,
  Copy,
  Layers,
  ListChecks,
  Loader2,
  MessageSquarePlus,
  NotebookPen,
  Quote,
  Send,
  Sparkles,
  StickyNote,
  Trash2,
  Wand2,
  X,
} from "lucide-react";
import { Button, Chip, EmptyState, IconBtn, Rich, Textarea, useToast } from "@/components/ui";
import { ClipCard } from "@/components/clip-card";
import { api, timeAgo, type Ann, type ChatMsg, type Clip } from "@/lib/client";

export type PaneTab = "clips" | "ai" | "notes";

const QUICK = [
  { label: "সারমারি করো", mode: "summarize", icon: Layers },
  { label: "সহজ করে বলো", mode: "simplify", icon: Sparkles },
  { label: "Flashcard বানাও", mode: "cards", icon: Bookmark },
  { label: "MCQ দাও", mode: "mcq", icon: ListChecks },
  { label: "Outline", mode: "outline", icon: Wand2 },
];

export function StudyPane({
  tab,
  setTab,
  docId,
  docTitle,
  clips,
  onClipChange,
  onClipRemove,
  onAddClip,
  flashId,
  messages,
  onMessages,
  notes,
  onNotePatch,
  onJump,
  focusText,
  setFocusText,
  onOpenMarks,
}: {
  tab: PaneTab;
  setTab: (t: PaneTab) => void;
  docId: string;
  docTitle: string;
  clips: Clip[];
  onClipChange: (c: Clip) => void;
  onClipRemove: (id: string) => void;
  onAddClip: (text: string, kind?: string) => void;
  flashId: string | null;
  messages: ChatMsg[];
  onMessages: (m: ChatMsg[]) => void;
  notes: Ann[];
  onNotePatch: (a: Ann) => void;
  onJump: (page: number) => void;
  focusText: string;
  setFocusText: (t: string) => void;
  onOpenMarks: () => void;
}) {
  const { push } = useToast();
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const docClips = clips.filter((c) => !c.documentId || c.documentId === docId);

  useEffect(() => {
    const el = scroller.current;
    if (el && tab === "ai") el.scrollTop = el.scrollHeight;
  }, [messages, tab, busy]);

  const ask = async (mode: string, text?: string, question?: string) => {
    const payload = text ?? focusText ?? "";
    if (mode !== "ask" && !payload.trim()) {
      push({ title: "আগে PDF থেকে টেক্সট সিলেক্ট করুন", tone: "bad" });
      setTab("clips");
      return;
    }
    setBusy(mode);
    setTab("ai");
    const tempUser: ChatMsg = {
      id: `tmp-u-${Date.now()}`,
      role: "user",
      content: mode === "ask" ? question || payload : `${labelFor(mode)}: ${payload.slice(0, 90)}${payload.length > 90 ? "…" : ""}`,
      createdAt: new Date().toISOString(),
    };
    onMessages([...messages, tempUser]);
    try {
      const res = await api.post<{ reply: string; cards?: unknown[] }>("/api/ai", {
        mode,
        text: payload,
        question,
        documentId: docId,
      });
      onMessages([
        ...messages,
        tempUser,
        { id: `tmp-a-${Date.now()}`, role: "assistant", content: res.reply, createdAt: new Date().toISOString() },
      ]);
      if (mode === "cards" && res.cards?.length) {
        push({ title: `${res.cards.length}টি flashcard তৈরি`, desc: "Flashcards পেজে review করুন", tone: "good" });
      }
    } catch (e) {
      onMessages([
        ...messages,
        tempUser,
        { id: `tmp-a-${Date.now()}`, role: "assistant", content: `সমস্যা: ${e instanceof Error ? e.message : "unknown"}`, createdAt: new Date().toISOString() },
      ]);
    } finally {
      setBusy(null);
      setFocusText("");
    }
  };

  return (
    <div className="flex h-full flex-col border-l border-line bg-panel">
      <div className="flex items-center gap-1 border-b border-line px-2 py-2">
        {([
          { id: "clips", label: "Clips", icon: ClipboardList, n: docClips.length },
          { id: "ai", label: "Study AI", icon: Sparkles, n: null },
          { id: "notes", label: "Notes", icon: NotebookPen, n: notes.length },
        ] as const).map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg text-[13px] font-medium transition-colors ${
              tab === t.id ? "bg-brand/12 text-brand" : "text-ink2 hover:bg-panel3"
            }`}
          >
            <t.icon size={14} />
            {t.label}
            {t.n ? <span className="rounded bg-panel3 px-1 text-[10px] text-ink3">{t.n}</span> : null}
          </button>
        ))}
      </div>

      {/* ---------------------------------------------------------- clips tab */}
      {tab === "clips" && (
        <div ref={scroller} className="scroll-thin flex-1 overflow-y-auto p-3">
          <div className="mb-3 rounded-xl border border-line bg-panel2 p-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-ink3">Copy → auto stack</p>
            <p className="mt-1 text-xs leading-relaxed text-ink2 font-bengali">
              PDF এ সিলেক্ট করে <kbd className="rounded border border-line bg-panel px-1">Ctrl</kbd>+<kbd className="rounded border border-line bg-panel px-1">C</kbd> চাপলেই এখানে
              clip চলে আসবে — প্রতিটি থেকে এক ক্লিকে AI action।
            </p>
            {focusText && (
              <div className="mt-2 rounded-lg border border-brand/40 bg-brand/8 p-2 text-xs">
                <p className="mb-1.5 flex items-center gap-1 font-semibold text-brand">
                  <Quote size={11} /> Selection ready
                </p>
                <p className="line-clamp-3 text-ink2">{focusText}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {QUICK.map((a) => (
                    <button
                      key={a.mode}
                      disabled={!!busy}
                      onClick={() => ask(a.mode, focusText)}
                      className="inline-flex items-center gap-1 rounded-lg border border-line bg-panel px-2 py-1 text-[11px] font-medium hover:border-brand/50 hover:text-brand disabled:opacity-60"
                    >
                      <a.icon size={11} /> {a.label}
                    </button>
                  ))}
                  <button
                    onClick={() => onAddClip(focusText, "copy")}
                    className="inline-flex items-center gap-1 rounded-lg border border-line bg-panel px-2 py-1 text-[11px] font-medium hover:border-brand/50"
                  >
                    <Copy size={11} /> Stack
                  </button>
                </div>
              </div>
            )}
          </div>

          {docClips.length === 0 ? (
            <EmptyState
              icon={<ClipboardList size={20} />}
              title="Clip stack খালি"
              desc="PDF থেকে টেক্সট কপি করুন অথবা উপরের selection থেকে Stack চাপুন।"
            />
          ) : (
            <div className="space-y-2.5">
              {docClips.map((c, i) => (
                <div key={c.id} className={flashId === c.id ? "animate-pop" : undefined}>
                  <ClipCard
                    clip={c}
                    index={i}
                    onChange={onClipChange}
                    onRemove={onClipRemove}
                    onAsk={(clip) => {
                      setFocusText(clip.text);
                      ask("ask", clip.text, "এই অংশটা সহজ করে বুঝিয়ে বলো");
                    }}
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ------------------------------------------------------------- ai tab */}
      {tab === "ai" && (
        <>
          <div ref={scroller} className="scroll-thin flex-1 space-y-3 overflow-y-auto p-3">
            {messages.length === 0 && (
              <div className="rounded-2xl border border-dashed border-line2 bg-panel2 p-4 text-center">
                <div className="mx-auto grid h-10 w-10 place-items-center rounded-xl bg-brand/12 text-brand">
                  <MessageSquarePlus size={18} />
                </div>
                <p className="mt-2.5 text-sm font-semibold">Study AI — {docTitle.slice(0, 28)}</p>
                <p className="mt-1 text-xs leading-relaxed text-ink2 font-bengali">
                  যেকোনো লাইন highlight করে অথবা clip বেছে নিচের বাটনগুলো চাপুন। প্রশ্নও করতে পারেন বাংলায়।
                </p>
                <div className="mt-3 flex flex-wrap justify-center gap-1.5">
                  {QUICK.map((a) => (
                    <Chip key={a.mode}>{a.label}</Chip>
                  ))}
                </div>
              </div>
            )}
            {messages.map((m) => (
              <div key={m.id} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[92%] rounded-2xl border px-3 py-2.5 ${
                    m.role === "user" ? "border-brand/30 bg-brand/10" : "border-line bg-panel2"
                  }`}
                >
                  {m.role === "assistant" && (
                    <p className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold text-brand2">
                      <Sparkles size={11} /> Study AI
                    </p>
                  )}
                  <Rich text={m.content} />
                  <p className="mt-1.5 text-[10px] text-ink3">{timeAgo(m.createdAt)}</p>
                </div>
              </div>
            ))}
            {busy && (
              <div className="flex">
                <div className="dot-typing flex items-center gap-1.5 rounded-2xl border border-line bg-panel2 px-3 py-3 text-xs text-ink2">
                  <Loader2 size={13} className="spin" /> {labelFor(busy)} তৈরি হচ্ছে
                  <span>·</span>
                  <span>·</span>
                  <span>·</span>
                </div>
              </div>
            )}
          </div>
          <div className="border-t border-line p-2.5">
            <div className="mb-2 flex flex-wrap gap-1.5">
              {QUICK.slice(0, 4).map((a) => (
                <button
                  key={a.mode}
                  disabled={!!busy}
                  onClick={() => ask(a.mode)}
                  className="inline-flex items-center gap-1 rounded-lg border border-line bg-panel2 px-2 py-1 text-[11px] font-medium text-ink2 hover:border-brand/50 hover:text-brand disabled:opacity-50"
                >
                  <a.icon size={11} /> {a.label}
                </button>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!q.trim()) return;
                const question = q.trim();
                setQ("");
                ask("ask", focusText || docClips[0]?.text || "", question);
              }}
              className="flex items-end gap-2"
            >
              <Textarea
                rows={1}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) (e.target as HTMLTextAreaElement).form?.requestSubmit();
                }}
                placeholder="প্রশ্ন লিখুন… (Ctrl+Enter)"
                className="max-h-28 min-h-[40px] text-[13px]"
              />
              <Button size="sm" type="submit" loading={busy === "ask"} className="h-10 w-10 !px-0">
                <Send size={15} />
              </Button>
            </form>
          </div>
        </>
      )}

      {/* ---------------------------------------------------------- notes tab */}
      {tab === "notes" && (
        <div ref={scroller} className="scroll-thin flex-1 overflow-y-auto p-3">
          {notes.length === 0 ? (
            <EmptyState
              icon={<StickyNote size={20} />}
              title="এখনো নোট নেই"
              desc="টেক্সট সিলেক্ট করে Note আইকনে নোট লিখুন — এখানে সব একসাথে থাকবে।"
              action={
                <Button size="sm" variant="soft" onClick={onOpenMarks}>
                  <ClipboardList size={14} /> সব marks দেখুন
                </Button>
              }
            />
          ) : (
            <div className="space-y-2.5">
              {notes.map((n) => (
                <div key={n.id} className="rounded-xl border border-line bg-panel2 p-3">
                  <div className="flex items-center gap-2 text-[11px] text-ink3">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: n.color }} />
                    <button onClick={() => onJump(n.page)} className="font-semibold text-brand hover:underline">
                      Page {n.page}
                    </button>
                    <Chip>{n.type}</Chip>
                    <IconBtn label="Delete note" className="ml-auto h-6 w-6 hover:text-bad" onClick={() => onNotePatch({ ...n, note: "" })}>
                      <X size={12} />
                    </IconBtn>
                  </div>
                  <p className="mt-1.5 line-clamp-2 text-xs italic text-ink2">“{n.text.slice(0, 120)}”</p>
                  <Textarea
                    rows={2}
                    value={n.note}
                    placeholder="নোট লিখুন…"
                    onChange={(e) => onNotePatch({ ...n, note: e.target.value })}
                    onBlur={async () => {
                      try {
                        await api.patch(`/api/annotations/${n.id}`, { note: n.note });
                      } catch {
                        push({ title: "নোট সেভ হয়নি", tone: "bad" });
                      }
                    }}
                    className="mt-2 text-[13px]"
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function labelFor(mode: string | null) {
  return QUICK.find((q) => q.mode === mode)?.label ?? (mode === "ask" ? "উত্তর" : "তৈরি");
}

export function ClipDeleteButton({ onClick }: { onClick: () => void }) {
  return (
    <IconBtn label="Delete" onClick={onClick}>
      <Trash2 size={13} />
    </IconBtn>
  );
}
