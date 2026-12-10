"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpDown,
  Check,
  FileText,
  FolderOpen,
  MoreHorizontal,
  Pencil,
  Search,
  Star,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import { Button, Chip, EmptyState, IconBtn, Input, Modal, useToast } from "./ui";
import { UploadModal } from "./shell";
import { api, formatBytes, timeAgo, type DocMeta } from "@/lib/client";

export function DocCard({
  doc,
  variant = "grid",
  onPatch,
  onDelete,
}: {
  doc: DocMeta;
  variant?: "grid" | "row";
  onPatch?: (d: DocMeta) => void;
  onDelete?: (id: string) => void;
}) {
  const router = useRouter();
  const { push } = useToast();
  const [local, setLocal] = useState(doc);
  const [menu, setMenu] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [draft, setDraft] = useState(doc.title);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => setLocal(doc), [doc]);

  const progress = Math.min(100, Math.round((local.lastPage / Math.max(1, local.pageCount)) * 100));

  const saveTitle = async () => {
    setRenaming(false);
    const title = draft.trim();
    if (!title || title === local.title) return setDraft(local.title);
    const optimistic = { ...local, title };
    setLocal(optimistic);
    onPatch?.(optimistic);
    try {
      await api.patch(`/api/documents/${local.id}`, { title });
      push({ title: "নাম বদলে গেছে", tone: "good" });
    } catch (e) {
      setLocal(local);
      onPatch?.(local);
      push({ title: "সেভ হয়নি", desc: e instanceof Error ? e.message : "", tone: "bad" });
    }
  };

  const toggleStar = async () => {
    const next = { ...local, starred: !local.starred };
    setLocal(next);
    onPatch?.(next);
    try {
      await api.patch(`/api/documents/${local.id}`, { starred: next.starred });
    } catch {
      setLocal(local);
      onPatch?.(local);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await api.del(`/api/documents/${local.id}`);
      onDelete?.(local.id);
      setConfirm(false);
      push({
        title: "ডকুমেন্ট মুছে ফেলা হয়েছে",
        desc: local.title,
        tone: "good",
      });
      router.refresh();
    } catch (e) {
      push({ title: "মোচা যায়নি", desc: e instanceof Error ? e.message : "", tone: "bad" });
      setBusy(false);
    }
  };

  const menuBlock = (
    <div className="relative" onClick={(e) => e.stopPropagation()}>
      <IconBtn label="More" className="h-8 w-8" onClick={() => setMenu((m) => !m)}>
        <MoreHorizontal size={15} />
      </IconBtn>
      {menu && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setMenu(false)} />
          <div className="animate-pop absolute right-0 top-9 z-50 w-44 overflow-hidden rounded-xl border border-line bg-panel py-1 shadow-2xl">
            <button
              onClick={() => {
                setMenu(false);
                setRenaming(true);
              }}
              className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-panel3"
            >
              <Pencil size={14} /> Rename
            </button>
            <button onClick={() => { setMenu(false); toggleStar(); }} className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-panel3">
              <Star size={14} /> {local.starred ? "Unstar" : "Star"}
            </button>
            <button
              onClick={() => {
                setMenu(false);
                setConfirm(true);
              }}
              className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-bad hover:bg-bad/10"
            >
              <Trash2 size={14} /> Delete
            </button>
          </div>
        </>
      )}
    </div>
  );

  const titleNode = renaming ? (
    <Input
      autoFocus
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={saveTitle}
      onKeyDown={(e) => {
        if (e.key === "Enter") saveTitle();
        if (e.key === "Escape") {
          setDraft(local.title);
          setRenaming(false);
        }
      }}
      className="h-8 !py-1 text-sm"
    />
  ) : (
    <h3 className="line-clamp-2 text-[15px] font-semibold leading-snug">{local.title}</h3>
  );

  const cover = (
    <div
      className="relative grid shrink-0 place-items-center overflow-hidden rounded-xl border border-line"
      style={{ background: `linear-gradient(145deg, ${local.accent}26, ${local.accent}08)`, width: variant === "row" ? 64 : "100%", height: variant === "row" ? 80 : 128 }}
    >
      <FileText size={variant === "row" ? 22 : 30} className="opacity-80" style={{ color: local.accent }} />
      <span className="absolute bottom-1.5 right-1.5 rounded-md bg-black/45 px-1.5 py-0.5 text-[10px] font-semibold text-white">
        {local.pageCount}p
      </span>
    </div>
  );

  if (variant === "row") {
    return (
      <>
        <Link href={`/app/reader/${local.id}`} className="card-hover flex items-center gap-3 rounded-2xl border border-line bg-panel p-3">
          {cover}
          <div className="min-w-0 flex-1">
            {titleNode}
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink3">
              <Chip>{local.subject}</Chip>
              <span>{formatBytes(local.sizeBytes)}</span>
              <span>·</span>
              <span>opened {timeAgo(local.updatedAt)}</span>
            </div>
            <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-panel3">
              <div className="h-full rounded-full" style={{ width: `${progress}%`, background: local.accent }} />
            </div>
          </div>
          <div className="flex items-center gap-1">
            {local.starred && <Star size={15} className="text-brand" fill="currentColor" />}
            {menuBlock}
          </div>
        </Link>
        <DeleteDialog open={confirm} onClose={() => setConfirm(false)} onConfirm={remove} title={local.title} busy={busy} />
      </>
    );
  }

  return (
    <>
      <div className="card-hover group relative flex flex-col rounded-2xl border border-line bg-panel p-3">
        <Link href={`/app/reader/${local.id}`} className="flex flex-1 flex-col">
          {cover}
          <div className="mt-3 flex-1">{titleNode}</div>
          <div className="mt-2 flex items-center justify-between text-[11px] text-ink3">
            <span>{local.subject}</span>
            <span>{formatBytes(local.sizeBytes)}</span>
          </div>
          <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-panel3">
            <div className="h-full rounded-full transition-all" style={{ width: `${progress}%`, background: local.accent }} />
          </div>
        </Link>
        <div className="absolute right-2 top-2 flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
          <IconBtn label={local.starred ? "Unstar" : "Star"} className="h-8 w-8 bg-panel/80" onClick={toggleStar}>
            <Star size={14} className={local.starred ? "text-brand" : ""} fill={local.starred ? "currentColor" : "none"} />
          </IconBtn>
          {menuBlock}
        </div>
        {local.starred && (
          <span className="absolute left-2 top-2 grid h-6 w-6 place-items-center rounded-lg bg-panel/85 text-brand group-hover:opacity-0">
            <Star size={13} fill="currentColor" />
          </span>
        )}
      </div>
      <DeleteDialog open={confirm} onClose={() => setConfirm(false)} onConfirm={remove} title={local.title} busy={busy} />
    </>
  );
}

