import Link from "next/link";
import { and, asc, count, desc, eq, isNull, sql } from "drizzle-orm";
import {
  ArrowRight,
  Bookmark,
  ClipboardList,
  FileText,
  Flame,
  Layers,
  Plus,
  Sparkles,
} from "lucide-react";
import { db } from "@/db";
import { annotations, cards, clips, decks, documents } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { publicDocs } from "@/lib/cols";
import { Button, Chip } from "@/components/ui";
import { DocCard } from "@/components/library";
import { ClipCard } from "@/components/clip-card";
import { formatBytes, timeAgo } from "@/lib/client";

export default async function DashboardPage() {
  const user = (await getCurrentUser())!;
  const uid = user.id;

  const [docRows, clipRows, annRows, deckRows, cardRows, newRows, weekClips, subjects, recentDocs] = await Promise.all([
    db.select({ n: count() }).from(documents).where(eq(documents.userId, uid)),
    db.select({ n: count() }).from(clips).where(eq(clips.userId, uid)),
    db.select({ n: count() }).from(annotations).where(eq(annotations.userId, uid)),
    db.select({ n: count() }).from(decks).where(eq(decks.userId, uid)),
    db.select({ n: count() }).from(cards).where(eq(cards.userId, uid)),
    db
      .select({ n: count() })
      .from(cards)
      .where(and(eq(cards.userId, uid), isNull(cards.lastReviewed))),
    db
      .select({ n: count() })
      .from(clips)
      .where(sql`${clips.userId} = ${uid} and ${clips.createdAt} >= now() - interval '7 days'`),
    db
      .select({ subject: documents.subject, n: count() })
      .from(documents)
      .where(eq(documents.userId, uid))
      .groupBy(documents.subject)
      .orderBy(desc(count())),
    db.select().from(documents).where(eq(documents.userId, uid)).orderBy(desc(documents.updatedAt)).limit(3),
  ]);

  const [recentClips, dueCards] = await Promise.all([
    db.select().from(clips).where(eq(clips.userId, uid)).orderBy(desc(clips.pinned), desc(clips.createdAt)).limit(4),
    db
      .select({ id: cards.id, front: cards.front, box: cards.box, deckTitle: decks.title, accent: decks.accent })
      .from(cards)
      .innerJoin(decks, eq(decks.id, cards.deckId))
      .where(and(eq(cards.userId, uid), isNull(cards.lastReviewed)))
      .orderBy(asc(cards.createdAt))
      .limit(4),
  ]);

  const totals = {
    documents: docRows[0].n,
    clips: clipRows[0].n,
    marks: annRows[0].n,
    cards: cardRows[0].n,
    decks: deckRows[0].n,
    newCards: newRows[0].n,
    weekClips: weekClips[0].n,
  };

  const hour = new Date().getHours();
  const greeting = hour < 5 ? "Late night study session" : hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  return (
    <div className="mx-auto w-full max-w-[1180px] px-4 py-6 sm:px-6 sm:py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-ink2 font-bengali">
            {greeting}, <span className="font-semibold text-ink">{user.name.split(" ")[0]}</span> 👋
          </p>
          <h1 className="mt-1 font-display text-[26px] font-semibold sm:text-[32px]">আপনার স্টাডি ওয়ার্কস্পেস</h1>
        </div>
        <div className="flex gap-2">
          <Link href="/app/library">
            <Button variant="soft" size="sm">
              <Layers size={15} /> Library
            </Button>
          </Link>
          <Link href="/app/flashcards">
            <Button size="sm">
              <Sparkles size={15} /> Review {totals.newCards > 0 && `· ${totals.newCards} new`}
            </Button>
          </Link>
        </div>
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { icon: FileText, label: "PDF লাইব্রেরি", value: totals.documents, sub: `${totals.decks} decks`, href: "/app/library", tone: "#6366f1" },
          { icon: ClipboardList, label: "Clip stack", value: totals.clips, sub: `${totals.weekClips} এই সপ্তাহে`, href: "/app/clips", tone: "#22d3ee" },
          { icon: Bookmark, label: "Marks & notes", value: totals.marks, sub: "highlight + underline", href: "/app/notes", tone: "#f59e0b" },
          { icon: Flame, label: "Cards to review", value: totals.newCards, sub: `${totals.cards} মোট কার্ড`, href: "/app/flashcards", tone: "#ec4899" },
        ].map((s) => (
          <Link key={s.label} href={s.href} className="card-hover rounded-2xl border border-line bg-panel p-4">
            <div className="flex items-center justify-between">
              <span className="grid h-9 w-9 place-items-center rounded-xl" style={{ background: `${s.tone}1f`, color: s.tone }}>
                <s.icon size={17} />
              </span>
              <ArrowRight size={15} className="text-ink3" />
            </div>
            <p className="mt-3 font-display text-[28px] font-semibold leading-none">{s.value}</p>
            <p className="mt-1.5 text-sm font-medium font-bengali">{s.label}</p>
            <p className="text-xs text-ink3 font-bengali">{s.sub}</p>
          </Link>
        ))}
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.35fr_1fr]">
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold">Continue reading</h2>
            <Link href="/app/library" className="text-sm font-medium text-brand hover:underline">
              সব দেখুন
            </Link>
          </div>
          {recentDocs.length ? (
            <div className="grid gap-3">
              {publicDocs(recentDocs).map((d) => (
                <DocCard key={d.id} doc={d} variant="row" />
              ))}
            </div>
          ) : (
            <Empty href="/app/library" label="এখনো কোনো PDF নেই — প্রথমটা আপলোড করুন" />
          )}

          <div className="mt-8 mb-3 flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold">Recent clips</h2>
            <Link href="/app/clips" className="text-sm font-medium text-brand hover:underline">
              Clip stack
            </Link>
          </div>
          {recentClips.length ? (
            <div className="grid gap-2.5">
              {recentClips.map((c) => (
                <ClipCard key={c.id} clip={c} compact />
              ))}
            </div>
          ) : (
            <Empty href="/app/library" label="PDF খুলে টেক্সট কপি করুন — এখানে জমা হবে" />
          )}
        </section>

        <aside className="space-y-6">
          <div className="rounded-2xl border border-line bg-panel p-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">Today&apos;s queue</h3>
              <Chip tone="brand">{totals.newCards} new</Chip>
            </div>
            {dueCards.length ? (
              <ul className="mt-3 space-y-2.5">
                {dueCards.map((c) => (
                  <li key={c.id} className="flex items-start gap-2.5">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: c.accent }} />
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-medium">{c.front}</p>
                      <p className="text-[11px] text-ink3">
                        {c.deckTitle} · box {c.box}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-[13px] text-ink2 font-bengali">সব কার্ড রিভিউ হয়ে গেছে — নতুন clip থেকে কার্ড বানান।</p>
            )}
            <Link href="/app/flashcards">
              <Button size="sm" className="mt-4 w-full">
                <Sparkles size={14} /> Review mode শুরু করুন
              </Button>
            </Link>
          </div>

          <div className="rounded-2xl border border-line bg-panel p-4">
            <h3 className="text-sm font-semibold">Subjects</h3>
            {subjects.length ? (
              <div className="mt-3 space-y-2.5">
                {subjects.map((s) => {
                  const pct = Math.round((s.n / Math.max(1, totals.documents)) * 100);
                  return (
                    <div key={s.subject}>
                      <div className="flex justify-between text-xs">
                        <span className="text-ink2">{s.subject}</span>
                        <span className="text-ink3">{s.n} PDF</span>
                      </div>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-panel3">
                        <div className="h-full rounded-full bg-brand" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="mt-3 text-[13px] text-ink2">No subjects yet.</p>
            )}
          </div>

          <div className="rounded-2xl border border-line bg-gradient-to-br from-panel to-panel2 p-4">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Plus size={15} className="text-brand2" /> Quick actions
            </div>
            <div className="mt-3 grid gap-2">
              {[
                { href: "/app/library?upload=1", label: "PDF আপলোড" },
                { href: "/app/clips", label: "Clip stack খুলুন" },
                { href: "/app/notes", label: "Highlights ব্রাউজ করুন" },
              ].map((a) => (
                <Link key={a.href} href={a.href} className="flex items-center justify-between rounded-xl border border-line bg-panel px-3 py-2 text-[13px] hover:border-brand/50">
                  <span className="font-bengali">{a.label}</span> <ArrowRight size={14} className="text-ink3" />
                </Link>
              ))}
            </div>
            <p className="mt-3 text-[11px] text-ink3">
              Storage: {formatBytes(docRows[0].n * 7600)} · last clip {timeAgo(new Date())}
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}

function Empty({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="flex items-center justify-between rounded-2xl border border-dashed border-line2 bg-panel2/60 px-4 py-5 text-sm text-ink2 hover:border-brand/50"
    >
      <span className="font-bengali">{label}</span>
      <ArrowRight size={15} />
    </Link>
  );
}
