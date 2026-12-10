"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Bookmark,
  Check,
  ChevronDown,
  ClipboardList,
  Copy,
  Eraser,
  Highlighter,
  ListChecks,
  Loader2,
  Minus,
  MousePointerSquareDashed,
  MoveRight,
  PanelRightClose,
  PanelRightOpen,
  Plus,
  Save,
  Sparkles,
  StickyNote,
  Type,
  Undo2,
  X,
  Zap,
} from "lucide-react";
import { PageView } from "./page-view";
import { StudyPane, type PaneTab } from "./study-pane";
import { Button, Chip, EmptyState, IconBtn, Spinner, useToast } from "@/components/ui";
import {
  api,
  HIGHLIGHTS,
  type Ann,
  type ChatMsg,
  type Clip,
  type DocMeta,
} from "@/lib/client";

type Sel = { text: string; rects: { x: number; y: number; w: number; h: number }[]; page: number; top: number; left: number; width: number };

export function Reader({
  doc,
  initialAnnotations,
  initialClips,
  initialMessages,
  hasText,
  initialPage,
}: {
  doc: DocMeta;
  initialAnnotations: Ann[];
  initialClips: Clip[];
  initialMessages: ChatMsg[];
  hasText: boolean;
  initialPage?: number;
}) {
  const router = useRouter();
  const { push } = useToast();
  const scrollRef = useRef<HTMLDivElement>(null);
  const pageBoxes = useRef(new Map<number, HTMLDivElement>());

  const [pdf, setPdf] = useState<any>(null);
  const [loadState, setLoadState] = useState<"loading" | "ready" | "error">("loading");
  const [error, setError] = useState("");
  const [scale, setScale] = useState(1.15);
  const startPage = Math.max(1, Math.min(doc.pageCount, initialPage ?? doc.lastPage ?? 1));
  const [currentPage, setCurrentPage] = useState(startPage);
  const [visible, setVisible] = useState<Set<number>>(new Set([startPage]));
  const [anns, setAnns] = useState<Ann[]>(initialAnnotations);
  const [clips, setClips] = useState<Clip[]>(initialClips);
  const [messages, setMessages] = useState<ChatMsg[]>(initialMessages);
  const [sel, setSel] = useState<Sel | null>(null);
  const [focusText, setFocusText] = useState("");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [tab, setTab] = useState<PaneTab>("clips");
  const [pane, setPane] = useState(true);
  const [rail, setRail] = useState(false);
  const [flashId, setFlashId] = useState<string | null>(null);
  const [saved, setSaved] = useState<"idle" | "saving" | "saved">("idle");
  const [title, setTitle] = useState(doc.title);
  const [renaming, setRenaming] = useState(false);
  const [colors, setColors] = useState(HIGHLIGHTS[0].value);
  const [busyAI, setBusyAI] = useState(false);

  /* --------------------------------------------------------------- pdf load */
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        setLoadState("loading");
        const pdfjs = await import("pdfjs-dist");
        (pdfjs as any).GlobalWorkerOptions.workerSrc = "/pdfjs/pdf.worker.min.mjs";
        const res = await fetch(`/api/documents/${doc.id}/file`);
        if (!res.ok) throw new Error("PDF ফাইলটা আনা যায়নি");
        const buf = await res.arrayBuffer();
        const task = (pdfjs as any).getDocument({ data: new Uint8Array(buf), isEvalSupported: false, disableFontFace: false });
        const d = await task.promise;
        if (cancelled) return;
        setPdf(d);
        setLoadState("ready");
        if (!hasText) indexText(d, doc.id);
      } catch (e) {
        if (cancelled) return;
        setError(e instanceof Error ? e.message : "PDF লোড হয়নি");
        setLoadState("error");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [doc.id, hasText]);

  /** Extract the whole text layer once so the Study AI can retrieve from it. */
  const indexText = async (d: any, id: string) => {
    try {
      const n = d.numPages as number;
      const pages: string[] = [];
      for (let i = 1; i <= n; i++) {
        const p = await d.getPage(i);
        const tc = await p.getTextContent();
        pages.push((tc.items as any[]).map((it) => ("str" in it ? it.str + (it.hasEOL ? "\n" : " ") : "")).join(""));
      }
      await api.put(`/api/documents/${id}/text`, { pages });
    } catch {
      /* indexing is best-effort */
    }
  };

  /* --------------------------------------------------- lazy page rendering */
  useEffect(() => {
    if (loadState !== "ready") return;
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((en) => {
          const p = Number((en.target as HTMLElement).dataset.page);
          if (!p) return;
          setVisible((prev) => {
            if (en.isIntersecting) return prev.has(p) ? prev : new Set(prev).add(p);
            if (prev.size <= 3) return prev;
            const next = new Set(prev);
            next.delete(p);
            return next;
          });
          if (en.isIntersecting && en.intersectionRatio > 0.25) setCurrentPage(p);
        });
      },
      { root: scrollRef.current, rootMargin: "700px 0px", threshold: [0, 0.25, 0.6] },
    );
    pageBoxes.current.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [loadState, scale]);

  /* --------------------------------------------------- persist scroll page */
  const lastSent = useRef(startPage);
  useEffect(() => {
    if (currentPage === lastSent.current) return;
    lastSent.current = currentPage;
    api.patch(`/api/documents/${doc.id}`, { lastPage: currentPage }).catch(() => {});
  }, [currentPage, doc.id]);

  const jump = useCallback((page: number) => {
    const el = pageBoxes.current.get(page);
    el?.scrollIntoView({ behavior: "smooth", block: "start" });
    setCurrentPage(page);
    setVisible((prev) => new Set(prev).add(page));
  }, []);

  /* --------------------------------------------------------- clip handling */
  const addClip = useCallback(
    async (text: string, kind = "copy") => {
      const clean = text.trim();
      if (clean.length < 2) return;
      const tempId = `tmp-${Math.random().toString(36).slice(2)}`;
      const optimistic: Clip = {
        id: tempId,
        documentId: doc.id,
        documentTitle: doc.title,
        page: currentPage,
        text: clean,
        note: "",
        pinned: false,
        kind,
        createdAt: new Date().toISOString(),
      };
      setClips((prev) => [optimistic, ...prev]);
      setTab("clips");
      setFlashId(tempId);
      setTimeout(() => setFlashId(null), 1200);
      try {
        const { clip } = await api.post<{ clip: Clip }>("/api/clips", { text: clean, documentId: doc.id, page: currentPage, kind });
        setClips((prev) => prev.map((c) => (c.id === tempId ? clip : c)));
      } catch {
        setClips((prev) => prev.filter((c) => c.id !== tempId));
        push({ title: "Clip সেভ হয়নি", tone: "bad" });
      }
    },
    [currentPage, doc.id, doc.title, push],
  );

  /* auto capture: any copy made inside the page lands in the stack */
  useEffect(() => {
    const handler = () => {
      const s = window.getSelection();
      const text = s?.toString() ?? "";
      if (!text.trim()) return;
      const node = s?.anchorNode?.parentElement;
      if (!node || !document.getElementById("pl-pages")?.contains(node)) return;
      addClip(text, "copy");
      push({ title: "Clip stack এ যোগ হয়েছে", desc: `${text.trim().slice(0, 42)}…`, tone: "good" });
    };
    document.addEventListener("copy", handler);
    return () => document.removeEventListener("copy", handler);
  }, [addClip, push]);

  /* ------------------------------------------------------ annotations CRUD */
  const onSelection = useCallback((p: { text: string; rects: any[]; page: number }) => {
    const s = window.getSelection();
    const box = s && s.rangeCount ? s.getRangeAt(0).getBoundingClientRect() : null;
    setSel({
      ...p,
      top: box ? box.top : 0,
      left: box ? Math.max(96, box.left) : 0,
      width: box ? box.width : 240,
    });
    setFocusText(p.text);
  }, []);

  const createAnn = useCallback(
    async (type: Ann["type"], color: string, note = "") => {
      if (!sel) return;
      const tempId = `tmp-${Math.random().toString(36).slice(2)}`;
      const optimistic: Ann = {
        id: tempId,
        documentId: doc.id,
        page: sel.page,
        type,
        rects: sel.rects,
        text: sel.text,
        color,
        note,
        createdAt: new Date().toISOString(),
      };
      setAnns((prev) => [...prev, optimistic]);
      setSaved("saving");
      window.getSelection()?.removeAllRanges();
      setSel(null);
      try {
        const { annotation } = await api.post<{ annotation: Ann }>("/api/annotations", {
          documentId: doc.id,
          page: sel.page,
          type,
          color,
          rects: sel.rects,
          text: sel.text,
          note,
        });
        setAnns((prev) => prev.map((a) => (a.id === tempId ? annotation : a)));
        setSaved("saved");
        setTimeout(() => setSaved("idle"), 1600);
        if (type === "note") setTab("notes");
      } catch (e) {
        setAnns((prev) => prev.filter((a) => a.id !== tempId));
        setSaved("idle");
        push({ title: "মার্ক সেভ হয়নি", desc: e instanceof Error ? e.message : "", tone: "bad" });
      }
    },
    [doc.id, sel, push],
  );

  const removeAnn = useCallback(
    async (id: string) => {
      const snapshot = anns;
      setAnns((prev) => prev.filter((a) => a.id !== id));
      setActiveId(null);
      try {
        await api.del(`/api/annotations/${id}`);
        push({ title: "মার্ক মুছে ফেলা হয়েছে", action: { label: "Undo", run: () => setAnns(snapshot) }, tone: "good" });
      } catch {
        setAnns(snapshot);
      }
    },
    [anns, push],
  );

  const patchAnn = useCallback((a: Ann) => {
    setAnns((prev) => prev.map((x) => (x.id === a.id ? a : x)));
  }, []);

  /* ------------------------------------------------------------- shortcuts */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSel(null);
        setActiveId(null);
      }
      if ((e.metaKey || e.ctrlKey) && e.key === "=") {
        e.preventDefault();
        setScale((s) => Math.min(2.4, +(s + 0.15).toFixed(2)));
      }
      if ((e.metaKey || e.ctrlKey) && e.key === "-") {
        e.preventDefault();
        setScale((s) => Math.max(0.6, +(s - 0.15).toFixed(2)));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const runAI = async (mode: string, text: string) => {
    if (!text) return;
    setBusyAI(true);
    setTab("ai");
    try {
      const res = await api.post<{ reply: string }>("/api/ai", { mode, text, documentId: doc.id });
      const now = new Date().toISOString();
      setMessages((prev) => [
        ...prev,
        { id: `tmp-u-${Date.now()}`, role: "user", content: `${mode}: ${text.slice(0, 80)}…`, createdAt: now },
        { id: `tmp-a-${Date.now()}`, role: "assistant", content: res.reply, createdAt: now },
      ]);
      push({ title: "Study AI উত্তর দিয়েছে", tone: "good" });
      if (mode === "cards") router.refresh();
    } catch (e) {
      push({ title: "AI ব্যর্থ", desc: e instanceof Error ? e.message : "", tone: "bad" });
    } finally {
      setBusyAI(false);
    }
  };

  const annsByPage = useMemo(() => {
    const m = new Map<number, Ann[]>();
    anns.forEach((a) => m.set(a.page, [...(m.get(a.page) ?? []), a]));
    return m;
  }, [anns]);
  const notes = anns.filter((a) => a.type === "note" || a.note.trim().length > 0);

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-bg">
      {/* ----------------------------------------------------------- toolbar */}
      <div className="flex h-14 shrink-0 items-center gap-2 border-b border-line bg-panel px-3">
        <Link href="/app/library" className="flex items-center gap-1.5 rounded-xl px-2 py-1.5 text-sm text-ink2 hover:bg-panel3 hover:text-ink">
          <ArrowLeft size={16} /> <span className="hidden sm:inline">Library</span>
        </Link>
        <div className="mx-1 hidden h-6 w-px bg-line sm:block" />
        <div className="min-w-0 flex-1">
          {renaming ? (
            <input
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onBlur={async () => {
                setRenaming(false);
                const t = title.trim() || doc.title;
                setTitle(t);
                await api.patch(`/api/documents/${doc.id}`, { title: t }).catch(() => {});
                router.refresh();
              }}
              onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
              className="w-full max-w-md rounded-lg border border-brand/50 bg-panel2 px-2 py-1 text-sm font-semibold outline-none"
            />
          ) : (
            <button onClick={() => setRenaming(true)} className="group flex min-w-0 items-center gap-1.5">
              <span className="truncate text-sm font-semibold">{title}</span>
              <Type size={12} className="shrink-0 text-ink3 opacity-0 transition-opacity group-hover:opacity-100" />
            </button>
          )}
          <div className="flex items-center gap-1.5 text-[11px] text-ink3">
            <Chip>{doc.subject}</Chip>
            <span className="hidden sm:inline">{doc.pageCount} pages</span>
            {saved === "saving" && (
              <span className="inline-flex items-center gap-1 text-brand">
                <Loader2 size={11} className="spin" /> saving…
              </span>
            )}
            {saved === "saved" && (
              <span className="inline-flex items-center gap-1 text-good">
                <Save size={11} /> saved
              </span>
            )}
          </div>
        </div>

        <div className="hidden items-center gap-0.5 rounded-xl border border-line bg-panel2 p-0.5 md:flex">
          <IconBtn label="Previous page" className="h-8 w-8" onClick={() => jump(Math.max(1, currentPage - 1))}>
            <ChevronDown size={15} className="rotate-90" />
          </IconBtn>
          <input
            value={currentPage}
            onChange={(e) => {
              const n = Math.max(1, Math.min(doc.pageCount, Number(e.target.value) || 1));
              jump(n);
            }}
            className="w-9 bg-transparent text-center text-sm font-semibold outline-none"
          />
          <span className="text-xs text-ink3">/ {doc.pageCount}</span>
          <IconBtn label="Next page" className="h-8 w-8" onClick={() => jump(Math.min(doc.pageCount, currentPage + 1))}>
            <ChevronDown size={15} className="-rotate-90" />
          </IconBtn>
        </div>

        <div className="hidden items-center gap-0.5 rounded-xl border border-line bg-panel2 p-0.5 sm:flex">
          <IconBtn label="Zoom out" className="h-8 w-8" onClick={() => setScale((s) => Math.max(0.6, +(s - 0.15).toFixed(2)))}>
            <Minus size={15} />
          </IconBtn>
          <button onClick={() => setScale(1.15)} className="w-12 text-center text-xs font-semibold text-ink2 hover:text-ink">
            {Math.round(scale * 100)}%
          </button>
          <IconBtn label="Zoom in" className="h-8 w-8" onClick={() => setScale((s) => Math.min(2.4, +(s + 0.15).toFixed(2)))}>
            <Plus size={15} />
          </IconBtn>
        </div>

        <IconBtn label="Marks" active={rail} className="lg:hidden" onClick={() => setRail((v) => !v)}>
          <Highlighter size={16} />
        </IconBtn>
        <IconBtn label="Study pane" active={pane} onClick={() => setPane((v) => !v)}>
          {pane ? <PanelRightClose size={16} /> : <PanelRightOpen size={16} />}
        </IconBtn>
      </div>

      {/* ------------------------------------------------------------- body */}
      <div className="flex min-h-0 flex-1">
        {/* marks rail */}
        {(rail || undefined) && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div className="absolute inset-0 bg-black/55" onClick={() => setRail(false)} />
            <div className="animate-pop absolute left-0 top-0 h-full w-[300px] border-r border-line bg-panel p-3">
              <MarksRail anns={anns} activeId={activeId} onActive={(a) => { jump(a.page); setActiveId(a.id); setRail(false); }} onRemove={removeAnn} onClose={() => setRail(false)} />
            </div>
          </div>
        )}
        <aside className="hidden w-[268px] shrink-0 border-r border-line bg-panel xl:block">
          <div className="flex h-11 items-center gap-2 border-b border-line px-3 text-[13px] font-semibold">
            <Highlighter size={15} className="text-brand" /> Marks & highlights
            <Chip tone="brand">{anns.length}</Chip>
          </div>
          <MarksRail anns={anns} activeId={activeId} onActive={(a) => { jump(a.page); setActiveId(a.id); }} onRemove={removeAnn} />
        </aside>

        {/* pages */}
        <div id="pl-pages" ref={scrollRef} className="scroll-thin relative flex-1 overflow-auto bg-bg2 p-4 sm:p-8">
          {loadState === "loading" && (
            <div className="mx-auto flex max-w-[720px] flex-col gap-4">
              <div className="flex items-center gap-2 text-sm text-ink2">
                <Spinner size={16} /> PDF গাজছে… text layer তৈরি হচ্ছে
              </div>
              {[0, 1].map((i) => (
                <div key={i} className="skeleton aspect-[1/1.414] w-full rounded-lg" />
              ))}
            </div>
          )}
          {loadState === "error" && (
            <div className="mx-auto max-w-md pt-16">
              <EmptyState
                icon={<X size={22} />}
                title="PDF খোলা যায়নি"
                desc={error || "ফাইলটা হয়তো করাপ্টেড।"}
                action={
                  <Link href="/app/library">
                    <Button size="sm" variant="soft">
                      Library তে ফিরুন
                    </Button>
                  </Link>
                }
              />
            </div>
          )}
          {loadState === "ready" && (
            <div className="mx-auto flex w-fit flex-col items-center gap-6 pb-32">
              {Array.from({ length: doc.pageCount }, (_, i) => i + 1).map((p) => (
                <div
                  key={p}
                  data-page={p}
                  ref={(el) => {
                    if (el) pageBoxes.current.set(p, el);
                    else pageBoxes.current.delete(p);
                  }}
                  className="relative"
                  style={{ width: 595 * scale, height: visible.has(p) ? undefined : 842 * scale }}
                >
                  <div className="mb-1.5 flex items-center gap-2 text-[11px] text-ink3">
                    <span className="font-mono">
                      {p} / {doc.pageCount}
                    </span>
                    {(annsByPage.get(p)?.length ?? 0) > 0 && (
                      <span className="inline-flex items-center gap-1 text-brand">
                        <Bookmark size={11} /> {annsByPage.get(p)!.length}
                      </span>
                    )}
                  </div>
                  {visible.has(p) ? (
                    <PageView
                      pdf={pdf}
                      pageNumber={p}
                      scale={scale}
                      annotations={annsByPage.get(p) ?? []}
                      activeId={activeId}
                      onActive={setActiveId}
                      onSelection={onSelection}
                      onDelete={removeAnn}
                      onNote={(a) => {
                        setActiveId(a.id);
                        setTab("notes");
                        setPane(true);
                        patchAnn(a);
                      }}
                    />
                  ) : (
                    <div className="skeleton rounded-lg" style={{ width: 595 * scale, height: 842 * scale }} />
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* study pane */}
        {pane && (
          <div className="hidden w-[360px] shrink-0 md:block">
            <StudyPane
              tab={tab}
              setTab={setTab}
              docId={doc.id}
              docTitle={doc.title}
              clips={clips}
              onClipChange={(c) => setClips((prev) => prev.map((x) => (x.id === c.id ? c : x)))}
              onClipRemove={(id) => setClips((prev) => prev.filter((x) => x.id !== id))}
              onAddClip={addClip}
              flashId={flashId}
              messages={messages}
              onMessages={setMessages}
              notes={notes}
              onNotePatch={async (a) => {
                patchAnn(a);
                if (!a.note) return removeAnn(a.id);
                await api.patch(`/api/annotations/${a.id}`, { note: a.note }).catch(() => {});
              }}
              onJump={jump}
              focusText={focusText}
              setFocusText={setFocusText}
              onOpenMarks={() => setTab("clips")}
            />
          </div>
        )}
      </div>

      {/* mobile study pane */}
      {pane && (
        <div className="fixed inset-x-0 bottom-0 z-40 h-[62dvh] rounded-t-2xl border-t border-line bg-panel shadow-2xl md:hidden">
          <div className="flex items-center justify-between px-3 py-2">
            <span className="text-xs font-semibold text-ink2">Study pane</span>
            <IconBtn label="Close" onClick={() => setPane(false)}>
              <X size={15} />
            </IconBtn>
          </div>
          <div className="h-[calc(62dvh-40px)]">
            <StudyPane
              tab={tab}
              setTab={setTab}
              docId={doc.id}
              docTitle={doc.title}
              clips={clips}
              onClipChange={(c) => setClips((prev) => prev.map((x) => (x.id === c.id ? c : x)))}
              onClipRemove={(id) => setClips((prev) => prev.filter((x) => x.id !== id))}
              onAddClip={addClip}
              flashId={flashId}
              messages={messages}
              onMessages={setMessages}
              notes={notes}
              onNotePatch={patchAnn}
              onJump={jump}
              focusText={focusText}
              setFocusText={setFocusText}
              onOpenMarks={() => setRail(true)}
            />
          </div>
        </div>
      )}

      {/* ------------------------------------------------- selection toolbar */}
      {sel && (
        <div
          className="animate-pop fixed z-[60] flex items-center gap-1 rounded-2xl border border-line bg-panel p-1.5 shadow-2xl"
          style={{
            top: Math.max(70, Math.min(window.innerHeight - 90, sel.top - 58)),
            left: Math.max(12, Math.min(window.innerWidth - 460, sel.left)),
          }}
          onMouseDown={(e) => e.preventDefault()}
        >
          <span className="ml-1 hidden items-center gap-1 text-[11px] text-ink3 sm:flex">
            <MousePointerSquareDashed size={12} /> {sel.text.length}ch
          </span>
          <div className="flex items-center gap-1 rounded-xl bg-panel2 p-1">
            {HIGHLIGHTS.map((h) => (
              <button
                key={h.value}
                title={`Highlight · ${h.name}`}
                onClick={() => {
                  setColors(h.value);
                  createAnn("highlight", h.value);
                }}
                className="h-6 w-6 rounded-lg border transition-transform hover:scale-110"
                style={{ background: h.value, borderColor: colors === h.value ? "var(--ink)" : "transparent" }}
              />
            ))}
          </div>
          <div className="mx-0.5 h-6 w-px bg-line" />
          <IconBtn label="Underline" className="h-8 w-8" onClick={() => createAnn("underline", "#22d3ee")}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M6 4v7a6 6 0 0 0 12 0V4M4 20h16" />
            </svg>
          </IconBtn>
          <IconBtn label="Bold" className="h-8 w-8 font-display text-[15px] font-bold" onClick={() => createAnn("bold", "#fb923c")}>
            B
          </IconBtn>
          <IconBtn label="Strike" className="h-8 w-8" onClick={() => createAnn("strike", "#f87171")}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M4 12h16M8 7a4 4 0 0 1 8 0M8 17a4 4 0 0 0 8 0" />
            </svg>
          </IconBtn>
          <IconBtn
            label="Note"
            className="h-8 w-8"
            onClick={() => {
              const note = window.prompt("নোট লিখুন:", "");
              if (note === null) return;
              createAnn("note", "#c084fc", note);
            }}
          >
            <StickyNote size={15} />
          </IconBtn>
          <div className="mx-0.5 h-6 w-px bg-line" />
          <Button
            size="xs"
            variant="soft"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(sel.text);
              } catch {
                /* copy event may already have captured it */
              }
              addClip(sel.text, "copy");
              push({ title: "কপি হয়েছে → Clip stack", desc: sel.text.slice(0, 40) + "…", tone: "good" });
              setSel(null);
            }}
          >
            <Copy size={12} /> Copy
          </Button>
          <Button size="xs" loading={busyAI} onClick={() => { runAI("summarize", sel.text); setSel(null); }}>
            <Sparkles size={12} /> Summarise
          </Button>
          <IconBtn label="Make cards" className="h-8 w-8" onClick={() => { runAI("cards", sel.text); setSel(null); }}>
            <Bookmark size={15} />
          </IconBtn>
          <IconBtn label="Quiz me" className="h-8 w-8" onClick={() => { runAI("mcq", sel.text); setSel(null); }}>
            <ListChecks size={15} />
          </IconBtn>
          <IconBtn label="Dismiss" className="h-8 w-8" onClick={() => setSel(null)}>
            <X size={15} />
          </IconBtn>
        </div>
      )}

      {/* hint bar */}
      <div className="pointer-events-none fixed bottom-3 left-1/2 z-30 hidden -translate-x-1/2 items-center gap-3 rounded-full border border-line bg-panel/90 px-3.5 py-1.5 text-[11px] text-ink2 shadow-lg backdrop-blur lg:flex">
        <span className="inline-flex items-center gap-1.5">
          <Zap size={12} className="text-brand2" /> সিলেক্ট করলেই toolbar
        </span>
        <span className="h-3 w-px bg-line" />
        <span className="inline-flex items-center gap-1.5">
          <Copy size={12} /> Ctrl+C → clip stack
        </span>
        <span className="h-3 w-px bg-line" />
        <span className="inline-flex items-center gap-1.5">
          <Eraser size={12} /> Esc deselect
        </span>
        <span className="h-3 w-px bg-line" />
        <span className="inline-flex items-center gap-1.5">
          <Undo2 size={12} /> Ctrl + / − zoom
        </span>
        <span className="inline-flex items-center gap-1 text-good">
          <Check size={12} /> {anns.length} marks
        </span>
      </div>
    </div>
  );
}

function MarksRail({
  anns,
  activeId,
  onActive,
  onRemove,
  onClose,
}: {
  anns: Ann[];
  activeId: string | null;
  onActive: (a: Ann) => void;
  onRemove: (id: string) => void;
  onClose?: () => void;
}) {
  const [filter, setFilter] = useState<string>("all");
  const types = ["all", "highlight", "underline", "bold", "strike", "note"];
  const list = anns.filter((a) => filter === "all" || a.type === filter).sort((a, b) => a.page - b.page);

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-1 px-1 pb-2 pt-1">
        {types.map((t) => (
          <button
            key={t}
            onClick={() => setFilter(t)}
            className={`h-7 rounded-lg px-2 text-[11px] font-medium capitalize ${filter === t ? "bg-brand/12 text-brand" : "text-ink3 hover:bg-panel3"}`}
          >
            {t}
          </button>
        ))}
        {onClose && (
          <IconBtn label="Close" className="ml-auto h-7 w-7" onClick={onClose}>
            <X size={14} />
          </IconBtn>
        )}
      </div>
      <div className="scroll-thin flex-1 overflow-y-auto px-1 pb-3">
        {list.length === 0 ? (
          <EmptyState icon={<ClipboardList size={18} />} title="কোনো mark নেই" desc="PDF এ টেক্সট সিলেক্ট করে highlight বা underline করুন।" />
        ) : (
          <ul className="space-y-2">
            {list.map((a) => (
              <li key={a.id}>
                <button
                  onClick={() => onActive(a)}
                  className={`group flex w-full gap-2 rounded-xl border p-2.5 text-left transition-colors ${
                    activeId === a.id ? "border-brand/60 bg-brand/8" : "border-line bg-panel2 hover:border-line2"
                  }`}
                >
                  <span className="mt-0.5 h-full w-1 shrink-0 rounded-full" style={{ background: a.color }} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-ink3">
                      <MoveRight size={10} /> p.{a.page} · {a.type}
                    </span>
                    <span className="mt-1 line-clamp-2 block text-[12.5px] leading-snug text-ink">{a.text || a.note || "(no text)"}</span>
                    {a.note && <span className="mt-1 line-clamp-1 block text-[11px] italic text-ink2 font-bengali">{a.note}</span>}
                  </span>
                  <span
                    role="button"
                    tabIndex={-1}
                    onClick={(e) => {
                      e.stopPropagation();
                      onRemove(a.id);
                    }}
                    className="shrink-0 self-start rounded p-1 text-ink3 opacity-0 transition-opacity hover:text-bad group-hover:opacity-100"
                  >
                    <X size={13} />
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
