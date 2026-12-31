"use client";

import { useMemo, useState } from "react";
import type { ToolComponentProps } from "@/tools/types";
import { ErrorNote, OutputPanel, SampleResetBar } from "@/components/tool-ui";
import { formatXml, minifyXml } from "./xml";

type Mode = "format" | "minify";

const SAMPLE =
  '<?xml version="1.0" encoding="UTF-8"?><catalog><book id="b1"><title>XML Basics</title><price>9.99</price></book><!-- more soon --><book id="b2"><title>Deep Dive</title></book></catalog>';

export function XmlFormatter(_props: ToolComponentProps) {
  const [mode, setMode] = useState<Mode>("format");
  const [indent, setIndent] = useState(2);
  const [input, setInput] = useState("");

  const { output, error } = useMemo(() => {
    if (!input.trim()) return { output: "", error: null as string | null };
    try {
      return {
        output: mode === "minify" ? minifyXml(input) : formatXml(input, indent),
        error: null,
      };
    } catch (e) {
      return { output: "", error: (e as Error).message };
    }
  }, [input, mode, indent]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-4">
        <div className="inline-flex w-fit rounded-lg border border-neutral-300 p-1 dark:border-neutral-700">
          {(["format", "minify"] as Mode[]).map((m) => (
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
        {mode === "format" && (
          <label className="flex items-center gap-2 text-sm text-neutral-600 dark:text-neutral-300">
            Indent
            <select
              value={indent}
              onChange={(e) => setIndent(Number(e.target.value))}
              className="rounded-md border border-neutral-300 bg-white px-2 py-1 text-sm dark:border-neutral-700 dark:bg-neutral-900"
            >
              <option value={2}>2 spaces</option>
              <option value={4}>4 spaces</option>
            </select>
          </label>
        )}
      </div>

      <textarea
        value={input}
        onChange={(e) => setInput(e.target.value)}
        placeholder="Paste XML here…"
        spellCheck={false}
        className="h-44 w-full resize-y rounded-lg border border-neutral-300 bg-white p-3 font-mono text-sm outline-none focus:ring-2 focus:ring-blue-500 dark:border-neutral-700 dark:bg-neutral-900"
      />

      <SampleResetBar onSample={() => setInput(SAMPLE)} onReset={() => setInput("")} />

      {error ? <ErrorNote>{error}</ErrorNote> : <OutputPanel value={output} />}
    </div>
  );
}
