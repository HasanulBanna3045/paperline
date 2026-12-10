/**
 * Paperline Study Engine
 * ---------------------------------------------------------------------------
 * A deterministic, offline "study AI" that works on the text the reader has
 * extracted from the PDF. It does extractive summarisation, key-term mining,
 * cloze flashcards, MCQ generation and retrieval-based question answering, and
 * wraps every answer in Bangla scaffolding so a Bangla-medium student can follow
 * the reasoning while the technical terms stay in English.
 *
 * If OPENAI_API_KEY (or PAPERLINE_AI_KEY) is configured, /api/ai prefers the
 * remote model and falls back to this engine on any error.
 */

const STOP = new Set(
  `a about above after again against all am an and any are as at be because been before being below between both but by can cannot could did do does doing down during each few for from further had has have having he her here hers herself him himself his how i if in into is it its itself just me more most my myself no nor not of off on once only or other our ours ourselves out over own same she should so some such their theirs them themselves then there these they this those through to too under until up very was we were what when where which while who whom why will with would you your yours yourself yourselves also than then thus however therefore may might must shall via etc one two three`.split(
    /\s+/,
  ),
);

export function sentences(text: string): string[] {
  return text
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?;])\s+(?=[A-Z0-9"'(])/)
    .map((s) => s.trim())
    .filter((s) => s.split(" ").length >= 5);
}

const words = (s: string) => s.toLowerCase().match(/[a-z][a-z-]{2,}/g) ?? [];

export function termFrequency(text: string) {
  const counts = new Map<string, number>();
  for (const w of words(text)) {
    if (STOP.has(w) || w.length < 4) continue;
    counts.set(w, (counts.get(w) ?? 0) + 1);
  }
  return counts;
}

/** Noun-phrase-ish candidates: capitalised bigrams + frequent lowercase terms. */
export function keyTerms(text: string, n = 12) {
  const counts = termFrequency(text);
  const caps =
    text.match(/\b([A-Z][a-z]{3,}(?:\s+(?:of|the|and)?\s*[a-z]{3,})?)\b/g) ?? [];
  const capCounts = new Map<string, number>();
  for (const c of caps) {
    const k = c.toLowerCase();
    capCounts.set(c, (capCounts.get(c) ?? 0) + 1);
  }
  const ranked = [
    ...[...capCounts.entries()].filter(([, v]) => v > 1).map(([k, v]) => [k, v + 2] as const),
    ...[...counts.entries()].map(([k, v]) => [k, v] as const),
  ].sort((a, b) => b[1] - a[1]);
  return ranked.slice(0, n).map(([k]) => k);
}

/** LexRank-ish extractive summary: score sentences by term overlap. */
export function summarize(text: string, max = 4): string[] {
  const s = sentences(text);
  if (!s.length) return [];
  const total = termFrequency(text);
  const scores = s.map((sentence, i) => {
    const local = termFrequency(sentence);
    let score = 0;
    for (const [w, c] of local) score += (total.get(w) ?? 0) * c;
    score /= Math.sqrt(words(sentence).length + 1);
    return { sentence, i, score };
  });
  return scores
    .sort((a, b) => b.score - a.score)
    .slice(0, Math.min(max, s.length))
    .sort((a, b) => a.i - b.i)
    .map((x) => x.sentence);
}

export function outline(text: string, max = 6): { head: string; body: string }[] {
  const s = sentences(text);
  return s.slice(0, max).map((sentence) => {
    const [head, ...rest] = sentence.split(/[:,;]/);
    return { head: head.trim().slice(0, 68), body: sentence };
  });
}

/** Cloze deletion cards: blank out the most salient term of a sentence. */
export function clozeCards(text: string, n = 4): { front: string; back: string }[] {
  const terms = keyTerms(text, 25);
  const out: { front: string; back: string }[] = [];
  for (const s of sentences(text)) {
    if (out.length >= n) break;
    if (s.length < 60 || s.length > 260) continue;
    const found = terms.find((t) => s.toLowerCase().includes(t.toLowerCase()));
    if (!found) continue;
    const re = new RegExp(`\\b${found.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
    const blanked = s.replace(re, "______");
    if (blanked === s) continue;
    out.push({ front: blanked, back: found });
  }
  return out;
}

export function mcq(text: string, n = 3): {
  question: string;
  options: string[];
  answer: number;
  why: string;
}[] {
  const terms = keyTerms(text, 40);
  const cards = clozeCards(text, n * 2);
  return cards.slice(0, n).map((c, idx) => {
    const distractors: string[] = [];
    for (const t of terms) {
      if (distractors.length >= 3) break;
      if (t.toLowerCase() === c.back.toLowerCase()) continue;
      if (distractors.some((d) => d.toLowerCase() === t.toLowerCase())) continue;
      if (Math.abs(t.length - c.back.length) > 8) continue;
      distractors.push(t);
    }
    const options = [c.back, ...distractors];
    for (let i = options.length - 1; i > 0; i--) {
      const j = (idx * 7 + i * 13) % (i + 1);
      [options[i], options[j]] = [options[j], options[i]];
    }
    return {
      question: c.front,
      options,
      answer: options.findIndex((o) => o.toLowerCase() === c.back.toLowerCase()),
      why: `Context: "${c.front.replace("______", c.back)}"`,
    };
  });
}

/** Turn a dense passage into short study lines with Bangla scaffolding. */
export function simplify(text: string): string {
  const s = sentences(text);
  const picks = s.slice(0, 6);
  const lines = picks.map((x, i) => `${i + 1}. ${x}`);
  const terms = keyTerms(text, 5);
  return [
    "সহজ কথায় — এই অংশের মূল কথা:",
    "",
    ...lines,
    "",
    terms.length
      ? `মুখস্থ রাখার টার্মস: ${terms.map((t) => `\`${t}\``).join(", ")}`
      : "",
    "",
    "পরীক্ষার কোণ: উপরের প্রতিটি লাইনকে একটি করে ২ নম্বরের উত্তর হিসেবে লেখা যায়।",
  ]
    .filter((l) => l !== undefined)
    .join("\n");
}

/** Retrieval based QA over the whole document text. */
export function answer(question: string, docText: string, docTitle: string): string {
  const s = sentences(docText);
  if (!s.length) {
    return "এই ডকুমেন্টের টেক্সট এখনো ইনডেক্স হয়নি। PDF টা একবার ওপেন করলেই টেক্সট লেয়ার তৈরি হয়ে যাবে, তারপর আবার জিজ্ঞেস করুন।";
  }
  const q = words(question);
  const scored = s
    .map((sentence, i) => {
      let hits = 0;
      for (const w of q) if (sentence.toLowerCase().includes(w)) hits += 1;
      return { sentence, i, hits };
    })
    .filter((x) => x.hits > 0)
    .sort((a, b) => b.hits - a.hits || a.i - b.i)
    .slice(0, 3)
    .sort((a, b) => a.i - b.i);

  if (!scored.length) {
    return `উত্তর সরাসরি "${docTitle}" এর টেক্সটে খুঁজে পাওয়া যায়নি।\n\nহয়তো প্রশ্নটা অন্য চ্যাপ্টারের — প্রশ্নের কী-ওয়ার্ড বদলে আবার চেষ্টা করতে পারেন, অথবা সঠিক প্যারাগ্রাফটা highlight করে "Ask AI" চাপুন।`;
  }

  const first = scored[0].sentence;
  const terms = keyTerms(first, 4);
  return [
    `প্রশ্নের উত্তর — ${docTitle}:`,
    "",
    ...scored.map((x, i) => `${i + 1}. ${x.sentence}`),
    "",
    terms.length ? `কী-ওয়ার্ড: ${terms.map((t) => `**${t}**`).join(", ")}` : "",
    "",
    "মনে রাখার উপায়: উপরের বাক্যগুলোকে ৩টি বুলেটে ভাগ করে উদাহরণ যোগ করলে ৫ নম্বরের প্রশ্নের জন্য যথেষ্ট।",
  ]
    .filter(Boolean)
    .join("\n");
}

export function titleCaseFrom(text: string, max = 46) {
  const clean = text.replace(/\s+/g, " ").trim();
  const short = clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
  return short.charAt(0).toUpperCase() + short.slice(1);
}