function DeleteDialog({ open, onClose, onConfirm, title, busy }: { open: boolean; onClose: () => void; onConfirm: () => void; title: string; busy: boolean }) {
  return (
    <Modal open={open} onClose={onClose} title="ডকুমেন্ট মুছে ফেলবেন?" desc="এর সব highlight, note ও clip ডিলিট হয়ে যাবে।">
      <div className="rounded-xl border border-line bg-panel2 p-3 text-sm">
        <p className="font-semibold">{title}</p>
        <p className="mt-0.5 text-xs text-ink2">এটা ফেরানো যাবে না — আগে clip stack এ গুরুত্বপূর্ণ অংশ সেভ রাখুন।</p>
      </div>
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={onClose}>
          <X size={14} /> বাতিল
        </Button>
        <Button variant="danger" size="sm" loading={busy} onClick={onConfirm}>
          <Trash2 size={14} /> Delete
        </Button>
      </div>
    </Modal>
  );
}

export function LibraryBoard({ docs: initial }: { docs: DocMeta[] }) {
  const [docs, setDocs] = useState(initial);
  const [q, setQ] = useState("");
  const [subject, setSubject] = useState("All");
  const [starred, setStarred] = useState(false);
  const [sort, setSort] = useState<"recent" | "name" | "size">("recent");
  const [upload, setUpload] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    if (p.get("upload")) setUpload(true);
  }, []);

  const subjects = useMemo(() => ["All", ...Array.from(new Set(docs.map((d) => d.subject)))], [docs]);

  const view = useMemo(() => {
    const needle = q.trim().toLowerCase();
    let list = docs.filter((d) => {
      if (starred && !d.starred) return false;
      if (subject !== "All" && d.subject !== subject) return false;
      if (!needle) return true;
      return (
        d.title.toLowerCase().includes(needle) ||
        d.subject.toLowerCase().includes(needle) ||
        d.tags.some((t) => t.includes(needle))
      );
    });
    list = [...list].sort((a, b) =>
      sort === "name" ? a.title.localeCompare(b.title) : sort === "size" ? b.sizeBytes - a.sizeBytes : +new Date(b.updatedAt) - +new Date(a.updatedAt),
    );
    return list;
  }, [docs, q, subject, starred, sort]);

  const totalBytes = docs.reduce((s, d) => s + d.sizeBytes, 0);
  const ref = useRef<HTMLDivElement>(null);

  return (
    <div className="mx-auto w-full max-w-[1180px] px-4 py-6 sm:px-6 sm:py-8" ref={ref}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[26px] font-semibold">Library</h1>
          <p className="mt-1 text-sm text-ink2 font-bengali">
            {docs.length} টি PDF · {formatBytes(totalBytes)} storage
          </p>
        </div>
        <Button size="sm" onClick={() => setUpload(true)}>
          <UploadCloud size={15} /> নতুন PDF
        </Button>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink3" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="শিরোনাম বা ট্যাগ খুঁজুন…" className="pl-9" />
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {subjects.map((s) => (
            <button
              key={s}
              onClick={() => setSubject(s)}
              className={`h-9 rounded-xl border px-3 text-sm font-medium transition-colors ${
                subject === s ? "border-brand/50 bg-brand/10 text-brand" : "border-line bg-panel text-ink2 hover:bg-panel3"
              }`}
            >
              {s}
            </button>
          ))}
          <button
            onClick={() => setStarred((v) => !v)}
            className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-sm font-medium ${starred ? "border-brand/50 bg-brand/10 text-brand" : "border-line bg-panel text-ink2 hover:bg-panel3"}`}
          >
            <Star size={14} /> Starred
          </button>
          <button
            onClick={() => setSort(sort === "recent" ? "name" : sort === "name" ? "size" : "recent")}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-line bg-panel px-3 text-sm font-medium text-ink2 hover:bg-panel3"
          >
            <ArrowUpDown size={14} /> {sort === "recent" ? "Recent" : sort === "name" ? "A→Z" : "Size"}
          </button>
        </div>
      </div>

      {view.length === 0 ? (
        <div className="mt-8">
          {docs.length === 0 ? (
            <EmptyState
              icon={<FolderOpen size={22} />}
              title="লাইব্রেরি এখনো খালি"
              desc="প্রথম PDF আপলোড করুন — টেক্সট লেয়ার, highlight আর Study AI সব অটোমেটিক তৈরি হবে।"
              action={
                <Button size="sm" onClick={() => setUpload(true)}>
                  <UploadCloud size={15} /> PDF আপলোড
                </Button>
              }
            />
          ) : (
            <EmptyState
              icon={<Search size={22} />}
              title="কিছু পাওয়া যায়নি"
              desc="সার্চ বা ফিল্টার বদলে দেখুন — অন্য subject এ খুঁজতে All বেছে নিন।"
              action={
                <Button
                  size="sm"
                  variant="soft"
                  onClick={() => {
                    setQ("");
                    setSubject("All");
                    setStarred(false);
                  }}
                >
                  <X size={14} /> ফিল্টার রিসেট
                </Button>
              }
            />
          )}
        </div>
      ) : (
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {view.map((d) => (
            <DocCard
              key={d.id}
              doc={d}
              onPatch={(nd) => setDocs((prev) => prev.map((x) => (x.id === nd.id ? nd : x)))}
              onDelete={(id) => {
                setDocs((prev) => prev.filter((x) => x.id !== id));
                router.refresh();
              }}
            />
          ))}
        </div>
      )}

      <UploadModal
        open={upload}
        onClose={() => setUpload(false)}
        onDone={(id, title) => {
          setUpload(false);
          void id;
          setDocs((prev) => [
            {
              id,
              title,
              subject: "General",
              accent: "#6366f1",
              sizeBytes: 0,
              pageCount: 1,
              starred: false,
              tags: [],
              fileName: `${title}.pdf`,
              mimeType: "application/pdf",
              lastPage: 1,
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
              userId: "",
            } as DocMeta,
            ...prev,
          ]);
          router.push(`/app/reader/${id}`);
        }}
      />
      <span className="hidden">
        <Check />
      </span>
    </div>
  );
}
