"use client";

import { useEffect, useState, type ButtonHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

/* -------------------------------- Button -------------------------------- */
type Variant = "primary" | "secondary" | "ghost" | "danger" | "outline";
const VARIANTS: Record<Variant, string> = {
  primary: "bg-emerald-500 text-slate-950 hover:bg-emerald-400 font-semibold shadow-[0_0_20px_-6px_rgba(16,185,129,0.7)]",
  secondary: "bg-slate-800 text-slate-100 hover:bg-slate-700 border border-white/10",
  ghost: "text-slate-300 hover:bg-white/[0.07] hover:text-white",
  danger: "bg-rose-500/90 text-white hover:bg-rose-500 font-semibold",
  outline: "border border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/10",
};

interface BtnProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: "xs" | "sm" | "md";
  icon?: ReactNode;
  loading?: boolean;
}

export function Button({ variant = "secondary", size = "md", icon, loading, className, children, disabled, ...rest }: BtnProps) {
  return (
    <button
      disabled={disabled || loading}
      className={cn(
        "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg transition disabled:cursor-not-allowed disabled:opacity-45",
        size === "xs" && "px-2 py-1 text-[11px]",
        size === "sm" && "px-3 py-1.5 text-xs",
        size === "md" && "px-4 py-2 text-sm",
        VARIANTS[variant],
        className,
      )}
      {...rest}
    >
      {loading ? <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" /> : icon}
      {children}
    </button>
  );
}

/* --------------------------------- Field -------------------------------- */
export function Field({ label, hint, error, children, className }: { label: ReactNode; hint?: ReactNode; error?: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn("block", className)}>
      <span className="mb-1 flex items-center justify-between text-xs font-medium text-slate-300">{label}</span>
      {children}
      {error ? <span className="mt-1 block text-[11px] text-rose-400">{error}</span> : hint ? <span className="mt-1 block text-[11px] text-slate-500">{hint}</span> : null}
    </label>
  );
}

const inputCls =
  "w-full rounded-lg border border-white/10 bg-slate-900/80 px-3 py-2 text-sm text-slate-100 outline-none transition placeholder:text-slate-600 focus:border-emerald-500/60 focus:ring-1 focus:ring-emerald-500/30";

export function TextInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cn(inputCls, props.className)} />;
}

/** Numeric input that tolerates partial typing ("0.", "") and emits numbers. */
export function NumberInput({
  value,
  onChange,
  prefix,
  suffix,
  step,
  className,
  placeholder,
}: {
  value: number | null;
  onChange: (n: number) => void;
  prefix?: string;
  suffix?: string;
  step?: number | string;
  className?: string;
  placeholder?: string;
}) {
  const [text, setText] = useState(value === null || Number.isNaN(value) ? "" : String(value));
  useEffect(() => {
    setText((prev) => (Number(prev) === value ? prev : value === null || Number.isNaN(value) ? "" : String(value)));
  }, [value]);
  return (
    <div className="relative">
      {prefix && <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-500">{prefix}</span>}
      <input
        inputMode="decimal"
        step={step}
        value={text}
        placeholder={placeholder}
        onChange={(e) => {
          const v = e.target.value.replace(",", ".");
          if (/^-?\d*\.?\d*$/.test(v)) {
            setText(v);
            onChange(v === "" || v === "." || v === "-" ? NaN : Number(v));
          }
        }}
        className={cn(inputCls, prefix && "pl-7", suffix && "pr-9", "tabular-nums", className)}
      />
      {suffix && <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-500">{suffix}</span>}
    </div>
  );
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={cn(inputCls, "appearance-none pr-8", props.className)} />;
}

export function Toggle({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label?: ReactNode; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="inline-flex items-center gap-2 disabled:opacity-50"
    >
      <span className={cn("relative h-5 w-9 rounded-full transition", checked ? "bg-emerald-500" : "bg-slate-700")}>
        <span className={cn("absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all", checked ? "left-[18px]" : "left-0.5")} />
      </span>
      {label && <span className="text-xs text-slate-300">{label}</span>}
    </button>
  );
}

export function Slider({ value, min, max, step = 1, onChange }: { value: number; min: number; max: number; step?: number; onChange: (n: number) => void }) {
  return (
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={Number.isNaN(value) ? min : value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-white/10 accent-emerald-500"
    />
  );
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  className,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { id: T; label: ReactNode }[];
  className?: string;
}) {
  return (
    <div className={cn("inline-flex rounded-lg border border-white/10 bg-slate-900/80 p-0.5", className)}>
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          onClick={() => onChange(o.id)}
          className={cn(
            "rounded-md px-3 py-1.5 text-xs font-medium transition",
            value === o.id ? "bg-emerald-500 text-slate-950" : "text-slate-400 hover:text-white",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
