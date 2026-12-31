"use client";

import { useMemo, useState } from "react";
import type { ToolComponentProps } from "@/tools/types";
import {
  ErrorNote,
  OutputPanel,
  SampleResetBar,
} from "@/components/tool-ui";
import {
  diffJson,
  escapeJson,
  formatJson,
  jsonToTypeScript,
  minifyJson,
  sortJson,
  unescapeJson,
  type DiffEntry,
} from "./json";

type Tab = "format" | "sort" | "escape" | "types" | "diff";

const SAMPLE = '{\n  "name": "ToolHub",\n  "version": 2,\n  "tags": ["dev", "local"],\n  "nested": { "ok": true }\n}';

function FormatTab() {
  const [input, setInput] = useState("");
  const [indent, setIndent] = useState(2);

  const { output, error } = useMemo(() => {
    if (!input.trim()) return { output: "", error: null as string | null };
    try {
      return {
        output: indent === 0 ? minifyJson(input) : formatJson(input, indent),
        error: null,
      };
    } catch (e) {
      return { output: "", error: (e as Error).message };
    }
  }, [input, indent]);

  return (
    <div className="flex flex-col gap-4">
      <label className="flex w-fit items-center gap-2 text-sm text-neutral-600 dark:text-neutral-300">
        Indent
        <select
          value={indent}
          onChange={(e) => setIndent(Number(e.target.value))}
          className="rounded-md border border-neutral-300 bg-white px-2 py-1 text-sm dark:border-neutral-700 dark:bg-neutral-900"
        >
          <option value={2}>2 spaces</option>
          <option value={4}>4 spaces</option>
          <option value={0}>Minified</option>
        </select>
      </label>
      <textarea
        value={input}
        onChange={(e) => setInput(e.target.value)}
        placeholder='Paste JSON, e.g. {"hello":"world"}'
        spellCheck={false}
        className="h-44 w-full resize-y rounded-lg border border-neutral-300 bg-white p-3 font-mono text-sm outline-none focus:ring-2 focus:ring-blue-500 dark:border-neutral-700 dark:bg-neutral-900"
      />
      <SampleResetBar onSample={() => setInput(SAMPLE)} onReset={() => setInput("")} />
      {error ? <ErrorNote>Invalid JSON: {error}</ErrorNote> : <OutputPanel value={output} />}
    </div>
  );
}

function SortTab() {
  const [input, setInput] = useState("");
  const { output, error } = useMemo(() => {
    if (!input.trim()) return { output: "", error: null as string | null };
    try {
      return { output: sortJson(input, 2), error: null };
    } catch (e) {
      return { output: "", error: (e as Error).message };
    }
  }, [input]);
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-neutral-500 dark:text-neutral-400">
        Recursively sorts object keys alphabetically. Array order is preserved.
      </p>
      <textarea
        value={input}
        onChange={(e) => setInput(e.target.value)}
        placeholder='{"b":1,"a":2}'
        spellCheck={false}
        className="h-40 w-full resize-y rounded-lg border border-neutral-300 bg-white p-3 font-mono text-sm outline-none focus:ring-2 focus:ring-blue-500 dark:border-neutral-700 dark:bg-neutral-900"
      />
      <SampleResetBar onSample={() => setInput(SAMPLE)} onReset={() => setInput("")} />
      {error ? <ErrorNote>Invalid JSON: {error}</ErrorNote> : <OutputPanel value={output} />}
    </div>
  );
}

