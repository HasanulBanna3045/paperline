"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ClipboardList, Download, LogOut, Palette, Trash2, X } from "lucide-react";
import { Button, Chip, Field, Input, useToast } from "./ui";
import { api, formatBytes } from "@/lib/client";

const ACCENTS = ["#6366f1", "#10b981", "#f59e0b", "#ec4899", "#0ea5e9", "#8b5cf6", "#f43f5e", "#14b8a6"];

export function SettingsForm({
  user,
  counts,
  clips,
}: {
  user: { name: string; email: string; accent: string };
  counts: { documents: number; clips: number; annotations: number; cards: number; bytes: number };
  clipsList?: unknown[];
  clips: { id: string; text: string; documentTitle: string; page: number }[];
}) {
  const router = useRouter();
  const { push } = useToast();
  const [name, setName] = useState(user.name);
  const [accent, setAccent] = useState(user.accent);
  const [busy, setBusy] = useState(false);
  const [theme, setTheme] = useState(typeof document !== "undefined" ? document.documentElement.getAttribute("data-theme") : "dark");
  const [wipe, setWipe] = useState(false);

  const save = async () => {
    setBusy(true);
    try {
      await api.patch("/api/user", { name, accent });
      push({ title: "প্রোফাইল আপডেট হয়েছে", tone: "good" });
      router.refresh();
    } catch (e) {
      push({ title: "সেভ হয়নি", desc: e instanceof Error ? e.message : "", tone: "bad" });
    } finally {
      setBusy(false);
    }
  };

  const exportClips = () => {
    const text = clips.map((c, i) => `${i + 1}. ${c.text}\n   — ${c.documentTitle}, p.${c.page}`).join("\n\n");
    const blob = new Blob([`Paperline clip stack (${clips.length})\n\n${text}`], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "paperline-clips.txt";
    a.click();
    URL.revokeObjectURL(url);
    push({ title: "Export শুরু", desc: `${clips.length} টি clip`, tone: "good" });
  };

  const clearClips = async () => {
    for (const c of clips) await api.del(`/api/clips/${c.id}`).catch(() => {});
    setWipe(false);
    push({ title: "Clip stack পরিষ্কার", tone: "good" });
    router.refresh();
  };

  return (
    <div className="mx-auto w-full max-w-[820px] px-4 py-6 sm:px-6 sm:py-8">
      <h1 className="font-display text-[26px] font-semibold">Settings</h1>
      <p className="mt-1 text-sm text-ink2 font-bengali">প্রোফাইল, থিম আর ডেটা — সব এক জায়গায়।</p>

      <section className="mt-6 rounded-2xl border border-line bg-panel p-5">
        <h2 className="text-sm font-semibold">প্রোফাইল</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label="নাম">
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="ইমেইল" hint="ইমেইল পরিবর্তন এখন বন্ধ আছে">
            <Input value={user.email} disabled />
          </Field>
        </div>
        <div className="mt-4">
          <span className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-ink2">
            <Palette size={13} /> Accent
          </span>
          <div className="flex flex-wrap gap-2">
            {ACCENTS.map((c) => (
              <button
                key={c}
                onClick={() => setAccent(c)}
                className="grid h-9 w-9 place-items-center rounded-xl border-2 transition-transform hover:scale-105"
                style={{ background: `${c}22`, borderColor: accent === c ? c : "transparent", color: c }}
              >
                {accent === c && <Check size={15} />}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-5 flex items-center gap-2">
          <Button size="sm" loading={busy} onClick={save}>
            পরিবর্তন সেভ
          </Button>
          <Chip tone="good">{Math.round((name.length / 60) * 100)}% profile</Chip>
        </div>
      </section>

      <section className="mt-5 rounded-2xl border border-line bg-panel p-5">
        <h2 className="text-sm font-semibold">Appearance</h2>
        <div className="mt-3 flex gap-2">
          {(["dark", "light"] as const).map((t) => (
            <button
              key={t}
              onClick={() => {
                setTheme(t);
                document.documentElement.setAttribute("data-theme", t);
                localStorage.setItem("pl-theme", t);
              }}
              className={`flex-1 rounded-xl border p-3 text-left text-sm transition-colors ${theme === t ? "border-brand/60 bg-brand/8" : "border-line hover:bg-panel3"}`}
            >
              <span className="block font-semibold capitalize">{t} mode</span>
              <span className="mt-0.5 block text-xs text-ink3 font-bengali">
                {t === "dark" ? "রাতের পড়া — চোখে আরাম" : "দিনের আলোয় পরিষ্কার"}
              </span>
            </button>
          ))}
        </div>
      </section>

      <section className="mt-5 rounded-2xl border border-line bg-panel p-5">
        <h2 className="text-sm font-semibold">ডেটা</h2>
        <div className="mt-3 grid gap-2 sm:grid-cols-4">
          {[
            ["PDF", counts.documents],
            ["Marks", counts.annotations],
            ["Clips", counts.clips],
            ["Cards", counts.cards],
          ].map(([l, n]) => (
            <div key={l as string} className="rounded-xl border border-line bg-panel2 p-3">
              <p className="font-display text-xl font-semibold">{n as number}</p>
              <p className="text-xs text-ink3">{l as string}</p>
            </div>
          ))}
        </div>
        <p className="mt-2 text-xs text-ink3">Storage used ≈ {formatBytes(counts.bytes)}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button size="sm" variant="soft" onClick={exportClips} disabled={!clips.length}>
            <Download size={14} /> Export clips (.txt)
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setWipe(true)} disabled={!clips.length}>
            <Trash2 size={14} /> Clear clip stack
          </Button>
        </div>
      </section>

      <section className="mt-5 rounded-2xl border border-line bg-panel p-5">
        <h2 className="text-sm font-semibold">Account</h2>
        <p className="mt-1.5 text-sm text-ink2 font-bengali">
          সাইন আউট করলে আপনার সব PDF, highlight আর clip নিরাপদে সেভ থাকবে — আবার লগইন করলেই ফিরে পাবেন।
        </p>
        <Button
          size="sm"
          variant="outline"
          className="mt-4"
          onClick={async () => {
            await api.post("/api/auth/logout");
            router.push("/login");
            router.refresh();
          }}
        >
          <LogOut size={14} /> Sign out
        </Button>
      </section>

      <Modal2 open={wipe} onClose={() => setWipe(false)} onConfirm={clearClips} count={clips.length} />
      <span className="hidden">
        <ClipboardList />
        <X />
      </span>
    </div>
  );
}

function Modal2({ open, onClose, onConfirm, count }: { open: boolean; onClose: () => void; onConfirm: () => void; count: number }) {
  return (
    <div className={open ? "fixed inset-0 z-[70] flex items-center justify-center p-6" : "hidden"}>
      {open && <div className="absolute inset-0 bg-black/60" onClick={onClose} />}
      <div className="animate-pop relative w-full max-w-sm rounded-2xl border border-line bg-panel p-5">
        <h3 className="font-display text-lg font-semibold">Clip stack মুছে ফেলবেন?</h3>
        <p className="mt-1 text-sm text-ink2 font-bengali">{count} টি clip স্থায়ীভাবে মুছে যাবে। আগে export করে নিন।</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button size="sm" variant="ghost" onClick={onClose}>
            বাতিল
          </Button>
          <Button size="sm" variant="danger" onClick={onConfirm}>
            <Trash2 size={14} /> Delete {count}
          </Button>
        </div>
      </div>
    </div>
  );
}
