"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ClipboardList, Copy, Filter, Loader2, Search, Sparkles, X } from "lucide-react";
import { Button, Chip, EmptyState, Input, Modal, Rich, Spinner, useToast } from "./ui";
import { ClipCard } from "./clip-card";
import { api, type Clip } from "@/lib/client";

export function ClipsBoard({ clips: initial, docs }: { clips: Clip[]; docs: { id: string; title: string }[] }) {
  const [clips, setClips] = useState(initial);
  const [q, setQ] = useState("");
  const [docId, setDocId] = useState("all");
  const [ask, setAsk] = useState<{ clip: Clip; reply: string; loading: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const { push } = useToast();
  const router = useRouter();

  const view = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return clips.filter(
      (c) =>
        (docId === "all" || c.documentId === docId) &&
        (!needle || c.text.toLowerCase().includes(needle) || c.documentTitle.toLowerCase().includes(needle) || c.note.toLowerCase().includes(needle)),
    );
  }, [clips, q, docId]);

  const run = async (clip: Clip, mode: string) => {
    setAsk({ clip, reply: "", loading: true });
    try {
      const res = await api.post<{ reply: string; cards?: unknown[] }>("/api/ai", {
        mode,
        text: clip.text,
        documentId: clip.documentId,
        question: mode === "ask" ? "এই অংশটা সহজ করে বুঝিয়ে বলো" : undefined,
      });
      setAsk({ clip, reply: res.reply, loading: false });
      if (mode === "cards") {
        push({ title: "Flashcard তৈরি হয়েছে", tone: "good" });
        router.refresh();
      }
    } catch (e) {
      setAsk({ clip, reply: e instanceof Error ? e.message : "ব্যর্থ", loading: false });
    }
  };

  const copyAll = async () => {
    setBusy(true);
    const text = view.map((c, i) => `${i + 1}. ${c.text}\n   — ${c.documentTitle}, p.${c.page}`).join("\n\n");
    try {
      await navigator.clipboard.writeText(text);
      push({ title: `${view.length}টি clip কপি হয়েছে`, desc: "যেখানে খুশি paste করুন", tone: "good" });
    } catch {
      push({ title: "কপি ব্যর্থ", tone: "bad" });
    }
    setBusy(false);
  };

  const week = clips.filter((c) => Date.now() - +new Date(c.createdAt) < 7 * 864e5).length;

  return (
    <div className="mx-auto w-full max-w-[1180px] px-4 py-6 sm:px-6 sm:py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[26px] font-semibold">Clip stack</h1>
          <p className="mt-1 text-sm text-ink2 font-bengali">
            কপি করা প্রতিটা অংশ এখানে জমা থাকে — {clips.length} টি clip, {week} টি এই সপ্তাহে।
          </p>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="soft" loading={busy} onClick={copyAll} disabled={!view.length}>
            <Copy size={14} /> সব কপি
          </Button>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink3" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="clip টেক্সটে খুঁজুন…" className="pl-9" />
        </div>
        <div className="inline-flex items-center gap-1.5 text-xs text-ink3">
          <Filter size={13} />
        </div>
        <select
          value={docId}
          onChange={(e) => setDocId(e.target.value)}
          className="h-10 rounded-xl border border-line bg-panel px-3 text-sm outline-none focus:border-brand/60"
        >
          <option value="all">সব PDF</option>
          {docs.map((d) => (
            <option key={d.id} value={d.id}>
              {d.title.slice(0, 40)}
            </option>
          ))}
        </select>
      </div>

      {view.length === 0 ? (
        <div className="mt-8">
          {clips.length === 0 ? (
            <EmptyState
              icon={<ClipboardList size={22} />}
              title="Clip stack এখনো খালি"
              desc="যেকোনো PDF খুলে টেক্সট সিলেক্ট করে Copy করুন — সঙ্গে সঙ্গে এখানে চলে আসবে।"
            />
          ) : (
            <EmptyState
              icon={<Search size={22} />}
              title="এই ফিল্টারে কিছু নেই"
              desc="সার্চ মুছে ফেলুন অথবা অন্য PDF বেছে নিন।"
              action={
                <Button size="sm" variant="soft" onClick={() => { setQ(""); setDocId("all"); }}>
                  <X size={14} /> রিসেট
                </Button>
              }
            />
          )}
        </div>
      ) : (
        <div className="mt-6 grid gap-3 lg:grid-cols-2">
          {view.map((c, i) => (
            <ClipCard
              key={c.id}
              clip={c}
              index={i}
              onChange={(nc) => setClips((prev) => prev.map((x) => (x.id === nc.id ? nc : x)))}
              onRemove={(id) => setClips((prev) => prev.filter((x) => x.id !== id))}
              onAsk={(clip) => run(clip, "ask")}
            />
          ))}
        </div>
      )}

      <Modal open={!!ask} onClose={() => setAsk(null)} title="Study AI" desc={ask ? `“${ask.clip.text.slice(0, 70)}…”` : ""} wide>
        {ask?.loading ? (
          <div className="flex items-center gap-2 py-8 text-sm text-ink2">
            <Spinner size={16} /> বাক্যগুলো বিশ্লেষণ হচ্ছে…
          </div>
        ) : (
          <div className="max-h-[50vh] overflow-y-auto rounded-xl border border-line bg-panel2 p-3.5">
            <Rich text={ask?.reply ?? ""} />
          </div>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          <Button size="sm" variant="soft" onClick={() => ask && run(ask.clip, "summarize")}>
            {ask?.loading ? <Loader2 size={14} className="spin" /> : <Sparkles size={14} />} Summarise
          </Button>
          <Button size="sm" variant="soft" onClick={() => ask && run(ask.clip, "cards")}>
            Flashcard বানাও
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={async () => {
              if (!ask?.reply) return;
              await navigator.clipboard.writeText(ask.reply);
              push({ title: "উত্তর কপি হয়েছে", tone: "good" });
            }}
          >
            <Copy size={14} /> Reply কপি
          </Button>
          {ask && !ask.loading && (
            <Chip tone="brand">
              {ask.clip.documentTitle} · p.{ask.clip.page}
            </Chip>
          )}
        </div>
      </Modal>
    </div>
  );
}
