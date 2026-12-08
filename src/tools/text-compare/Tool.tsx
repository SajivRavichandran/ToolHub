"use client";

import { useMemo, useState } from "react";
import type { ToolComponentProps } from "@/tools/types";
import { diffLines, type DiffRow, type Seg } from "./diff";

type View = "split" | "inline";

export function TextCompare(_props: ToolComponentProps) {
  const [left, setLeft] = useState("");
  const [right, setRight] = useState("");
  const [view, setView] = useState<View>("split");
  const [ignoreCase, setIgnoreCase] = useState(false);
  const [ignoreWhitespace, setIgnoreWhitespace] = useState(false);
  const [trimLines, setTrimLines] = useState(false);

  const result = useMemo(
    () => diffLines(left, right, { ignoreCase, ignoreWhitespace, trimLines }),
    [left, right, ignoreCase, ignoreWhitespace, trimLines],
  );

  const hasInput = left.length > 0 || right.length > 0;
  const identical =
    hasInput &&
    result.stats.added === 0 &&
    result.stats.removed === 0 &&
    result.stats.changed === 0;

  function swap() {
    setLeft(right);
    setRight(left);
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Inputs */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="Original" value={left} onChange={setLeft} />
        <Field label="Changed" value={right} onChange={setRight} />
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        <div className="flex overflow-hidden rounded-lg border border-neutral-300 dark:border-neutral-700">
          <ViewBtn active={view === "split"} onClick={() => setView("split")}>
            Side by side
          </ViewBtn>
          <ViewBtn active={view === "inline"} onClick={() => setView("inline")}>
            Inline
          </ViewBtn>
        </div>
        <Check label="Ignore case" checked={ignoreCase} onChange={setIgnoreCase} />
        <Check
          label="Ignore whitespace"
          checked={ignoreWhitespace}
          onChange={setIgnoreWhitespace}
        />
        <Check label="Trim lines" checked={trimLines} onChange={setTrimLines} />
        <button
          onClick={swap}
          className="ml-auto rounded-lg border border-neutral-300 px-3 py-1.5 text-xs font-medium transition hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-800"
        >
          ⇄ Swap
        </button>
      </div>

      {/* Stats */}
      {hasInput && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Stat tone="add">+{result.stats.added} added</Stat>
          <Stat tone="del">−{result.stats.removed} removed</Stat>
          <Stat tone="chg">~{result.stats.changed} changed</Stat>
          <Stat tone="eq">{result.stats.unchanged} unchanged</Stat>
          {identical && (
            <span className="rounded-full bg-green-100 px-2 py-0.5 font-medium text-green-700 dark:bg-green-950 dark:text-green-300">
              ✓ Texts are identical
              {(ignoreCase || ignoreWhitespace || trimLines) &&
                " (with the options applied)"}
            </span>
          )}
        </div>
      )}

      {/* Diff output */}
      {hasInput && !identical && (
        <div className="overflow-hidden rounded-lg border border-neutral-200 font-mono text-[12.5px] leading-relaxed dark:border-neutral-800">
          {view === "split" ? (
            <SplitView rows={result.rows} />
          ) : (
            <InlineView rows={result.rows} />
          )}
        </div>
      )}

      {!hasInput && (
        <p className="rounded-lg border border-dashed border-neutral-300 p-6 text-center text-sm text-neutral-500 dark:border-neutral-700 dark:text-neutral-400">
          Paste text into both boxes to see a line-by-line and word-by-word diff.
        </p>
      )}
    </div>
  );
}

/* --------------------------------------------------------------- Split view */
function SplitView({ rows }: { rows: DiffRow[] }) {
  return (
    <div className="grid grid-cols-2 divide-x divide-neutral-200 dark:divide-neutral-800">
      <Side rows={rows} side="left" />
      <Side rows={rows} side="right" />
    </div>
  );
}

function Side({ rows, side }: { rows: DiffRow[]; side: "left" | "right" }) {
  return (
    <div className="min-w-0">
      {rows.map((row, i) => {
        const show =
          side === "left"
            ? row.type !== "insert"
            : row.type !== "delete";
        const text = side === "left" ? row.left : row.right;
        const no = side === "left" ? row.leftNo : row.rightNo;
        const segs = side === "left" ? row.leftSegs : row.rightSegs;
        const bg = rowBg(row.type, side);
        return (
          <div key={i} className={`flex gap-2 px-2 ${bg}`}>
            <span className="w-8 shrink-0 select-none text-right text-neutral-400 dark:text-neutral-600">
              {show ? no : ""}
            </span>
            <span className="w-3 shrink-0 select-none text-neutral-400 dark:text-neutral-600">
              {show ? gutter(row.type, side) : ""}
            </span>
            <span className="min-w-0 flex-1 whitespace-pre-wrap break-words">
              {show ? renderText(text, segs) : " "}
            </span>
          </div>
        );
      })}
    </div>
  );
}

