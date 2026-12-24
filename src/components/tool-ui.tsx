"use client";

import { useState } from "react";
import type { KeyboardEvent, ReactNode } from "react";

/** Copy-to-clipboard button with a transient "Copied" state. */
export function CopyButton({
  text,
  label = "Copy",
  className = "",
}: {
  text: string;
  label?: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      disabled={!text}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 1200);
        } catch {
          /* clipboard unavailable — ignore */
        }
      }}
      className={`rounded-md bg-neutral-200 px-3 py-1 text-sm font-medium text-neutral-800 transition hover:bg-neutral-300 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-neutral-800 dark:text-neutral-100 dark:hover:bg-neutral-700 ${className}`}
    >
      {copied ? "✓ Copied" : label}
    </button>
  );
}

/** A small "Use sample" / "Reset" action row; either handler is optional. */
export function SampleResetBar({
  onSample,
  onReset,
  children,
}: {
  onSample?: () => void;
  onReset?: () => void;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {onSample && (
        <button
          type="button"
          onClick={onSample}
          className="rounded-md border border-neutral-300 px-3 py-1 text-sm font-medium transition hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-800"
        >
          Use sample
        </button>
      )}
      {onReset && (
        <button
          type="button"
          onClick={onReset}
          className="rounded-md border border-neutral-300 px-3 py-1 text-sm font-medium transition hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-800"
        >
          Reset
        </button>
      )}
      {children}
    </div>
  );
}

/** Consistent error callout. */
export function ErrorNote({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
      {children}
    </div>
  );
}

/** Monospace output block with an integrated Copy button. */
export function OutputPanel({
  value,
  label,
  className = "",
  mono = true,
}: {
  value: string;
  label?: string;
  className?: string;
  mono?: boolean;
}) {
  if (!value) return null;
  return (
    <div className="flex flex-col gap-2">
      {label && (
        <span className="text-xs font-medium uppercase tracking-wide text-neutral-400">
          {label}
        </span>
      )}
      <pre
        className={`max-h-[45vh] overflow-auto whitespace-pre-wrap break-all rounded-lg border border-neutral-200 bg-neutral-50 p-3 text-sm dark:border-neutral-800 dark:bg-neutral-950 ${
          mono ? "font-mono" : ""
        } ${className}`}
      >
        {value}
      </pre>
      <CopyButton text={value} className="w-fit" />
    </div>
  );
}

/** onKeyDown handler that runs `run` on Ctrl/Cmd+Enter. */
export function onCtrlEnter(run: () => void) {
  return (e: KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      run();
    }
  };
}
