"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { CheckCircle2, Info, TriangleAlert, X, XCircle } from "lucide-react";

/* ------------------------------------------------------------------ Button */

type BtnProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "outline" | "ghost" | "danger" | "soft";
  size?: "xs" | "sm" | "md";
  loading?: boolean;
};

export function Button({ variant = "primary", size = "md", loading, className = "", children, disabled, ...rest }: BtnProps) {
  const sizes = { xs: "h-7 px-2.5 text-xs gap-1", sm: "h-9 px-3 text-sm gap-1.5", md: "h-10 px-4 text-sm gap-2" }[size];
  const variants = {
    primary:
      "bg-brand text-white hover:brightness-110 shadow-[0_10px_30px_-14px_var(--brand)] disabled:bg-line2 disabled:text-ink3 disabled:shadow-none",
    soft: "bg-panel3 text-ink hover:bg-line border border-line",
    outline: "border border-line2 text-ink hover:bg-panel3",
    ghost: "text-ink2 hover:bg-panel3 hover:text-ink",
    danger: "bg-bad text-white hover:brightness-110",
  }[variant];
  return (
    <button
      {...rest}
      disabled={disabled || loading}
      className={`inline-flex select-none items-center justify-center rounded-xl font-medium transition-all active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-70 ${sizes} ${variants} ${className}`}
    >
      {loading && <Spinner size={size === "xs" ? 12 : 14} />}
      {children}
    </button>
  );
}

export function IconBtn({
  label,
  active,
  className = "",
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string; active?: boolean }) {
  return (
    <button
      {...rest}
      title={label}
      aria-label={label}
      className={`grid h-9 w-9 place-items-center rounded-lg border text-ink2 transition-colors hover:bg-panel3 hover:text-ink ${
        active ? "border-brand/60 bg-brand/10 text-brand" : "border-transparent"
      } ${className}`}
    />
  );
}