/* -------------------------------------------------------------- Inline view */
function InlineView({ rows }: { rows: DiffRow[] }) {
  return (
    <div>
      {rows.map((row, i) => {
        if (row.type === "equal") {
          return (
            <Line key={i} bg="" sign=" " no={row.leftNo}>
              {row.left || " "}
            </Line>
          );
        }
        if (row.type === "insert") {
          return (
            <Line key={i} bg={rowBg("insert", "right")} sign="+" no={row.rightNo}>
              {row.right || " "}
            </Line>
          );
        }
        if (row.type === "delete") {
          return (
            <Line key={i} bg={rowBg("delete", "left")} sign="−" no={row.leftNo}>
              {row.left || " "}
            </Line>
          );
        }
        // replace → show removed then added
        return (
          <div key={i}>
            <Line bg={rowBg("replace", "left")} sign="−" no={row.leftNo}>
              {renderText(row.left, row.leftSegs)}
            </Line>
            <Line bg={rowBg("replace", "right")} sign="+" no={row.rightNo}>
              {renderText(row.right, row.rightSegs)}
            </Line>
          </div>
        );
      })}
    </div>
  );
}

function Line({
  children,
  bg,
  sign,
  no,
}: {
  children: React.ReactNode;
  bg: string;
  sign: string;
  no?: number;
}) {
  return (
    <div className={`flex gap-2 px-2 ${bg}`}>
      <span className="w-8 shrink-0 select-none text-right text-neutral-400 dark:text-neutral-600">
        {no ?? ""}
      </span>
      <span className="w-3 shrink-0 select-none text-neutral-400 dark:text-neutral-600">
        {sign}
      </span>
      <span className="min-w-0 flex-1 whitespace-pre-wrap break-words">
        {children}
      </span>
    </div>
  );
}

/* ------------------------------------------------------------------ helpers */
function renderText(text?: string, segs?: Seg[]) {
  if (segs && segs.length > 0) {
    return segs.map((s, i) =>
      s.changed ? (
        <mark
          key={i}
          className="rounded-sm bg-amber-200/70 text-inherit dark:bg-amber-500/30"
        >
          {s.text}
        </mark>
      ) : (
        <span key={i}>{s.text}</span>
      ),
    );
  }
  return text ?? "";
}

function gutter(type: DiffRow["type"], side: "left" | "right"): string {
  if (type === "equal") return " ";
  if (type === "replace") return "~";
  if (type === "delete") return side === "left" ? "−" : " ";
  return side === "right" ? "+" : " "; // insert
}

function rowBg(type: DiffRow["type"], side: "left" | "right"): string {
  if (type === "equal") return "";
  if (type === "replace")
    return "bg-amber-50 dark:bg-amber-950/30";
  if (type === "delete")
    return side === "left" ? "bg-red-50 dark:bg-red-950/40" : "bg-neutral-50 dark:bg-neutral-900/40";
  // insert
  return side === "right"
    ? "bg-green-50 dark:bg-green-950/40"
    : "bg-neutral-50 dark:bg-neutral-900/40";
}

/* ----------------------------------------------------------------- controls */
function Field({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-sm font-medium">{label}</span>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={`Paste the ${label.toLowerCase()} text…`}
        spellCheck={false}
        className="h-44 w-full resize-y rounded-lg border border-neutral-300 bg-white p-3 font-mono text-[12.5px] outline-none focus:ring-2 focus:ring-blue-500 dark:border-neutral-700 dark:bg-neutral-900"
      />
    </label>
  );
}

function ViewBtn({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`px-3 py-1.5 text-xs font-medium transition ${
        active
          ? "bg-blue-600 text-white"
          : "bg-white text-neutral-600 hover:bg-neutral-100 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800"
      }`}
    >
      {children}
    </button>
  );
}

function Check({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex items-center gap-1.5">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4"
      />
      <span>{label}</span>
    </label>
  );
}

function Stat({
  tone,
  children,
}: {
  tone: "add" | "del" | "chg" | "eq";
  children: React.ReactNode;
}) {
  const cls = {
    add: "bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300",
    del: "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300",
    chg: "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300",
    eq: "bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-400",
  }[tone];
  return (
    <span className={`rounded-full px-2 py-0.5 font-medium tabular-nums ${cls}`}>
      {children}
    </span>
  );
}
