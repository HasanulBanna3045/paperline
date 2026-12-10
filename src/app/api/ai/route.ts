import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { aiMessages, cards, decks, documents } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { fail, unauthorized } from "@/lib/api";
import { answer, clozeCards, mcq, outline, simplify, summarize, titleCaseFrom } from "@/lib/study";

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const documentId = new URL(req.url).searchParams.get("documentId");
  const rows = await db
    .select()
    .from(aiMessages)
    .where(and(eq(aiMessages.userId, user.id), eq(aiMessages.documentId, documentId ?? "none")))
    .orderBy(desc(aiMessages.createdAt));
  return NextResponse.json({ messages: rows.reverse() });
}

const KEY = process.env.OPENAI_API_KEY;
const BASE = process.env.OPENAI_BASE_URL || "https://api.openai.com/v1";
const MODEL = process.env.OPENAI_MODEL || "gpt-4o-mini";

async function remote(system: string, prompt: string) {
  if (!KEY) return null;
  try {
    const r = await fetch(`${BASE}/chat/completions`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${KEY}` },
      body: JSON.stringify({
        model: MODEL,
        temperature: 0.3,
        max_tokens: 700,
        messages: [
          { role: "system", content: system },
          { role: "user", content: prompt },
        ],
      }),
    });
    if (!r.ok) return null;
    const data = await r.json();
    return String(data?.choices?.[0]?.message?.content ?? "").trim() || null;
  } catch {
    return null;
  }
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const body = await req.json().catch(() => null);
  const mode = String(body?.mode ?? "summarize");
  const text = String(body?.text ?? "").trim();
  const documentId = body?.documentId ? String(body.documentId) : null;
  const question = String(body?.question ?? "").trim();

  let doc: (typeof documents.$inferSelect & { title: string }) | null = null;
  if (documentId) {
    const rows = await db
      .select()
      .from(documents)
      .where(and(eq(documents.id, documentId), eq(documents.userId, user.id)))
      .limit(1);
    doc = rows[0] ?? null;
  }
  const corpus = doc?.extractedText?.length ? doc.extractedText : text;

  if (!text && !question && mode !== "ask") return fail("কোনো টেক্সট সিলেক্ট করা হয়নি।");

  const systemPrompt =
    "You are Paperline Study AI, a friendly tutor for Bangladeshi students. Answer in Bangla for explanations but keep every technical term, formula and definition in English exactly as written in the PDF. Be concise, use numbered points.";

  let reply = "";
  let generated: { front: string; back: string }[] = [];
  let questions: ReturnType<typeof mcq> = [];

  switch (mode) {
    case "summarize": {
      const remote1 = await remote(systemPrompt, `Summarise in 4 bullet points:\n\n${text.slice(0, 4000)}`);
      reply = remote1 ?? summarize(text, 4).map((s, i) => `${i + 1}. ${s}`).join("\n");
      break;
    }
    case "simplify": {
      const r = await remote(systemPrompt, `Explain in Bangla, terms in English:\n\n${text.slice(0, 3000)}`);
      reply = r ?? simplify(text);
      break;
    }
    case "outline": {
      reply =
        (await remote(systemPrompt, `Make a study outline:\n\n${text.slice(0, 3000)}`)) ??
        outline(text)
          .map((o) => `- **${o.head}** — ${o.body}`)
          .join("\n");
      break;
    }
    case "cards": {
      generated = clozeCards(text, Math.min(6, Math.max(3, Number(body?.count) || 4)));
      reply = generated
        .map((c, i) => `**Q${i + 1}**. ${c.front}\n→ ${c.back}`)
        .join("\n\n");
      break;
    }
    case "mcq": {
      questions = mcq(text, Math.min(5, Math.max(2, Number(body?.count) || 3)));
      reply = questions
        .map((q, i) => `**Q${i + 1}.** ${q.question}\n${q.options.map((o, j) => `   ${"ABCD"[j]}) ${o}`).join("\n")}`)
        .join("\n\n");
      break;
    }
    case "ask":
    default: {
      const q = question || text;
      const r = await remote(systemPrompt, `Document context:\n${corpus.slice(0, 6000)}\n\nQuestion: ${q}`);
      reply = r ?? answer(q, corpus, doc?.title ?? "your PDF");
      break;
    }
  }

  if (!reply) reply = "কিছু একটা সিলেক্ট করে আবার চেষ্টা করুন।";

  if (documentId) {
    await db.insert(aiMessages).values([
      {
        userId: user.id,
        documentId,
        role: "user",
        content: mode === "ask" ? question || text.slice(0, 300) : `${mode}: ${titleCaseFrom(text, 60)}`,
        meta: { mode },
      },
      { userId: user.id, documentId, role: "assistant", content: reply, meta: { mode } },
    ]);
  }

  let savedCards: (typeof cards.$inferSelect)[] = [];
  if (mode === "cards" && generated.length) {
    const deckName = doc ? `${titleCaseFrom(doc.title, 28)}` : "Quick deck";
    const [deck] = await db
      .insert(decks)
      .values({
        userId: user.id,
        title: deckName,
        subject: doc?.subject ?? "General",
        documentId,
        accent: doc?.accent ?? "#22d3ee",
      })
      .returning();
    const inserted = await db
      .insert(cards)
      .values(
        generated.map((g) => ({
          userId: user.id,
          deckId: deck.id,
          front: g.front,
          back: g.back,
          source: "ai",
        })),
      )
      .returning();
    savedCards = inserted;
    reply = `${deck.title} ডেকে ${inserted.length}টা কার্ড যোগ হয়েছে।\n\n${reply}`;
  }

  return NextResponse.json({ reply, cards: savedCards, mcq: questions, engine: KEY ? "remote+local" : "local" });
}
