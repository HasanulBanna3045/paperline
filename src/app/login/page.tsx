"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Eye, EyeOff, Sparkles, TriangleAlert } from "lucide-react";
import { Button, Field, Input, useToast } from "@/components/ui";
import { Logo } from "@/components/shell";
import { api } from "@/lib/client";

const DEMO = { email: "demo@paperline.study", password: "demo1234" };

export function AuthCard({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const { push } = useToast();
  const [email, setEmail] = useState(mode === "login" ? DEMO.email : "");
  const [name, setName] = useState("");
  const [password, setPassword] = useState(mode === "login" ? DEMO.password : "");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (mode === "signup") await api.post("/api/auth/signup", { email, name, password });
      else await api.post("/api/auth/login", { email, password });
      push({ title: mode === "signup" ? "অ্যাকাউন্ট তৈরি হয়েছে" : "স্বাগতম!", desc: "আপনার লাইব্রেরি প্রস্তুত", tone: "good" });
      router.push("/app");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "কিছু একটা সমস্যা হয়েছে।");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      {/* left: story */}
      <div className="relative hidden overflow-hidden border-r border-line bg-panel2 p-10 lg:flex lg:flex-col">
        <div
          className="pointer-events-none absolute -left-24 top-10 h-[420px] w-[420px] rounded-full opacity-40 blur-3xl"
          style={{ background: "radial-gradient(circle at 30% 30%, var(--brand), transparent 65%)" }}
        />
        <div
          className="pointer-events-none absolute -right-16 bottom-0 h-[360px] w-[360px] rounded-full opacity-40 blur-3xl"
          style={{ background: "radial-gradient(circle at 60% 40%, var(--brand-2), transparent 65%)" }}
        />
        <Link href="/" className="relative flex items-center gap-2.5">
          <Logo size={32} /> <span className="font-display text-lg font-semibold">Paperline</span>
        </Link>
        <div className="relative mt-auto max-w-md">
          <h2 className="font-display text-[34px] leading-[1.15] font-semibold">
            পড়ুন, <span className="text-brand">highlight</span> করুন, কপি করুন —
            <br /> বাকিটা Study AI সামলে নেবে।
          </h2>
          <p className="mt-4 text-[15px] leading-relaxed text-ink2 font-bengali">
            Microsoft Edge এর মতো সাফ PDF reader, কিন্তু Student দের জন্য তৈরি। যেকোনো PDF এ টেক্সট সিলেক্ট করে
            Copy করলেই সেটা ডান পাশের Clip stack এ জমা হয় — সেখান থেকে এক ক্লিকে Summary, Explanation,
            Flashcard বা MCQ.
          </p>
          <ul className="mt-7 space-y-3">
            {[
              "Highlight · Underline · Bold · Strike · Sticky note — সব sync থাকে",
              "Copy to Study AI — ক্লিপবোর্ড স্ট্যাক, CopyPilot এর মতো",
              "Auto flashcards ও spaced-repetition review",
              "Offline-first feel, আপনার অ্যাকাউন্টে স্থায়ীভাবে সেভ",
            ].map((t) => (
              <li key={t} className="flex items-start gap-2.5 text-sm text-ink2">
                <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md bg-brand/12 text-brand">
                  <Sparkles size={12} />
                </span>
                <span className="font-bengali">{t}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="relative mt-10 flex gap-6 border-t border-line pt-6 text-sm">
          {[
            ["5", "seeded study PDFs"],
            ["∞", "clips & notes"],
            ["0", "টাকা — বর্তমানে ফ্রি"],
          ].map(([n, l]) => (
            <div key={l}>
              <p className="font-display text-xl font-semibold text-ink">{n}</p>
              <p className="text-xs text-ink3">{l}</p>
            </div>
          ))}
        </div>
      </div>

      {/* right: form */}
      <div className="flex items-center justify-center p-5 sm:p-10">
        <form onSubmit={submit} className="w-full max-w-[400px]">
          <Link href="/" className="mb-8 flex items-center gap-2.5 lg:hidden">
            <Logo size={30} /> <span className="font-display text-lg font-semibold">Paperline</span>
          </Link>
          <h1 className="font-display text-2xl font-semibold">{mode === "login" ? "আবার ফিরে আসুন" : "অ্যাকাউন্ট খুলুন"}</h1>
          <p className="mt-1.5 text-sm text-ink2 font-bengali">
            {mode === "login" ? "আপনার PDF, highlight আর clip সব এখানেই আছে।" : "৩০ সেকেন্ড — ইমেইল, নাম, পাসওয়ার্ড।"}
          </p>

          <div className="mt-7 grid gap-3.5">
            {mode === "signup" && (
              <Field label="নাম">
                <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ayaan Rahman" autoComplete="name" />
              </Field>
            )}
            <Field label="ইমেইল">
              <Input value={email} onChange={(e) => setEmail(e.target.value)} type="email" placeholder="you@university.edu" autoComplete="email" />
            </Field>
            <Field label="পাসওয়ার্ড" hint={mode === "signup" ? "কমপক্ষে ৮ অক্ষর" : undefined}>
              <div className="relative">
                <Input
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  type={show ? "text" : "password"}
                  placeholder="••••••••"
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                  className="pr-11"
                />
                <button
                  type="button"
                  onClick={() => setShow((s) => !s)}
                  className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-ink3 hover:bg-panel3 hover:text-ink"
                >
                  {show ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </Field>
          </div>

          {error && (
            <p className="mt-3 flex items-center gap-2 rounded-xl border border-bad/30 bg-bad/10 px-3 py-2 text-sm text-bad">
              <TriangleAlert size={15} /> {error}
            </p>
          )}

          <Button type="submit" loading={busy} className="mt-5 w-full">
            {mode === "login" ? "Log in" : "Sign up free"} <ArrowRight size={16} />
          </Button>

          {mode === "login" && (
            <button
              type="button"
              onClick={() => {
                setEmail(DEMO.email);
                setPassword(DEMO.password);
              }}
              className="mt-3 w-full rounded-xl border border-dashed border-line2 px-3 py-2.5 text-left text-xs text-ink2 transition-colors hover:border-brand/50 hover:text-ink"
            >
              <span className="font-semibold text-ink">Demo account</span> — {DEMO.email} / {DEMO.password} (এখানে ক্লিক করলে বসে যাবে)
            </button>
          )}

          <p className="mt-6 text-center text-sm text-ink2">
            {mode === "login" ? (
              <>
                অ্যাকাউন্ট নেই?{" "}
                <Link href="/signup" className="font-semibold text-brand hover:underline">
                  Sign up
                </Link>
              </>
            ) : (
              <>
                আগেই আছে?{" "}
                <Link href="/login" className="font-semibold text-brand hover:underline">
                  Log in
                </Link>
              </>
            )}
          </p>
        </form>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return <AuthCard mode="login" />;
}
