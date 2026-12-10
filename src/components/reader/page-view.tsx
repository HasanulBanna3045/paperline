"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { MessageSquarePlus, StickyNote, Trash2 } from "lucide-react";
import type { Ann } from "@/lib/client";

type Props = {
  pdf: any;
  pageNumber: number;
  scale: number;
  annotations: Ann[];
  activeId: string | null;
  onActive: (id: string | null) => void;
  onSelection: (payload: { text: string; rects: { x: number; y: number; w: number; h: number }[]; page: number }) => void;
  onDelete: (id: string) => void;
  onNote: (ann: Ann) => void;
  registerText?: (page: number, text: string) => void;
};

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

export function PageView({ pdf, pageNumber, scale, annotations, activeId, onActive, onSelection, onDelete, onNote, registerText }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const textRef = useRef<HTMLDivElement>(null);
  const spansRef = useRef<{ el: HTMLElement; rect: { x: number; y: number; w: number; h: number } }[]>([]);
  const [size, setSize] = useState({ w: 612, h: 792 });
  const [ready, setReady] = useState(false);
  const [rendered, setRendered] = useState(0);

  useEffect(() => {
    let cancelled = false;
    let task: any = null;
    (async () => {
      if (!pdf) return;
      const page = await pdf.getPage(pageNumber);
      const base = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale });
      if (cancelled) return;
      setSize({ w: viewport.width, h: viewport.height });

      const canvas = canvasRef.current!;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.floor(viewport.width * dpr);
      canvas.height = Math.floor(viewport.height * dpr);
      canvas.style.width = `${viewport.width}px`;
      canvas.style.height = `${viewport.height}px`;
      const ctx = canvas.getContext("2d")!;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      task = page.render({ canvasContext: ctx, viewport });
      await task.promise;
      if (cancelled) return;
      setRendered((n) => n + 1);

      const tc = await page.getTextContent();
      const layer = textRef.current;
      if (!layer || cancelled) return;
      layer.replaceChildren();
      const spans: Props extends never ? never : { el: HTMLElement; rect: { x: number; y: number; w: number; h: number } }[] = [];
      let plain = "";
      for (const item of tc.items as any[]) {
        if (!("str" in item) || !item.str) continue;
        plain += item.str + (item.hasEOL ? "\n" : " ");
        const tx = (window as any).pdfjsLib?.Util?.transform;
        const [x0, y0] = viewport.convertToViewportPoint(item.transform[4], item.transform[5]);
        const [x1, y1] = viewport.convertToViewportPoint(item.transform[4] + item.width, item.transform[5] + item.height);
        const top = Math.min(y0, y1);
        const h = Math.max(4, Math.abs(y0 - y1) || Math.abs(item.transform[3]));
        const w = Math.max(1, Math.abs(x1 - x0));
        void tx;
        const span = document.createElement("span");
        span.textContent = item.str;
        span.style.left = `${x0}px`;
        span.style.top = `${top}px`;
        span.style.fontSize = `${Math.max(4, Math.abs(item.transform[3]) || h)}px`;
        span.style.width = `${w}px`;
        span.style.height = `${h}px`;
        span.style.lineHeight = `${h}px`;
        layer.appendChild(span);
        const natural = span.getBoundingClientRect().width || w;
        const sx = natural > 0 ? w / natural : 1;
        span.style.transform = `scaleX(${sx.toFixed(4)})`;
        span.style.transformOrigin = "0 0";
        spans.push({
          el: span,
          rect: { x: x0 / viewport.width, y: top / viewport.height, w: w / viewport.width, h: h / viewport.height },
        });
      }
      spansRef.current = spans;
      registerText?.(pageNumber, plain);
      if (!cancelled) {
        setReady(true);
        setBaseScale(base.width);
      }
    })().catch(() => {});
    return () => {
      cancelled = true;
      try {
        task?.cancel?.();
      } catch {}
    };
  }, [pdf, pageNumber, scale, registerText]);

  const [baseScale, setBaseScale] = useState(612);
  void baseScale;

  /* apply / clear "bold" annotations onto the transparent text layer */
  useEffect(() => {
    if (!ready) return;
    const bolds = annotations.filter((a) => a.type === "bold");
    for (const s of spansRef.current) {
      const hit = bolds.some((a) => a.rects.some((r) => overlap(s.rect, r) > 0.35));
      s.el.classList.toggle("is-bold", hit);
    }
  }, [annotations, ready, rendered]);

  const handleSelect = useCallback(() => {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !wrapRef.current) return;
    const text = sel.toString().trim();
    if (text.length < 1) return;
    const pageBox = wrapRef.current.getBoundingClientRect();
    const rects: { x: number; y: number; w: number; h: number }[] = [];
    for (let i = 0; i < sel.rangeCount; i++) {
      const range = sel.getRangeAt(i);
      if (!wrapRef.current.contains(range.commonAncestorContainer)) continue;
      const list = range.getClientRects();
      for (let j = 0; j < list.length; j++) {
        const r = list[j];
        if (r.width < 1 || r.height < 1) continue;
        const x = clamp01((r.left - pageBox.left) / pageBox.width);
        const y = clamp01((r.top - pageBox.top) / pageBox.height);
        const w = clamp01(r.width / pageBox.width);
        const h = clamp01(r.height / pageBox.height);
        if (x + w > 0.002 && y + h > 0.002) rects.push({ x: +x.toFixed(4), y: +y.toFixed(4), w: +w.toFixed(4), h: +h.toFixed(4) });
      }
    }
    if (!rects.length) return;
    onSelection({ text, rects, page: pageNumber });
  }, [onSelection, pageNumber]);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    el.addEventListener("mouseup", handleSelect);
    return () => el.removeEventListener("mouseup", handleSelect);
  }, [handleSelect]);

  const pageAnn = annotations.filter((a) => a.page === pageNumber);

  return (
    <div className="relative mx-auto" style={{ width: size.w, height: size.h }}>
      <div ref={wrapRef} className="pl-page" style={{ width: size.w, height: size.h }}>
        {!ready && (
          <div className="absolute inset-0 z-10 grid place-items-center bg-white">
            <div className="skeleton h-full w-full opacity-60" />
          </div>
        )}
        <canvas ref={canvasRef} />

        {/* annotation layer (under the text so glyphs stay readable) */}
        <div className="absolute inset-0 z-[2]">
          {pageAnn.map((a) =>
            a.rects.map((r, i) => {
              const isNote = a.type === "note";
              const style: React.CSSProperties =
                a.type === "highlight"
                  ? { background: a.color }
                  : a.type === "underline"
                    ? { borderBottom: `2px solid ${a.color}`, background: `${a.color}14` }
                    : a.type === "strike"
                      ? { textDecoration: "line-through", textDecorationColor: a.color, background: `${a.color}12` }
                      : a.type === "bold"
                        ? { background: `${a.color}10` }
                        : { background: `${a.color}1f`, border: `1px solid ${a.color}80` };
              return (
                <div
                  key={`${a.id}-${i}`}
                  data-type={a.type}
                  data-selected={activeId === a.id ? "1" : "0"}
                  className="pl-ann animate-pop pointer-events-auto"
                  style={{
                    left: `${r.x * 100}%`,
                    top: `${r.y * 100}%`,
                    width: `${r.w * 100}%`,
                    height: `${r.h * 100}%`,
                    ...style,
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    onActive(a.id);
                  }}
                >
                  {isNote && i === 0 && (
                    <span className="absolute -right-2.5 -top-2.5 grid h-5 w-5 place-items-center rounded-full border border-white/60 shadow" style={{ background: a.color }}>
                      <StickyNote size={11} className="text-black/70" />
                    </span>
                  )}
                  {activeId === a.id && (
                    <span className="absolute -bottom-8 left-0 z-30 flex items-center gap-1 rounded-lg border border-line bg-panel p-1 shadow-xl">
                      <button className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium hover:bg-panel3" onClick={(e) => { e.stopPropagation(); onNote(a); }}>
                        <MessageSquarePlus size={12} /> Note
                      </button>
                      <button className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium text-bad hover:bg-bad/10" onClick={(e) => { e.stopPropagation(); onDelete(a.id); }}>
                        <Trash2 size={12} /> Remove
                      </button>
                    </span>
                  )}
                </div>
              );
            }),
          )}
        </div>

        <div ref={textRef} className="pl-text pl-bold-on z-[3]" />
      </div>
    </div>
  );
}

function overlap(a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }) {
  const x = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
  const y = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  const inter = x * y;
  return a.w * a.h > 0 ? inter / (a.w * a.h) : 0;
}
