"use client";

import { Fragment, useMemo, useState } from "react";
import type { ToolComponentProps } from "@/tools/types";
import { ErrorNote, OutputPanel, SampleResetBar } from "@/components/tool-ui";
import { runRegex, replaceRegex } from "./regex";

const FLAG_DEFS: { flag: string; label: string }[] = [
  { flag: "g", label: "global" },
  { flag: "i", label: "ignore case" },
  { flag: "m", label: "multiline" },
  { flag: "s", label: "dotall" },
  { flag: "u", label: "unicode" },
  { flag: "y", label: "sticky" },
];

const SAMPLE = {
  pattern: "(?<user>\\w+)@(?<domain>[\\w.]+)",
  flags: "g",
  text: "Contact alice@example.com or bob@mail.test for details.",
  replacement: "$<user> [at] $<domain>",
};

/** Render text with matched spans highlighted. */
function Highlighted({
  text,
  ranges,
}: {
  text: string;
  ranges: { start: number; end: number }[];
}) {
  if (ranges.length === 0) return <>{text}</>;
  const out: React.ReactNode[] = [];
  let cursor = 0;
  ranges.forEach((r, i) => {
    if (r.start > cursor) out.push(<Fragment key={`t${i}`}>{text.slice(cursor, r.start)}</Fragment>);
    out.push(
      <mark
        key={`m${i}`}
        className="rounded bg-yellow-200 text-black dark:bg-yellow-500/70 dark:text-black"
      >
        {text.slice(r.start, r.end)}
      </mark>,
    );
    cursor = r.end;
  });
  if (cursor < text.length) out.push(<Fragment key="tend">{text.slice(cursor)}</Fragment>);
  return <>{out}</>;
}

export function RegexTester(_props: ToolComponentProps) {
  const [pattern, setPattern] = useState("");
  const [flags, setFlags] = useState("g");
  const [text, setText] = useState("");
  const [replacement, setReplacement] = useState("");
  const [showReplace, setShowReplace] = useState(false);

  const toggleFlag = (f: string) =>
    setFlags((cur) => (cur.includes(f) ? cur.replace(f, "") : cur + f));

  const result = useMemo(() => runRegex(pattern, flags, text), [pattern, flags, text]);
  const ranges = useMemo(
    () => result.matches.map((m) => ({ start: m.index, end: m.index + m.match.length })),
    [result],
  );
  const replaced = useMemo(
    () => (showReplace ? replaceRegex(pattern, flags, text, replacement) : null),
    [showReplace, pattern, flags, text, replacement],
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <span className="font-mono text-lg text-neutral-400">/</span>
          <input
            value={pattern}
            onChange={(e) => setPattern(e.target.value)}
            placeholder="pattern"
            spellCheck={false}
            className="flex-1 rounded-md border border-neutral-300 bg-white px-3 py-2 font-mono text-sm outline-none focus:ring-2 focus:ring-blue-500 dark:border-neutral-700 dark:bg-neutral-900"
          />
          <span className="font-mono text-lg text-neutral-400">/{flags}</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {FLAG_DEFS.map(({ flag, label }) => (
            <button
              key={flag}
              onClick={() => toggleFlag(flag)}
              title={label}
              className={`rounded-md border px-2 py-1 text-xs font-medium transition ${
                flags.includes(flag)
                  ? "border-blue-600 bg-blue-600 text-white"
                  : "border-neutral-300 text-neutral-600 hover:bg-neutral-100 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800"
              }`}
            >
              {flag} · {label}
            </button>
          ))}
        </div>
      </div>

      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Test string…"
        spellCheck={false}
        className="h-32 w-full resize-y rounded-lg border border-neutral-300 bg-white p-3 font-mono text-sm outline-none focus:ring-2 focus:ring-blue-500 dark:border-neutral-700 dark:bg-neutral-900"
      />

      <SampleResetBar
        onSample={() => {
          setPattern(SAMPLE.pattern);
          setFlags(SAMPLE.flags);
          setText(SAMPLE.text);
          setReplacement(SAMPLE.replacement);
          setShowReplace(true);
        }}
        onReset={() => {
          setPattern("");
          setText("");
          setReplacement("");
          setShowReplace(false);
        }}
      >
        <label className="flex items-center gap-2 text-sm text-neutral-600 dark:text-neutral-300">
          <input
            type="checkbox"
            checked={showReplace}
            onChange={(e) => setShowReplace(e.target.checked)}
            className="h-4 w-4"
          />
          Replace
        </label>
      </SampleResetBar>

      {result.error && <ErrorNote>Invalid regex: {result.error}</ErrorNote>}

      {!result.error && pattern && (
        <>
          <div className="flex flex-col gap-2">
            <span className="text-xs font-medium uppercase tracking-wide text-neutral-400">
              {result.matches.length} match{result.matches.length === 1 ? "" : "es"}
            </span>
            {text && (
              <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-neutral-200 bg-neutral-50 p-3 font-mono text-sm dark:border-neutral-800 dark:bg-neutral-950">
                <Highlighted text={text} ranges={ranges} />
              </pre>
            )}
          </div>

          {result.matches.length > 0 && (
            <div className="overflow-hidden rounded-lg border border-neutral-200 dark:border-neutral-800">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-neutral-50 text-left text-xs uppercase tracking-wide text-neutral-400 dark:bg-neutral-900">
                    <th className="p-2">#</th>
                    <th className="p-2">Match</th>
                    <th className="p-2">Groups</th>
                  </tr>
                </thead>
                <tbody>
                  {result.matches.map((m, i) => {
                    const named = Object.entries(m.namedGroups);
                    return (
                      <tr
                        key={i}
                        className="border-t border-neutral-200 align-top dark:border-neutral-800"
                      >
                        <td className="p-2 font-mono text-neutral-400">{i + 1}</td>
                        <td className="break-all p-2 font-mono">{m.match}</td>
                        <td className="break-all p-2 font-mono text-neutral-500">
                          {named.length > 0
                            ? named.map(([k, v]) => `${k}: ${JSON.stringify(v)}`).join(", ")
                            : m.groups.length > 0
                              ? m.groups.map((g, j) => `$${j + 1}: ${JSON.stringify(g)}`).join(", ")
                              : "—"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {showReplace && (
        <div className="flex flex-col gap-2">
          <input
            value={replacement}
            onChange={(e) => setReplacement(e.target.value)}
            placeholder="Replacement (use $1, $<name>, $&)…"
            spellCheck={false}
            className="w-full rounded-md border border-neutral-300 bg-white px-3 py-2 font-mono text-sm outline-none focus:ring-2 focus:ring-blue-500 dark:border-neutral-700 dark:bg-neutral-900"
          />
          {replaced?.error ? (
            <ErrorNote>{replaced.error}</ErrorNote>
          ) : (
            <OutputPanel value={replaced?.output ?? ""} label="Result" />
          )}
        </div>
      )}
    </div>
  );
}
