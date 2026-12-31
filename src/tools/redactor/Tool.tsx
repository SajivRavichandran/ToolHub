"use client";

import { useMemo, useState } from "react";
import type { ToolComponentProps } from "@/tools/types";
import { OutputPanel, SampleResetBar } from "@/components/tool-ui";
import { REDACTORS, redactText, type MaskMode, type RedactType } from "./redact";

const SAMPLE = `Hi, I'm Alice (alice@example.com, +1 415-555-0132).
Card 4111 1111 1111 1111, SSN 123-45-6789.
Server 10.0.0.42, token eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.abc-DEF_123
AWS key AKIAIOSFODNN7EXAMPLE`;

export function Redactor(_props: ToolComponentProps) {
  const [input, setInput] = useState("");
  const [mode, setMode] = useState<MaskMode>("label");
  const [enabled, setEnabled] = useState<RedactType[]>(
    REDACTORS.map((r) => r.type),
  );

  const toggle = (t: RedactType) =>
    setEnabled((cur) =>
      cur.includes(t) ? cur.filter((x) => x !== t) : [...cur, t],
    );

  const result = useMemo(
    () => redactText(input, enabled, mode),
    [input, enabled, mode],
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        {REDACTORS.map((r) => (
          <button
            key={r.type}
            onClick={() => toggle(r.type)}
            className={`rounded-md border px-2 py-1 text-xs font-medium transition ${
              enabled.includes(r.type)
                ? "border-blue-600 bg-blue-600 text-white"
                : "border-neutral-300 text-neutral-600 hover:bg-neutral-100 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800"
            }`}
          >
            {r.label}
            {result.counts[r.type] > 0 && (
              <span className="ml-1 opacity-70">({result.counts[r.type]})</span>
            )}
          </button>
        ))}
        <div className="ml-auto inline-flex rounded-lg border border-neutral-300 p-1 dark:border-neutral-700">
          {(["label", "block"] as MaskMode[]).map((m) => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={`rounded-md px-3 py-1 text-xs font-medium capitalize transition ${
                mode === m
                  ? "bg-blue-600 text-white"
                  : "text-neutral-600 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-800"
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      <textarea
        value={input}
        onChange={(e) => setInput(e.target.value)}
        placeholder="Paste text to scrub…"
        spellCheck={false}
        className="h-40 w-full resize-y rounded-lg border border-neutral-300 bg-white p-3 font-mono text-sm outline-none focus:ring-2 focus:ring-blue-500 dark:border-neutral-700 dark:bg-neutral-900"
      />

      <SampleResetBar onSample={() => setInput(SAMPLE)} onReset={() => setInput("")}>
        <span className="text-sm text-neutral-500 dark:text-neutral-400">
          {result.total} item{result.total === 1 ? "" : "s"} redacted
        </span>
      </SampleResetBar>

      <OutputPanel value={result.output} label="Redacted" mono={false} />
    </div>
  );
}
