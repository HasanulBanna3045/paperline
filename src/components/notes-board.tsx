"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Bookmark, Search, StickyNote, Trash2, X } from "lucide-react";
import { Button, Chip, EmptyState, Modal, Textarea, useToast } from "./ui";
import { api, timeAgo, type Ann } from "@/lib/client";

const ICON: Record<string, typeof Bookmark> = {
  highlight: Bookmark,
  underline: ArrowUpRight,
  bold: Bookmark,
  strike: X,
  note: StickyNote,
};

export function NotesBoard({ annotations: initial, docs }: { annotations: Ann[]; docs: { id: string; title: string; accent: string }[] }) {
  const [anns, setAnns] = useState(initial);
  const [type, setType] = useState("all");
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<Ann | null>(null);
  const [draft, setDraft] = useState("");
  const { push } = useToast();
  const router = useRouter();

  const types = ["all", "highlight", "underline", "bold", "strike", "note"];
  const view = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return anns
      .filter((a) => (type === "all" || a.type === type) && (!needle || a.text.toLowerCase().includes(needle) || a.note.toLowerCase().includes(needle)))
      .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));
  }, [anns, type, q]);

  const grouped = useMemo(() => {
    const m = new Map<string, Ann[]>();
    view.forEach((a) => m.set(a.documentId, [...(m.get(a.documentId) ?? []), a]));
    return [...m.entries()];
  }, [view]);

  const remove = async (id: string) => {
    const snapshot = anns;
    setAnns((p) => p.filter((a) => a.id !== id));
    try {
      await api.del(`/api/annotations/${id}`);
      push({ title: "মুছে ফেলা হয়েছে", tone: "good", action: { label: "Undo", run: () => setAnns(snapshot) } });
    } catch {
      setAnns(snapshot);
    }
  };

  const save = async () => {
    if (!editing) return;
    const next = { ...editing, note: draft };
    setAnns((p) => p.map((a) => (a.id === editing.id ? next : a)));
    setEditing(null);
    try {
      await api.patch(`/api/annotations/${editing.id}`, { note: draft });
      push({ title: "নোট সেভ হয়েছে", tone: "good" });
      router.refresh();
    } catch {
      push({ title: "সেভ হয়নি", tone: "bad" });
    }
  };

  return (
    <div className="mx-auto w-full max-w-[1180px] px-4 py-6 sm:px-6 sm:py-8">
      <h1 className="font-display text-[26px] font-semibold">Highlights & notes</h1>
      <p className="mt-1 text-sm text-ink2 font-bengali">
        {anns.length} টি mark — যেকোনোটাতে ক্লিক করলে ঠিক সেই পেজে নিয়ে যাবে।
      </p>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink3" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="মার্কের টেক্সটে খুঁজুন…"
            className="h-10 w-full rounded-xl border border-line bg-panel pl-9 pr-3 text-sm outline-none focus:border-brand/60"
          />
        </div>
        {types.map((t) => (
          <button
            key={t}
            onClick={() => setType(t)}
            className={`h-10 rounded-xl border px-3 text-sm font-medium capitalize ${
              type === t ? "border-brand/50 bg-brand/10 text-brand" : "border-line bg-panel text-ink2 hover:bg-panel3"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {view.length === 0 ? (
        <div className="mt-8">
          {anns.length === 0 ? (
            <EmptyState
              icon={<Bookmark size={22} />}
              title="এখনো কিছু mark করা নেই"
              desc="PDF খুলে টেক্সট সিলেক্ট করুন — highlight, underline, bold বা note সব এখানে জমা হবে।"
              action={
                <Link href="/app/library">
                  <Button size="sm">Library খুলুন</Button>
                </Link>
              }
            />
          ) : (
            <EmptyState
              icon={<Search size={22} />}
              title="এই ফিল্টারে নেই"
              desc="অন্য type বেছে নিন বা সার্চ মুছুন।"
              action={
                <Button size="sm" variant="soft" onClick={() => { setQ(""); setType("all"); }}>
                  রিসেট
                </Button>
              }
            />
          )}
        </div>
      ) : (
        <div className="mt-6 space-y-7">
          {grouped.map(([docId, list]) => {
            const doc = docs.find((d) => d.id === docId);
            return (
              <section key={docId}>
                <div className="mb-2.5 flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: doc?.accent ?? "var(--brand)" }} />
                  <h2 className="truncate text-sm font-semibold">{doc?.title ?? "Deleted document"}</h2>
                  <Chip>{list.length} marks</Chip>
                  {doc && (
                    <Link href={`/app/reader/${docId}`} className="ml-auto text-xs font-medium text-brand hover:underline">
                      Open PDF
                    </Link>
                  )}
                </div>
                <div className="grid gap-2.5 lg:grid-cols-2">
                  {list.map((a) => {
                    const Icon = ICON[a.type] ?? Bookmark;
                    return (
                      <article key={a.id} className="card-hover flex gap-3 rounded-2xl border border-line bg-panel p-3.5">
                        <span className="mt-0.5 h-full w-1 shrink-0 rounded-full" style={{ background: a.color }} />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 text-[11px] uppercase tracking-wide text-ink3">
                            <Icon size={12} /> {a.type}
                            <span>·</span>
                            <Link href={`/app/reader/${docId}?p=${a.page}`} className="font-semibold text-brand hover:underline">
                              page {a.page}
                            </Link>
                            <span className="ml-auto normal-case">{timeAgo(a.createdAt)}</span>
                          </div>
                          <p className="mt-1.5 line-clamp-3 text-[13.5px] leading-relaxed text-ink">{a.text || "(selection)"}</p>
                          {a.note ? (
                            <p className="mt-2 rounded-lg bg-panel2 px-2.5 py-1.5 text-xs text-ink2 font-bengali">{a.note}</p>
                          ) : (
                            <p className="mt-2 text-xs italic text-ink3">কোনো নোট নেই</p>
                          )}
                          <div className="mt-2 flex gap-2">
                            <button
                              onClick={() => {
                                setEditing(a);
                                setDraft(a.note);
                              }}
                              className="rounded-lg border border-line px-2 py-1 text-[11px] font-medium text-ink2 hover:border-brand/50 hover:text-brand"
                            >
                              {a.note ? "নোট এডিট" : "নোট যোগ"}
                            </button>
                            <button
                              onClick={() => remove(a.id)}
                              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-ink3 hover:text-bad"
                            >
                              <Trash2 size={12} /> Delete
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}

      <Modal open={!!editing} onClose={() => setEditing(null)} title="নোট" desc={editing?.text.slice(0, 90)}>
        <Textarea rows={5} autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="এই অংশ নিয়ে যা মনে রাখতে চান…" />
        <div className="mt-4 flex justify-end gap-2">
          <Button size="sm" variant="ghost" onClick={() => setEditing(null)}>
            বাতিল
          </Button>
          <Button size="sm" onClick={save}>
            সেভ করুন
          </Button>
        </div>
      </Modal>
    </div>
  );
}
