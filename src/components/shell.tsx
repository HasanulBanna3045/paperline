"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import {
  Bookmark,
  BookOpenText,
  BrainCircuit,
  Layers,
  ChevronDown,
  ClipboardList,
  FileUp,
  FolderOpen,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Search,
  Settings,
  Sun,
  UploadCloud,
  X,
} from "lucide-react";
import { Avatar, Button, Field, IconBtn, Input, Modal, useToast } from "./ui";
import { api, type DocMeta } from "@/lib/client";

const NAV = [
  { href: "/app", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { href: "/app/library", label: "Library", icon: FolderOpen },
  { href: "/app/clips", label: "Clip stack", icon: ClipboardList },
  { href: "/app/notes", label: "Highlights & notes", icon: Bookmark },
  { href: "/app/flashcards", label: "Flashcards", icon: Layers },
  { href: "/app/settings", label: "Settings", icon: Settings },
];

export function Logo({ size = 30 }: { size?: number }) {
  return (
    <span className="grid shrink-0 place-items-center rounded-xl bg-brand text-white shadow-[0_10px_24px_-12px_var(--brand)]" style={{ width: size, height: size }}>
      <svg width={size * 0.58} height={size * 0.58} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-8" />
        <path d="M9 8h5M9 12h3" />
        <path d="M17.5 3.5 21 7l-6 6-3.5.5.5-3.5z" />
      </svg>
    </span>
  );
}

export function Shell({
  user,
  children,
}: {
  user: { name: string; email: string; accent: string };
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { push } = useToast();
  const [drawer, setDrawer] = useState(false);
  const [menu, setMenu] = useState(false);
  const [upload, setUpload] = useState(false);
  const [theme, setTheme] = useState("dark");

  useEffect(() => {
    setTheme(document.documentElement.getAttribute("data-theme") || "dark");
  }, []);

  useEffect(() => setDrawer(false), [pathname]);

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem("pl-theme", next);
  };

  const sidebar = (
    <div className="flex h-full flex-col gap-1 p-3">
      <Link href="/app" className="mb-3 flex items-center gap-2.5 px-1">
        <Logo />
        <span className="font-display text-[15px] font-semibold tracking-tight">
          Paperline
          <span className="ml-1.5 rounded-md bg-brand/12 px-1.5 py-0.5 align-middle text-[10px] font-semibold text-brand">AI</span>
        </span>
      </Link>

      <Button size="sm" className="mb-3 w-full justify-start" onClick={() => setUpload(true)}>
        <FileUp size={15} /> PDF আপলোড
      </Button>

      <p className="px-2 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-ink3">Workspace</p>
      {NAV.map((n) => {
        const active = n.exact ? pathname === n.href : pathname.startsWith(n.href);
        return (
          <Link
            key={n.href}
            href={n.href}
            onClick={() => setDrawer(false)}
            className={`group flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm font-medium transition-colors ${
              active ? "bg-brand/12 text-brand" : "text-ink2 hover:bg-panel3 hover:text-ink"
            }`}
          >
            <n.icon size={16} className={active ? "text-brand" : "text-ink3 group-hover:text-ink2"} />
            <span className="truncate font-bengali">{n.label}</span>
          </Link>
        );
      })}

      <div className="mt-auto rounded-2xl border border-line bg-panel2 p-3">
        <div className="flex items-center gap-2 text-[13px] font-semibold">
          <BrainCircuit size={16} className="text-brand2" /> Study AI
        </div>
        <p className="mt-1 text-xs leading-relaxed text-ink2 font-bengali">
          PDF থেকে টেক্সট কপি করলেই সরাসরি ডান পাশের Clip stack এ চলে আসবে — ওখান থেকে summarize, explain, flashcard.
        </p>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-dvh bg-bg text-ink">
      <aside className="sticky top-0 hidden h-dvh w-[248px] shrink-0 border-r border-line bg-panel lg:block">{sidebar}</aside>

      {drawer && (
        <div className="fixed inset-0 z-[80] lg:hidden">
          <div className="absolute inset-0 bg-black/55" onClick={() => setDrawer(false)} />
          <aside className="animate-pop absolute left-0 top-0 h-full w-[270px] border-r border-line bg-panel">{sidebar}</aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="glass sticky top-0 z-40 flex h-14 items-center gap-2 border-b border-line px-3 sm:px-4">
          <IconBtn label="Menu" className="lg:hidden" onClick={() => setDrawer(true)}>
            <Menu size={17} />
          </IconBtn>
          <div className="relative hidden max-w-sm flex-1 sm:block">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink3" />
            <input
              placeholder="PDF, Subject বা Tag খুঁজুন…"
              onKeyDown={(e) => {
                if (e.key === "Enter") router.push(`/app/library?q=${encodeURIComponent((e.target as HTMLInputElement).value)}`);
              }}
              className="h-9 w-full rounded-xl border border-line bg-panel2 pl-9 pr-3 text-sm outline-none placeholder:text-ink3 focus:border-brand/60 focus:ring-4 focus:ring-brand/10"
            />
          </div>
          <div className="ml-auto flex items-center gap-1.5">
            <IconBtn label="Toggle theme" onClick={toggleTheme}>
              {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
            </IconBtn>
            <Button size="sm" variant="soft" className="hidden sm:inline-flex" onClick={() => setUpload(true)}>
              <UploadCloud size={15} /> Upload
            </Button>
            <div className="relative">
              <button onClick={() => setMenu((m) => !m)} className="flex items-center gap-2 rounded-xl border border-transparent px-1 py-1 hover:border-line hover:bg-panel2">
                <Avatar name={user.name} color={user.accent} />
                <span className="hidden text-sm font-medium sm:block">{user.name.split(" ")[0]}</span>
                <ChevronDown size={14} className="hidden text-ink3 sm:block" />
              </button>
              {menu && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setMenu(false)} />
                  <div className="animate-pop absolute right-0 top-11 z-50 w-60 overflow-hidden rounded-xl border border-line bg-panel shadow-2xl">
                    <div className="border-b border-line px-3 py-2.5">
                      <p className="truncate text-sm font-semibold">{user.name}</p>
                      <p className="truncate text-xs text-ink2">{user.email}</p>
                    </div>
                    <Link href="/app/settings" className="flex items-center gap-2 px-3 py-2 text-sm text-ink2 hover:bg-panel3 hover:text-ink">
                      <Settings size={15} /> Settings
                    </Link>
                    <button
                      onClick={async () => {
                        await api.post("/api/auth/logout");
                        router.push("/login");
                        router.refresh();
                      }}
                      className="flex w-full items-center gap-2 border-t border-line px-3 py-2 text-left text-sm text-ink2 hover:bg-panel3 hover:text-bad"
                    >
                      <LogOut size={15} /> Sign out
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        <main className="min-w-0 flex-1">{children}</main>
      </div>

      <UploadModal
        open={upload}
        onClose={() => setUpload(false)}
        onDone={(id, title) => {
          setUpload(false);
          push({ title: "PDF লাইব্রেরিতে যোগ হয়েছে", desc: title, tone: "good" });
          router.push(`/app/reader/${id}`);
        }}
      />
    </div>
  );
}

export function UploadModal({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: (id: string, title: string) => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("Biology");
  const [tags, setTags] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [drag, setDrag] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setFile(null);
      setTitle("");
      setTags("");
      setError("");
    }
  }, [open]);

  const submit = async () => {
    if (!file) return setError("আগে একটি PDF ফাইল বেছে নিন।");
    setBusy(true);
    setError("");
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("title", title || file.name.replace(/\.pdf$/i, ""));
      form.append("subject", subject);
      form.append("tags", tags);
      const { document: doc } = await api.post<{ document: DocMeta }>("/api/documents", form);
      onDone(doc.id, doc.title);
    } catch (e) {
      setError(e instanceof Error ? e.message : "আপলোড ব্যর্থ হয়েছে।");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="নতুন PDF যোগ করুন" desc="ফাইল আপনার অ্যাকাউন্টে সেভ থাকবে — যেকোনো ডিভাইস থেকে খুলুন।">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          const f = e.dataTransfer.files?.[0];
          if (f) {
            setFile(f);
            setTitle((t) => t || f.name.replace(/\.pdf$/i, ""));
          }
        }}
        onClick={() => inputRef.current?.click()}
        className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-4 py-8 text-center transition-colors ${
          drag ? "border-brand bg-brand/10" : "border-line2 bg-panel2 hover:bg-panel3"
        }`}
      >
        <UploadCloud size={26} className="text-brand" />
        <p className="text-sm font-medium">{file ? file.name : "PDF টানুন এখানে, অথবা ক্লিক করুন"}</p>
        <p className="text-xs text-ink3">{file ? `${(file.size / 1024 / 1024).toFixed(2)} MB` : "সর্বোচ্চ 25MB"}</p>
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf,.pdf"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) {
              setFile(f);
              setTitle((t) => t || f.name.replace(/\.pdf$/i, ""));
            }
          }}
        />
      </div>

      <div className="mt-4 grid gap-3">
        <Field label="শিরোনাম">
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="যেমন: Organic Chemistry Ch. 5" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Subject">
            <Input value={subject} onChange={(e) => setSubject(e.target.value)} list="subjects" />
          </Field>
          <Field label="Tags">
            <Input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="exam, ch-5" />
          </Field>
        </div>
        <datalist id="subjects">
          {["Biology", "Chemistry", "Economics", "Computer Science", "History", "Mathematics", "Physics", "General"].map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      </div>

      {error && (
        <p className="mt-3 flex items-center gap-1.5 rounded-lg bg-bad/10 px-3 py-2 text-xs text-bad">
          <X size={13} /> {error}
        </p>
      )}
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={onClose}>
          বাতিল
        </Button>
        <Button size="sm" loading={busy} onClick={submit}>
          <BookOpenText size={15} /> লাইব্রেরিতে যোগ করুন
        </Button>
      </div>
    </Modal>
  );
}
