"use client";

import { useMemo, useState } from "react";
import type { ToolComponentProps } from "@/tools/types";
import {
  ErrorNote,
  OutputPanel,
  SampleResetBar,
} from "@/components/tool-ui";
import {
  autoDetectMode,
  decodeBase64,
  encodeBase64,
  type B64Mode,
  type B64Variant,
} from "./base64";

const SAMPLE = "Hello, ToolHub 👋 — Base64 me!";

export function Base64Tool(_props: ToolComponentProps) {
  const [mode, setMode] = useState<B64Mode>("auto");
  const [variant, setVariant] = useState<B64Variant>("standard");
  const [pemStrip, setPemStrip] = useState(false);
  const [input, setInput] = useState("");

  const { output, error, effective } = useMemo(() => {
    if (!input) {
      return { output: "", error: null as string | null, effective: mode };
    }
    const eff = mode === "auto" ? autoDetectMode(input, pemStrip) : mode;
    try {
      const out =
        eff === "encode"
          ? encodeBase64(input, variant)
          : decodeBase64(input, { pemStrip });
      return { output: out, error: null, effective: eff };
    } catch (e) {
      return {
        output: "",
        error: (e as Error).message || "Invalid input",
        effective: eff,
      };
    }
  }, [input, mode, variant, pemStrip]);

  const modes: B64Mode[] = ["auto", "encode", "decode"];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-4">
        <div className="inline-flex w-fit rounded-lg border border-neutral-300 p-1 dark:border-neutral-700">
          {modes.map((m) => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={`rounded-md px-4 py-1 text-sm font-medium capitalize transition ${
                mode === m
                  ? "bg-blue-600 text-white"
                  : "text-neutral-600 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-800"
              }`}
            >
              {m}
            </button>
          ))}
        </div>

        <label className="flex items-center gap-2 text-sm text-neutral-600 dark:text-neutral-300">
          <span>Variant</span>
          <select
            value={variant}
            onChange={(e) => setVariant(e.target.value as B64Variant)}
            className="rounded-md border border-neutral-300 bg-white px-2 py-1 text-sm outline-none focus:ring-2 focus:ring-blue-500 dark:border-neutral-700 dark:bg-neutral-900"
          >
            <option value="standard">Standard</option>
            <option value="urlsafe">URL-safe</option>
          </select>
        </label>

        <label className="flex items-center gap-2 text-sm text-neutral-600 dark:text-neutral-300">
          <input
            type="checkbox"
            checked={pemStrip}
            onChange={(e) => setPemStrip(e.target.checked)}
            className="h-4 w-4"
          />
          <span>Strip PEM armor (decode)</span>
        </label>
      </div>

      <textarea
        value={input}
        onChange={(e) => setInput(e.target.value)}
        placeholder="Paste text or Base64 — direction is auto-detected…"
        spellCheck={false}
        className="h-32 w-full resize-y rounded-lg border border-neutral-300 bg-white p-3 font-mono text-sm outline-none focus:ring-2 focus:ring-blue-500 dark:border-neutral-700 dark:bg-neutral-900"
      />

      <SampleResetBar
        onSample={() => {
          setMode("auto");
          setInput(SAMPLE);
        }}
        onReset={() => setInput("")}
      >
        {input && mode === "auto" && (
          <span className="text-sm text-neutral-500 dark:text-neutral-400">
            Detected: <strong>{effective === "encode" ? "Encode" : "Decode"}</strong>
          </span>
        )}
      </SampleResetBar>

      {error ? (
        <ErrorNote>{error}</ErrorNote>
      ) : (
        <OutputPanel
          value={output}
          label={effective === "encode" ? "Base64" : "Decoded text"}
        />
      )}
    </div>
  );
}
