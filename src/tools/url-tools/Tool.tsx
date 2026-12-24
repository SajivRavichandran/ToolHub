"use client";

import { useMemo, useState } from "react";
import type { ToolComponentProps } from "@/tools/types";
import {
  ErrorNote,
  OutputPanel,
  SampleResetBar,
} from "@/components/tool-ui";
import {
  buildQuery,
  decodeUrl,
  encodeUrl,
  parseUrl,
  type ParsedQueryParam,
  type UrlEncodeMode,
} from "./url";

type Tab = "encode" | "parse" | "build";

const SAMPLE_URL =
  "https://user.example.com:8443/search?q=caf%C3%A9%20bar&page=2&tag=a%26b#results";

function EncodeTab() {
  const [mode, setMode] = useState<"encode" | "decode">("encode");
  const [encMode, setEncMode] = useState<UrlEncodeMode>("component");
  const [input, setInput] = useState("");

  const { output, error } = useMemo(() => {
    if (!input) return { output: "", error: null as string | null };
    try {
      return {
        output: mode === "encode" ? encodeUrl(input, encMode) : decodeUrl(input),
        error: null,
      };
    } catch (e) {
      return { output: "", error: (e as Error).message };
    }
  }, [input, mode, encMode]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-4">
        <div className="inline-flex w-fit rounded-lg border border-neutral-300 p-1 dark:border-neutral-700">
          {(["encode", "decode"] as const).map((m) => (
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
        {mode === "encode" && (
          <label className="flex items-center gap-2 text-sm text-neutral-600 dark:text-neutral-300">
            <span>Scope</span>
            <select
              value={encMode}
              onChange={(e) => setEncMode(e.target.value as UrlEncodeMode)}
              className="rounded-md border border-neutral-300 bg-white px-2 py-1 text-sm outline-none focus:ring-2 focus:ring-blue-500 dark:border-neutral-700 dark:bg-neutral-900"
            >
              <option value="component">Component (encodeURIComponent)</option>
              <option value="full">Full URL (encodeURI)</option>
            </select>
          </label>
        )}
      </div>
      <textarea
        value={input}
        onChange={(e) => setInput(e.target.value)}
        placeholder={mode === "encode" ? "Text to encode…" : "Encoded text to decode…"}
        spellCheck={false}
        className="h-28 w-full resize-y rounded-lg border border-neutral-300 bg-white p-3 font-mono text-sm outline-none focus:ring-2 focus:ring-blue-500 dark:border-neutral-700 dark:bg-neutral-900"
      />
      <SampleResetBar
        onSample={() => {
          setMode("decode");
          setInput("caf%C3%A9%20%26%20bar");
        }}
        onReset={() => setInput("")}
      />
      {error ? <ErrorNote>{error}</ErrorNote> : <OutputPanel value={output} />}
    </div>
  );
}

function ParseTab() {
  const [input, setInput] = useState("");
  const { parsed, error } = useMemo(() => {
    if (!input.trim()) return { parsed: null, error: null as string | null };
    try {
      return { parsed: parseUrl(input), error: null };
    } catch (e) {
      return { parsed: null, error: (e as Error).message };
    }
  }, [input]);

  return (
    <div className="flex flex-col gap-4">
      <textarea
        value={input}
        onChange={(e) => setInput(e.target.value)}
        placeholder="https://example.com/path?a=1&b=2#hash"
        spellCheck={false}
        className="h-20 w-full resize-y rounded-lg border border-neutral-300 bg-white p-3 font-mono text-sm outline-none focus:ring-2 focus:ring-blue-500 dark:border-neutral-700 dark:bg-neutral-900"
      />
      <SampleResetBar
        onSample={() => setInput(SAMPLE_URL)}
        onReset={() => setInput("")}
      />
      {error && <ErrorNote>{error}</ErrorNote>}
      {parsed && (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-[auto,1fr] gap-x-4 gap-y-1 rounded-lg border border-neutral-200 bg-neutral-50 p-3 text-sm dark:border-neutral-800 dark:bg-neutral-950">
            {([
              ["Protocol", parsed.protocol],
              ["Origin", parsed.origin],
              ["Hostname", parsed.hostname],
              ["Port", parsed.port || "(default)"],
              ["Path", parsed.pathname],
              ["Hash", parsed.hash || "—"],
            ] as const).map(([k, v]) => (
              <div key={k} className="contents">
                <span className="font-medium text-neutral-500 dark:text-neutral-400">
                  {k}
                </span>
                <span className="break-all font-mono">{v}</span>
              </div>
            ))}
          </div>
          <div>
            <span className="text-xs font-medium uppercase tracking-wide text-neutral-400">
              Query params ({parsed.params.length})
            </span>
            {parsed.params.length === 0 ? (
              <p className="mt-1 text-sm text-neutral-500">No query parameters.</p>
            ) : (
              <div className="mt-1 overflow-hidden rounded-lg border border-neutral-200 dark:border-neutral-800">
                <table className="w-full text-sm">
                  <tbody>
                    {parsed.params.map((p, i) => (
                      <tr
                        key={i}
                        className="border-b border-neutral-200 last:border-0 dark:border-neutral-800"
                      >
                        <td className="w-1/3 break-all bg-neutral-50 p-2 font-mono font-medium dark:bg-neutral-900">
                          {p.key}
                        </td>
                        <td className="break-all p-2 font-mono">{p.value}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function BuildTab() {
  const [base, setBase] = useState("");
  const [rows, setRows] = useState<ParsedQueryParam[]>([
    { key: "", value: "" },
  ]);

  const output = useMemo(() => buildQuery(rows, base), [rows, base]);

  const update = (i: number, patch: Partial<ParsedQueryParam>) =>
    setRows((r) => r.map((row, j) => (j === i ? { ...row, ...patch } : row)));
  const addRow = () => setRows((r) => [...r, { key: "", value: "" }]);
  const removeRow = (i: number) =>
    setRows((r) => (r.length > 1 ? r.filter((_, j) => j !== i) : r));

  return (
    <div className="flex flex-col gap-4">
      <input
        value={base}
        onChange={(e) => setBase(e.target.value)}
        placeholder="Base URL (optional) — e.g. https://example.com/path"
        spellCheck={false}
        className="w-full rounded-lg border border-neutral-300 bg-white p-2 font-mono text-sm outline-none focus:ring-2 focus:ring-blue-500 dark:border-neutral-700 dark:bg-neutral-900"
      />
      <div className="flex flex-col gap-2">
        {rows.map((row, i) => (
          <div key={i} className="flex items-center gap-2">
            <input
              value={row.key}
              onChange={(e) => update(i, { key: e.target.value })}
              placeholder="key"
              spellCheck={false}
              className="w-1/3 rounded-md border border-neutral-300 bg-white p-2 font-mono text-sm outline-none focus:ring-2 focus:ring-blue-500 dark:border-neutral-700 dark:bg-neutral-900"
            />
            <input
              value={row.value}
              onChange={(e) => update(i, { value: e.target.value })}
              placeholder="value"
              spellCheck={false}
              className="flex-1 rounded-md border border-neutral-300 bg-white p-2 font-mono text-sm outline-none focus:ring-2 focus:ring-blue-500 dark:border-neutral-700 dark:bg-neutral-900"
            />
            <button
              onClick={() => removeRow(i)}
              className="rounded-md border border-neutral-300 px-3 py-2 text-sm transition hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-800"
              aria-label="Remove row"
            >
              ✕
            </button>
          </div>
        ))}
      </div>
      <SampleResetBar
        onSample={() => {
          setBase("https://example.com/search");
          setRows([
            { key: "q", value: "café & bar" },
            { key: "page", value: "2" },
          ]);
        }}
        onReset={() => {
          setBase("");
          setRows([{ key: "", value: "" }]);
        }}
      >
        <button
          onClick={addRow}
          className="rounded-md border border-neutral-300 px-3 py-1 text-sm font-medium transition hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-800"
        >
          + Add param
        </button>
      </SampleResetBar>
      {output && (
        <OutputPanel value={output} label={base.trim() ? "URL" : "Query string"} />
      )}
    </div>
  );
}

export function UrlTools(_props: ToolComponentProps) {
  const [tab, setTab] = useState<Tab>("encode");
  const tabs: { id: Tab; label: string }[] = [
    { id: "encode", label: "Encode / Decode" },
    { id: "parse", label: "Parse URL" },
    { id: "build", label: "Build query" },
  ];
  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-1 border-b border-neutral-200 dark:border-neutral-800">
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
      {tab === "encode" && <EncodeTab />}
      {tab === "parse" && <ParseTab />}
      {tab === "build" && <BuildTab />}
    </div>
  );
}