export function Spinner({ size = 16, className = "" }: { size?: number; className?: string }) {
  return (
    <svg className={`spin ${className}`} width={size} height={size} viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity=".22" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

/* ------------------------------------------------------------------- Input */

export function Field({
  label,
  hint,
  children,
}: {
  label?: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      {label && <span className="mb-1.5 block text-xs font-semibold tracking-wide text-ink2 uppercase">{label}</span>}
      {children}
      {hint && <span className="mt-1 block text-xs text-ink3">{hint}</span>}
    </label>
  );
}

export const inputCls =
  "w-full rounded-xl border border-line bg-panel2 px-3.5 py-2.5 text-sm text-ink outline-none transition-all placeholder:text-ink3 focus:border-brand/70 focus:ring-4 focus:ring-brand/12 disabled:opacity-60";

export function Input(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${inputCls} ${props.className ?? ""}`} />;
}

export function Textarea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={`${inputCls} resize-none ${props.className ?? ""}`} />;
}

/* ------------------------------------------------------------------- Modal */

export function Modal({
  open,
  onClose,
  title,
  desc,
  children,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  desc?: string;
  children: ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center p-0 sm:items-center sm:p-6">
      <div className="absolute inset-0 bg-[#050914]/60 backdrop-blur-[2px]" onClick={onClose} />
      <div
        role="dialog"
        aria-modal
        className={`animate-pop relative w-full ${wide ? "sm:max-w-2xl" : "sm:max-w-md"} rounded-t-2xl border border-line bg-panel p-5 shadow-2xl sm:rounded-2xl`}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h3 className="font-display text-lg font-semibold">{title}</h3>
            {desc && <p className="mt-0.5 text-sm text-ink2">{desc}</p>}
          </div>
          <IconBtn label="Close" onClick={onClose}>
            <X size={16} />
          </IconBtn>
        </div>
        {children}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------ Empty & load */

export function EmptyState({
  icon,
  title,
  desc,
  action,
}: {
  icon: ReactNode;
  title: string;
  desc: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-line2 bg-panel2/60 px-6 py-14 text-center">
      <div className="mb-4 grid h-14 w-14 place-items-center rounded-2xl border border-line bg-panel3 text-brand">{icon}</div>
      <h3 className="font-display text-base font-semibold">{title}</h3>
      <p className="mt-1.5 max-w-sm text-sm text-ink2">{desc}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`skeleton rounded-xl ${className}`} />;
}

export function Chip({ children, tone = "line" }: { children: ReactNode; tone?: "line" | "brand" | "good" | "bad" }) {
  const tones = {
    line: "border-line bg-panel3 text-ink2",
    brand: "border-brand/35 bg-brand/10 text-brand",
    good: "border-good/35 bg-good/10 text-good",
    bad: "border-bad/35 bg-bad/10 text-bad",
  }[tone];
  return <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${tones}`}>{children}</span>;
}

/* -------------------------------------------------------------------- misc */

export function Avatar({ name, color, size = 32 }: { name: string; color: string; size?: number }) {
  const txt = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
  return (
    <span
      className="grid shrink-0 place-items-center rounded-full font-semibold text-white"
      style={{ width: size, height: size, background: color, fontSize: size * 0.4 }}
    >
      {txt || "P"}
    </span>
  );
}

/** Very small markdown renderer for Study AI replies (bold, code, lists). */
export function Rich({ text }: { text: string }) {
  const html = useMemo(() => {
    const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c] as string);
    return esc(text)
      .split(/\n/)
      .map((line) => {
        const l = line
          .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
          .replace(/`([^`]+)`/g, "<code>$1</code>");
        if (/^\s*[-•]\s+/.test(l)) return `<div class="flex gap-2"><span class="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-brand"></span><span>${l.replace(/^\s*[-•]\s+/, "")}</span></div>`;
        if (!l.trim()) return "<div class='h-1.5'></div>";
        return `<div>${l}</div>`;
      })
      .join("");
  }, [text]);
  return <div className="text-[13.5px] leading-relaxed text-ink2" dangerouslySetInnerHTML={{ __html: html }} />;
}

/* ------------------------------------------------------------------ Toasts */

type Toast = { id: number; title: string; desc?: string; tone?: "info" | "good" | "bad"; action?: { label: string; run: () => void } };
const ToastCtx = createContext<{ push: (t: Omit<Toast, "id">) => void }>({ push: () => {} });
export const useToast = () => useContext(ToastCtx);

export function Toaster({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const idRef = useRef(0);
  const push = useCallback((t: Omit<Toast, "id">) => {
    const id = ++idRef.current;
    setItems((prev) => [...prev.slice(-3), { ...t, id }]);
    setTimeout(() => setItems((prev) => prev.filter((x) => x.id !== id)), 4200);
  }, []);
  const value = useMemo(() => ({ push }), [push]);
  return (
    <ToastCtx.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed bottom-4 right-4 z-[90] flex w-[min(92vw,360px)] flex-col gap-2">
        {items.map((t) => {
          const Icon = t.tone === "good" ? CheckCircle2 : t.tone === "bad" ? XCircle : Info;
          const color = t.tone === "good" ? "text-good" : t.tone === "bad" ? "text-bad" : "text-brand";
          return (
            <div key={t.id} className="animate-pop pointer-events-auto flex items-start gap-3 rounded-xl border border-line bg-panel p-3 shadow-xl">
              <Icon size={17} className={`mt-0.5 shrink-0 ${color}`} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-ink">{t.title}</p>
                {t.desc && <p className="mt-0.5 truncate text-xs text-ink2">{t.desc}</p>}
              </div>
              {t.action && (
                <button
                  onClick={() => {
                    t.action?.run();
                    setItems((p) => p.filter((x) => x.id !== t.id));
                  }}
                  className="shrink-0 rounded-lg border border-line px-2 py-1 text-xs font-medium text-ink hover:bg-panel3"
                >
                  {t.action.label}
                </button>
              )}
              <button onClick={() => setItems((p) => p.filter((x) => x.id !== t.id))} className="shrink-0 text-ink3 hover:text-ink">
                <TriangleAlert size={0} />
                <X size={14} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastCtx.Provider>
  );
}
