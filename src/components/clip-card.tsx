"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BookOpenCheck, CornerDownLeft, FileText, MessageSquarePlus, NotebookPen, Pin, Quote, Trash2 } from "lucide-react";
import { Button, Chip, IconBtn, Textarea, useToast } from "./ui";
import { api, timeAgo, type Clip } from "@/lib/client";

export function ClipCard({
  clip,
  compact,
  index,
  onChange,
  onRemove,
  onAsk,
}: {
  clip: Clip;
  compact?: boolean;
  index?: number;
  onChange?: (c: Clip) => void;
  onRemove?: (id: string) => void;
  onAsk?: (c: Clip) => void;
}) {
  const { push } = useToast();
  const router = useRouter();
  const [note, setNote] = useState(clip.note);
  const [editing, setEditing] = useState(false);
  const [flash, setFlash] = useState(false);

  const copyBack = async () => {
    try {
      await navigator.clipboard.writeText(clip.text);
      setFlash(true);
      setTimeout(() => setFlash(false), 900);
      push({ title: "ক্লিপবোর্ডে কপি হয়েছে", desc: clip.text.slice(0, 48) + "…", tone: "good" });
    } catch {
      push({ title: "কপি ব্যর্থ", desc: "ব্রাউজার ক্লিপবোর্ড ব্লক করেছে", tone: "bad" });
    }
  };

  const togglePin = async () => {
    const next = { ...clip, pinned: !clip.pinned };
    onChange?.(next);
    try {
      await api.patch(`/api/clips/${clip.id}`, { pinned: next.pinned });
    } catch {
      onChange?.(clip);
    }
  };

  const remove = async () => {
    const snapshot = clip;
    onRemove?.(clip.id);
    try {
      await api.del(`/api/clips/${clip.id}`);
      push({ title: "Clip মুছে ফেলা হয়েছে", tone: "good", action: { label: "Undo", run: () => router.push(`/app/clips`) } });
      router.refresh();
    } catch {
      onChange?.(snapshot);
    }
  };

  const saveNote = async () => {
    setEditing(false);
    const next = { ...clip, note };
    onChange?.(next);
    try {
      await api.patch(`/api/clips/${clip.id}`, { note });
    } catch {
      onChange?.(clip);
    }
  };

  return (
    <article
      className={`group relative overflow-hidden rounded-2xl border bg-panel p-3.5 transition-colors ${
        flash ? "animate-flash border-brand/60" : "border-line hover:border-line2"
      } ${compact ? "" : "sm:p-4"}`}
    >
      <div className="flex items-center gap-2 text-[11px] text-ink3">
        {typeof index === "number" && (
          <span className="grid h-5 w-5 place-items-center rounded-md bg-panel3 font-mono text-[10px] font-semibold text-ink2">
            {index + 1}
          </span>
        )}
        <span className="inline-flex min-w-0 items-center gap-1 truncate">
          <FileText size={12} /> {clip.documentTitle}
        </span>
        <span className="shrink-0">p.{clip.page}</span>
        <span className="ml-auto shrink-0">{timeAgo(clip.createdAt)}</span>
      </div>

      <blockquote className="relative mt-2.5 border-l-2 pl-3 text-[13.5px] leading-relaxed text-ink" style={{ borderColor: clip.pinned ? "var(--brand)" : "var(--line-2)" }}>
        <Quote size={12} className="absolute -left-[7px] -top-1 bg-panel text-ink3" />
        {clip.text.length > 320 && !compact ? `${clip.text.slice(0, 320)}…` : clip.text}
      </blockquote>

      {clip.note && !editing && (
        <p className="mt-2 rounded-lg bg-panel2 px-2.5 py-1.5 text-xs text-ink2 font-bengali">
          <span className="font-semibold text-ink3">নোট:</span> {clip.note}
        </p>
      )}
      {editing && (
        <div className="mt-2">
          <Textarea autoFocus rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="এই clip নিয়ে আপনার মন্তব্য…" onBlur={saveNote} />
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <Button size="xs" variant="soft" onClick={copyBack}>
          <CornerDownLeft size={12} /> Copy
        </Button>
        {onAsk && (
          <Button size="xs" variant="ghost" onClick={() => onAsk(clip)}>
            <MessageSquarePlus size={12} /> Ask AI
          </Button>
        )}
        <Button size="xs" variant="ghost" onClick={() => setEditing((v) => !v)}>
          <NotebookPen size={12} /> Note
        </Button>
        {clip.documentId && (
          <Link href={`/app/reader/${clip.documentId}`} className="ml-auto text-xs font-medium text-brand hover:underline">
            <BookOpenCheck size={12} className="mr-1 inline" />
            উৎসে যান
          </Link>
        )}
        <IconBtn label={clip.pinned ? "Unpin" : "Pin"} className="ml-auto h-7 w-7" onClick={togglePin}>
          <Pin size={13} className={clip.pinned ? "text-brand" : ""} fill={clip.pinned ? "currentColor" : "none"} />
        </IconBtn>
        <IconBtn label="Delete" className="h-7 w-7 hover:text-bad" onClick={remove}>
          <Trash2 size={13} />
        </IconBtn>
      </div>

      {clip.pinned && <Chip tone="brand">pinned</Chip>}
    </article>
  );
}
