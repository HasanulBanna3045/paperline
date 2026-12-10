"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  BookMarked,
  Check,
  ClipboardList,
  Plus,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { Button, Chip, EmptyState, Field, IconBtn, Input, Modal, useToast } from "./ui";
import { api, timeAgo, type Card, type Deck } from "@/lib/client";

type DeckRow = Deck & { total: number; seen: number; mastered: number };

export function Flashcards({ decks: initialDecks, cards: initialCards }: { decks: DeckRow[]; cards: Card[] }) {
  const [decks, setDecks] = useState(initialDecks);
  const [cards, setCards] = useState(initialCards);
  const [open, setOpen] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ front: "", back: "" });
  const [review, setReview] = useState<{ queue: Card[]; i: number; flipped: boolean; done: number } | null>(null);
  const { push } = useToast();
  const router = useRouter();

  const deckCards = (id: string) => cards.filter((c) => c.deckId === id);
  const active = decks.find((d) => d.id === open);
  const totals = useMemo(
    () => ({
      decks: decks.length,
      cards: cards.length,
      mastered: cards.filter((c) => c.box >= 4).length,
      fresh: cards.filter((c) => !c.lastReviewed).length,
    }),
    [decks, cards],
  );

  const createDeck = async () => {
    const title = name.trim();
    if (title.length < 2) return;
    setName("");
    setCreating(false);
    try {
      const { deck } = await api.post<{ deck: Deck }>("/api/decks", { title });
      setDecks((p) => [{ ...deck, total: 0, seen: 0, mastered: 0 }, ...p]);
      push({ title: "ডেক তৈরি হয়েছে", tone: "good" });
    } catch (e) {
      push({ title: "হয়নি", desc: e instanceof Error ? e.message : "", tone: "bad" });
    }
  };

  const deleteDeck = async (id: string) => {
    const snapshot = decks;
    setDecks((p) => p.filter((d) => d.id !== id));
    setCards((p) => p.filter((c) => c.deckId !== id));
    if (open === id) setOpen(null);
    try {
      await api.del(`/api/decks/${id}`);
    } catch {
      setDecks(snapshot);
    }
  };

  const addCard = async () => {
    if (!form.front.trim() || !form.back.trim()) return;
    setAdding(true);
    const deckId = open ?? decks[0]?.id;
    if (!deckId) {
      setAdding(false);
      return push({ title: "আগে একটি deck বানান", tone: "bad" });
    }
    try {
      const { card } = await api.post<{ card: Card }>("/api/cards", { ...form, deckId });
      setCards((p) => [card, ...p]);
      setDecks((p) => p.map((d) => (d.id === deckId ? { ...d, total: d.total + 1 } : d)));
      setForm({ front: "", back: "" });
      push({ title: "কার্ড যোগ হয়েছে", tone: "good" });
    } catch (e) {
      push({ title: "যোগ হয়নি", desc: e instanceof Error ? e.message : "", tone: "bad" });
    } finally {
      setAdding(false);
    }
  };

  const deleteCard = async (id: string) => {
    const snapshot = cards;
    setCards((p) => p.filter((c) => c.id !== id));
    try {
      await api.del(`/api/cards/${id}`);
    } catch {
      setCards(snapshot);
    }
  };

  const grade = async (g: number) => {
    if (!review) return;
    const card = review.queue[review.i];
    const next = { ...card, box: g >= 2 ? Math.min(5, card.box + 1) : Math.max(1, card.box - 1), reviews: card.reviews + 1, lastReviewed: new Date().toISOString() };
    setCards((p) => p.map((c) => (c.id === card.id ? next : c)));
    api.patch(`/api/cards/${card.id}`, { grade: g }).catch(() => {});
    if (g === 1) setReview({ ...review, queue: [...review.queue, card], i: review.i + 1 });
    else if (review.i + 1 >= review.queue.length) setReview({ ...review, i: review.i + 1, flipped: false, done: review.done + 1 });
    else setReview({ ...review, i: review.i + 1, flipped: false, done: review.done + 1 });
  };

  const startReview = (deckId?: string) => {
    const pool = (deckId ? deckCards(deckId) : cards).slice();
    if (!pool.length) return push({ title: "এই deck এ কার্ড নেই", tone: "bad" });
    pool.sort((a, b) => (a.lastReviewed ? 1 : 0) - (b.lastReviewed ? 1 : 0) + Math.random() - 0.5);
    setReview({ queue: pool, i: 0, flipped: false, done: 0 });
  };

  /* ------------------------------------------------------------ review mode */
  if (review) {
    const card = review.queue[review.i];
    const finished = !card;
    return (
      <div className="mx-auto flex h-full w-full max-w-[900px] flex-col items-center justify-center px-4 py-8">
        {finished ? (
          <div className="w-full max-w-md rounded-2xl border border-line bg-panel p-8 text-center">
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-good/12 text-good">
              <Check size={26} />
            </div>
            <h2 className="mt-4 font-display text-xl font-semibold">Session শেষ!</h2>
            <p className="mt-1.5 text-sm text-ink2 font-bengali">{review.done} টি কার্ড রিভিউ করেছেন — বক্স লেভেল আপডেট হয়েছে।</p>
            <div className="mt-5 flex justify-center gap-2">
              <Button size="sm" variant="soft" onClick={() => setReview(null)}>
                <ArrowLeft size={14} /> Deck এ ফিরুন
              </Button>
              <Button size="sm" onClick={() => startReview(open ?? undefined)}>
                <RefreshCw size={14} /> আবার শুরু
              </Button>
            </div>
          </div>
        ) : (
          <div className="w-full">
            <div className="mb-4 flex items-center justify-between text-xs text-ink3">
              <span>
                {review.i + 1} / {review.queue.length} · {active?.title ?? "All decks"}
              </span>
              <button onClick={() => setReview(null)} className="inline-flex items-center gap-1 hover:text-ink">
                <X size={13} /> Exit
              </button>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-panel3">
              <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${(review.i / review.queue.length) * 100}%` }} />
            </div>

            <button
              onClick={() => setReview({ ...review, flipped: !review.flipped })}
              className="mt-6 flex min-h-[300px] w-full flex-col items-center justify-center gap-4 rounded-3xl border border-line bg-panel p-8 text-center shadow-xl transition-transform active:scale-[.995]"
            >
              <Chip tone="brand">box {card.box}</Chip>
              <p className="font-display text-[22px] font-semibold leading-snug">{review.flipped ? card.back : card.front}</p>
              <p className="text-xs text-ink3">{review.flipped ? "উত্তর দেখা শেষ — নিচে grade করুন" : "দেখতে ক্লিক করুন"}</p>
            </button>

            <div className="mt-5 grid grid-cols-3 gap-2">
              <Button variant="danger" size="sm" onClick={() => grade(1)}>
                <RotateCcw size={14} /> Again
              </Button>
              <Button variant="soft" size="sm" onClick={() => grade(2)}>
                Hard
              </Button>
              <Button size="sm" onClick={() => grade(3)}>
                <Check size={14} /> Know it
              </Button>
            </div>
            <p className="mt-3 text-center text-[11px] text-ink3">Space = flip · 1/2/3 = grade</p>
          </div>
        )}
      </div>
    );
  }

  /* ------------------------------------------------------------- deck view */
  if (active) {
    const list = deckCards(active.id);
    return (
      <div className="mx-auto w-full max-w-[1080px] px-4 py-6 sm:px-6">
        <button onClick={() => setOpen(null)} className="inline-flex items-center gap-1.5 text-sm text-ink2 hover:text-ink">
          <ArrowLeft size={15} /> সব deck
        </button>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="font-display text-[24px] font-semibold">{active.title}</h1>
            <p className="mt-1 text-sm text-ink2">
              {list.length} কার্ড · {list.filter((c) => c.box >= 4).length} mastered · {list.filter((c) => !c.lastReviewed).length} new
            </p>
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant="soft" onClick={() => deleteDeck(active.id)}>
              <Trash2 size={14} /> Delete deck
            </Button>
            <Button size="sm" onClick={() => startReview(active.id)} disabled={!list.length}>
              <Sparkles size={14} /> Review শুরু
            </Button>
          </div>
        </div>

        <div className="mt-5 rounded-2xl border border-line bg-panel p-3">
          <div className="grid gap-2 sm:grid-cols-[1.1fr_1fr_auto]">
            <Input value={form.front} onChange={(e) => setForm({ ...form, front: e.target.value })} placeholder="প্রশ্ন / front" />
            <Input value={form.back} onChange={(e) => setForm({ ...form, back: e.target.value })} placeholder="উত্তর / back" />
            <Button size="md" loading={adding} onClick={addCard}>
              <Plus size={15} /> Add
            </Button>
          </div>
        </div>

        {list.length === 0 ? (
          <div className="mt-6">
            <EmptyState icon={<BookMarked size={22} />} title="এই deck এ কার্ড নেই" desc="উপরে নিজে লিখে যোগ করুন, অথবা PDF থেকে 'Flashcard বানাও' ব্যবহার করুন।" />
          </div>
        ) : (
          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((c) => (
              <div key={c.id} className="card-hover flex flex-col rounded-2xl border border-line bg-panel p-4">
                <div className="flex items-center gap-2 text-[11px] text-ink3">
                  <span className="grid h-5 w-5 place-items-center rounded-md bg-panel3 font-mono text-[10px]">{c.box}</span>
                  <Chip tone={c.source === "ai" ? "brand" : "line"}>{c.source}</Chip>
                  <span className="ml-auto">{timeAgo(c.createdAt)}</span>
                </div>
                <p className="mt-2.5 line-clamp-3 text-[14px] font-semibold leading-snug">{c.front}</p>
                <p className="mt-2 line-clamp-3 flex-1 text-[13px] text-ink2">{c.back}</p>
                <div className="mt-3 flex items-center justify-between">
                  <span className="text-[11px] text-ink3">{c.reviews} reviews · {c.lapses} lapses</span>
                  <IconBtn label="Delete card" className="h-7 w-7 hover:text-bad" onClick={() => deleteCard(c.id)}>
                    <Trash2 size={13} />
                  </IconBtn>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  /* ------------------------------------------------------------- all decks */
  return (
    <div className="mx-auto w-full max-w-[1180px] px-4 py-6 sm:px-6 sm:py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[26px] font-semibold">Flashcards</h1>
          <p className="mt-1 text-sm text-ink2 font-bengali">
            {totals.cards} টি কার্ড · {totals.mastered} mastered · {totals.fresh} এখনো দেখা হয়নি
          </p>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="soft" onClick={() => startReview()} disabled={!cards.length}>
            <Sparkles size={14} /> Quick review
          </Button>
          <Button size="sm" onClick={() => setCreating(true)}>
            <Plus size={14} /> New deck
          </Button>
        </div>
      </div>

      {decks.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            icon={<ClipboardList size={22} />}
            title="কোনো deck নেই"
            desc="PDF এ সিলেক্ট করে 'Flashcard বানাও' চাপলেই deck তৈরি হয়ে যাবে, অথবা নিজে একটা বানান।"
            action={
              <Button size="sm" onClick={() => setCreating(true)}>
                <Plus size={14} /> New deck
              </Button>
            }
          />
        </div>
      ) : (
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {decks.map((d) => {
            const pct = d.total ? Math.round((d.mastered / d.total) * 100) : 0;
            return (
              <div key={d.id} className="card-hover cursor-pointer rounded-2xl border border-line bg-panel p-4" onClick={() => setOpen(d.id)}>
                <div className="flex items-start justify-between">
                  <span className="grid h-9 w-9 place-items-center rounded-xl" style={{ background: `${d.accent}20`, color: d.accent }}>
                    <BookMarked size={17} />
                  </span>
                  <IconBtn label="Delete deck" className="h-7 w-7 hover:text-bad" onClick={(e: React.MouseEvent) => { e.stopPropagation(); deleteDeck(d.id); }}>
                    <Trash2 size={13} />
                  </IconBtn>
                </div>
                <p className="mt-3 line-clamp-2 text-[15px] font-semibold">{d.title}</p>
                <p className="mt-0.5 text-xs text-ink3">
                  {d.subject} · {d.total} কার্ড
                </p>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-panel3">
                  <div className="h-full rounded-full" style={{ width: `${pct}%`, background: d.accent }} />
                </div>
                <div className="mt-2 flex items-center justify-between text-[11px] text-ink3">
                  <span>{pct}% mastered</span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setOpen(d.id);
                      startReview(d.id);
                    }}
                    className="font-semibold text-brand hover:underline"
                  >
                    Review →
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal open={creating} onClose={() => setCreating(false)} title="নতুন deck" desc="নিজের হাতে কার্ড রাখতে deck বানান।">
        <Field label="Deck এর নাম">
          <Input autoFocus value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && createDeck()} placeholder="যেমন: Mitosis — must know" />
        </Field>
        <div className="mt-4 flex justify-end gap-2">
          <Button size="sm" variant="ghost" onClick={() => setCreating(false)}>
            বাতিল
          </Button>
          <Button size="sm" onClick={createDeck}>
            তৈরি করুন
          </Button>
        </div>
      </Modal>
      <span className="hidden">{router ? "" : ""}</span>
    </div>
  );
}
