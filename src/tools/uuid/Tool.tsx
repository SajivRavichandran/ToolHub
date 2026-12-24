"use client";

import { useState } from "react";
import type { ToolComponentProps } from "@/tools/types";
import { ErrorNote, OutputPanel, SampleResetBar } from "@/components/tool-ui";
import { generateUuids, type UuidVersion } from "./uuid";

export function UuidGenerator(_props: ToolComponentProps) {
  const [version, setVersion] = useState<UuidVersion>("v4");
  const [count, setCount] = useState(5);
  const [uppercase, setUppercase] = useState(false);
  const [hyphens, setHyphens] = useState(true);
  const [ids, setIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  const run = () => {
    const n = Number(count);
    if (!Number.isFinite(n) || n < 1) {
      setError("Count must be a whole number of at least 1.");
      setIds([]);
      return;
    }
    if (n > 1000) {
      setError("Count is capped at 1000.");
      setIds([]);
      return;
    }
    setError(null);
    setIds(generateUuids(version, n, { uppercase, hyphens }));
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-4">
        <div className="inline-flex w-fit rounded-lg border border-neutral-300 p-1 dark:border-neutral-700">
          {(["v4", "v7"] as UuidVersion[]).map((v) => (
            <button
              key={v}
              onClick={() => setVersion(v)}
              className={`rounded-md px-4 py-1 text-sm font-medium uppercase transition ${
                version === v
                  ? "bg-blue-600 text-white"
                  : "text-neutral-600 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-800"
              }`}
            >
              {v}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-2 text-sm text-neutral-600 dark:text-neutral-300">
          <span>Count</span>
          <input
            type="number"
            min={1}
            max={1000}
            value={count}
            onChange={(e) => setCount(Number(e.target.value))}
            className="w-24 rounded-md border border-neutral-300 bg-white px-2 py-1 text-sm outline-none focus:ring-2 focus:ring-blue-500 dark:border-neutral-700 dark:bg-neutral-900"
          />
        </label>
        <label className="flex items-center gap-2 text-sm text-neutral-600 dark:text-neutral-300">
          <input
            type="checkbox"
            checked={uppercase}
            onChange={(e) => setUppercase(e.target.checked)}
            className="h-4 w-4"
          />
          <span>Uppercase</span>
        </label>
        <label className="flex items-center gap-2 text-sm text-neutral-600 dark:text-neutral-300">
          <input
            type="checkbox"
            checked={hyphens}
            onChange={(e) => setHyphens(e.target.checked)}
            className="h-4 w-4"
          />
          <span>Hyphens</span>
        </label>
      </div>

      <p className="text-xs text-neutral-500 dark:text-neutral-400">
        {version === "v4"
          ? "v4 — fully random, the common choice for unordered identifiers."
          : "v7 — millisecond timestamp prefix, so ids sort by creation time (great for DB keys)."}
      </p>

      <SampleResetBar
        onReset={() => {
          setIds([]);
          setError(null);
        }}
      >
        <button
          onClick={run}
          className="rounded-md bg-blue-600 px-4 py-1 text-sm font-medium text-white transition hover:bg-blue-700"
        >
          Generate
        </button>
      </SampleResetBar>

      {error && <ErrorNote>{error}</ErrorNote>}
      {ids.length > 0 && (
        <OutputPanel value={ids.join("\n")} label={`${ids.length} UUID${ids.length > 1 ? "s" : ""}`} />
      )}
    </div>
  );
}
