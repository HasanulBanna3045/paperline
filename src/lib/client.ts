import type { DocMeta } from "./cols";

export type { DocMeta };
export type Note = { x: number; y: number; w: number; h: number };
export type Ann = {
  id: string;
  documentId: string;
  page: number;
  type: "highlight" | "underline" | "bold" | "strike" | "note" | string;
  rects: { x: number; y: number; w: number; h: number }[];
  text: string;
  color: string;
  note: string;
  createdAt: string | Date;
};
export type Clip = {
  id: string;
  documentId: string | null;
  documentTitle: string;
  page: number;
  text: string;
  note: string;
  pinned: boolean;
  kind: string;
  createdAt: string | Date;
};
export type ChatMsg = {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string | Date;
};
export type Deck = {
  id: string;
  title: string;
  subject: string;
  documentId: string | null;
  accent: string;
  total: number;
  seen: number;
  mastered: number;
  createdAt: string | Date;
};
export type Card = {
  id: string;
  deckId: string;
  front: string;
  back: string;
  source: string;
  box: number;
  reviews: number;
  lapses: number;
  lastReviewed: string | Date | null;
  createdAt: string | Date;
};

async function call<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { ...(init?.body && !(init.body instanceof FormData) ? { "content-type": "application/json" } : {}), ...(init?.headers || {}) },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string })?.error || `Request failed (${res.status})`);
  return data as T;
}

export const api = {
  get: <T>(url: string) => call<T>(url),
  post: <T>(url: string, body?: unknown) =>
    call<T>(url, { method: "POST", body: body === undefined ? undefined : JSON.stringify(body) }),
  put: <T>(url: string, body?: unknown) =>
    call<T>(url, { method: "PUT", body: body === undefined ? undefined : JSON.stringify(body) }),
  patch: <T>(url: string, body: unknown) => call<T>(url, { method: "PATCH", body: JSON.stringify(body) }),
  del: <T>(url: string, body?: unknown) =>
    call<T>(url, { method: "DELETE", body: body === undefined ? undefined : JSON.stringify(body) }),
  upload: <T>(url: string, form: FormData) => call<T>(url, { method: "POST", body: form }),
};

export function formatBytes(n: number) {
  if (!n) return "0 KB";
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

export function timeAgo(input: string | Date) {
  const t = new Date(input).getTime();
  const s = Math.max(1, Math.round((Date.now() - t) / 1000));
  if (s < 60) return `${s}s ago`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  if (d < 7) return `${d}d ago`;
  return new Date(input).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
}

export const HIGHLIGHTS = [
  { name: "Yellow", value: "#fde047" },
  { name: "Mint", value: "#86efac" },
  { name: "Sky", value: "#93c5fd" },
  { name: "Rose", value: "#fca5a5" },
  { name: "Lilac", value: "#c084fc" },
];
