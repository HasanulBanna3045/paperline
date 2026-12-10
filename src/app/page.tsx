import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, ClipboardCopy, Keyboard, Layers, Zap } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { Logo } from "@/components/shell";

export default async function LandingPage() {
  const user = await getCurrentUser();
  if (user) redirect("/app");

  return (
    <div className="min-h-dvh bg-bg text-ink">
      <header className="mx-auto flex max-w-6xl items-center gap-3 px-5 py-5">
        <Logo size={30} />
        <span className="font-display text-[17px] font-semibold">Paperline</span>
        <nav className="ml-auto flex items-center gap-2">
          <Link href="/login" className="rounded-xl px-3 py-2 text-sm font-medium text-ink2 hover:text-ink">
            Log in
          </Link>
          <Link href="/signup" className="rounded-xl bg-brand px-3.5 py-2 text-sm font-medium text-white shadow-[0_10px_30px_-14px_var(--brand)]">
            Start free
          </Link>
        </nav>
      </header>

      <main className="mx-auto max-w-6xl px-5 pb-24">
        <div className="relative mt-10 overflow-hidden rounded-3xl border border-line bg-panel2 px-6 py-14 sm:px-12">
          <div
            className="pointer-events-none absolute -right-20 -top-24 h-[420px] w-[420px] rounded-full opacity-40 blur-3xl"
            style={{ background: "radial-gradient(circle at 50% 50%, var(--brand), transparent 62%)" }}
          />
          <div className="relative max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-line bg-panel px-3 py-1 text-xs font-medium text-ink2">
              <Zap size={13} className="text-brand2" /> Edge-style PDF reader, built for students
            </span>
            <h1 className="mt-5 font-display text-[38px] leading-[1.12] font-semibold sm:text-[52px]">
              Highlight. Underline. <span className="text-brand">Copy.</span>
              <br />
              Study AI বাকিটা করে দেবে.
            </h1>
            <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-ink2 font-bengali">
              আপনার সব PDF এক জায়গায় — mark করুন, নোট লিখুন, আর টেক্সট কপি করলেই সেটা সরাসরি পড়ার সাইডবারে
              (Clip stack) চলে যাবে। ওখান থেকে summary, explanation, flashcard, MCQ — এক ক্লিকে।
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/login" className="inline-flex h-11 items-center gap-2 rounded-xl bg-brand px-5 text-sm font-semibold text-white">
                Demo তে ঢোকুন <ArrowRight size={16} />
              </Link>
              <Link href="/signup" className="inline-flex h-11 items-center gap-2 rounded-xl border border-line2 px-5 text-sm font-semibold text-ink hover:bg-panel3">
                অ্যাকাউন্ট খুলুন
              </Link>
            </div>
            <p className="mt-4 text-xs text-ink3">Demo login: demo@paperline.study / demo1234 — ৫টি study PDF আগে থেকেই দেওয়া আছে।</p>
          </div>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: Layers, t: "Full CRUD library", d: "Upload, rename, tag, star, delete — সব আপনার অ্যাকাউন্টে সেভ থাকে।" },
            { icon: ClipboardCopy, t: "Copy → Clip stack", d: "কপি করলেই সাইড বারে জমা, প্রতিটি clip থেকে AI action।" },
            { icon: Keyboard, t: "Real text layer", d: "PDF.js দিয়ে সাজানো text layer — সিলেক্ট, search, highlight নিখুঁত।" },
            { icon: Zap, t: "Spaced repetition", d: "কার্ড তৈরি করুন, Review mode এ Know / Again দিয়ে এগোন।" },
          ].map((f) => (
            <div key={f.t} className="rounded-2xl border border-line bg-panel p-5">
              <f.icon size={18} className="text-brand" />
              <p className="mt-3 text-sm font-semibold">{f.t}</p>
              <p className="mt-1 text-[13px] leading-relaxed text-ink2 font-bengali">{f.d}</p>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