function EscapeTab() {
  const [mode, setMode] = useState<"escape" | "unescape">("escape");
  const [input, setInput] = useState("");
  const { output, error } = useMemo(() => {
    if (!input) return { output: "", error: null as string | null };
    try {
      return {
        output: mode === "escape" ? escapeJson(input) : unescapeJson(input),
        error: null,
      };
    } catch (e) {
      return { output: "", error: (e as Error).message };
    }
  }, [input, mode]);
  return (
    <div className="flex flex-col gap-4">
      <div className="inline-flex w-fit rounded-lg border border-neutral-300 p-1 dark:border-neutral-700">
        {(["escape", "unescape"] as const).map((m) => (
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
      <textarea
        value={input}
        onChange={(e) => setInput(e.target.value)}
        placeholder={mode === "escape" ? "Raw text to escape…" : 'JSON string, e.g. "a\\tb"'}
        spellCheck={false}
        className="h-32 w-full resize-y rounded-lg border border-neutral-300 bg-white p-3 font-mono text-sm outline-none focus:ring-2 focus:ring-blue-500 dark:border-neutral-700 dark:bg-neutral-900"
      />
      <SampleResetBar
        onSample={() => {
          setMode("escape");
          setInput('He said "hi"\n\twith a tab');
        }}
        onReset={() => setInput("")}
      />
      {error ? <ErrorNote>{error}</ErrorNote> : <OutputPanel value={output} />}
    </div>
  );
}

function TypesTab() {
  const [input, setInput] = useState("");
  const [rootName, setRootName] = useState("Root");
  const { output, error } = useMemo(() => {
    if (!input.trim()) return { output: "", error: null as string | null };
    try {
      return { output: jsonToTypeScript(input, rootName || "Root"), error: null };
    } catch (e) {
      return { output: "", error: (e as Error).message };
    }
  }, [input, rootName]);
  return (
    <div className="flex flex-col gap-4">
      <label className="flex w-fit items-center gap-2 text-sm text-neutral-600 dark:text-neutral-300">
        Root type name
        <input
          value={rootName}
          onChange={(e) => setRootName(e.target.value)}
          className="rounded-md border border-neutral-300 bg-white px-2 py-1 font-mono text-sm dark:border-neutral-700 dark:bg-neutral-900"
        />
      </label>
      <textarea
        value={input}
        onChange={(e) => setInput(e.target.value)}
        placeholder='{"id":1,"name":"x"}'
        spellCheck={false}
        className="h-40 w-full resize-y rounded-lg border border-neutral-300 bg-white p-3 font-mono text-sm outline-none focus:ring-2 focus:ring-blue-500 dark:border-neutral-700 dark:bg-neutral-900"
      />
      <SampleResetBar onSample={() => setInput(SAMPLE)} onReset={() => setInput("")} />
      {error ? (
        <ErrorNote>Invalid JSON: {error}</ErrorNote>
      ) : (
        <OutputPanel value={output} label="TypeScript" />
      )}
    </div>
  );
}

function DiffRow({ entry }: { entry: DiffEntry }) {
  const color =
    entry.kind === "added"
      ? "text-green-600 dark:text-green-400"
      : entry.kind === "removed"
        ? "text-red-600 dark:text-red-400"
        : "text-amber-600 dark:text-amber-400";
  const sign = entry.kind === "added" ? "+" : entry.kind === "removed" ? "−" : "~";
  return (
    <div className="flex gap-2 border-b border-neutral-100 py-1 font-mono text-sm last:border-0 dark:border-neutral-800">
      <span className={`font-bold ${color}`}>{sign}</span>
      <span className="font-medium">{entry.path}</span>
      <span className="text-neutral-500">
        {entry.kind === "changed"
          ? `${JSON.stringify(entry.from)} → ${JSON.stringify(entry.to)}`
          : JSON.stringify(entry.kind === "added" ? entry.to : entry.from)}
      </span>
    </div>
  );
}

function DiffTab() {
  const [left, setLeft] = useState("");
  const [right, setRight] = useState("");
  const { entries, error } = useMemo(() => {
    if (!left.trim() || !right.trim())
      return { entries: null as DiffEntry[] | null, error: null as string | null };
    try {
      return { entries: diffJson(left, right), error: null };
    } catch (e) {
      return { entries: null, error: (e as Error).message };
    }
  }, [left, right]);
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <textarea
          value={left}
          onChange={(e) => setLeft(e.target.value)}
          placeholder="Left (original) JSON"
          spellCheck={false}
          className="h-40 w-full resize-y rounded-lg border border-neutral-300 bg-white p-3 font-mono text-sm outline-none focus:ring-2 focus:ring-blue-500 dark:border-neutral-700 dark:bg-neutral-900"
        />
        <textarea
          value={right}
          onChange={(e) => setRight(e.target.value)}
          placeholder="Right (new) JSON"
          spellCheck={false}
          className="h-40 w-full resize-y rounded-lg border border-neutral-300 bg-white p-3 font-mono text-sm outline-none focus:ring-2 focus:ring-blue-500 dark:border-neutral-700 dark:bg-neutral-900"
        />
      </div>
      <SampleResetBar
        onSample={() => {
          setLeft('{"a":1,"b":2,"tags":["x"]}');
          setRight('{"a":1,"b":3,"c":4,"tags":["x","y"]}');
        }}
        onReset={() => {
          setLeft("");
          setRight("");
        }}
      />
      {error && <ErrorNote>Invalid JSON: {error}</ErrorNote>}
      {entries && (
        <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3 dark:border-neutral-800 dark:bg-neutral-950">
          {entries.length === 0 ? (
            <p className="text-sm text-neutral-500">No differences — the documents are equal.</p>
          ) : (
            <div className="flex flex-col">
              <span className="mb-2 text-xs font-medium uppercase tracking-wide text-neutral-400">
                {entries.length} change{entries.length > 1 ? "s" : ""}
              </span>
              {entries.map((e, i) => (
                <DiffRow key={i} entry={e} />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function JsonFormatter(_props: ToolComponentProps) {
  const [tab, setTab] = useState<Tab>("format");
  const tabs: { id: Tab; label: string }[] = [
    { id: "format", label: "Format / Minify" },
    { id: "sort", label: "Sort keys" },
    { id: "escape", label: "Escape" },
    { id: "types", label: "To TypeScript" },
    { id: "diff", label: "Diff" },
  ];
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-1 border-b border-neutral-200 dark:border-neutral-800">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium transition ${
              tab === t.id
                ? "border-blue-600 text-blue-600 dark:text-blue-400"
                : "border-transparent text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      {tab === "format" && <FormatTab />}
      {tab === "sort" && <SortTab />}
      {tab === "escape" && <EscapeTab />}
      {tab === "types" && <TypesTab />}
      {tab === "diff" && <DiffTab />}
    </div>
  );
}
