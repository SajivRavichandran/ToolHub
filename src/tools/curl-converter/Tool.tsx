"use client";

import { useMemo, useState } from "react";
import type { ToolComponentProps } from "@/tools/types";
import { ErrorNote, OutputPanel, SampleResetBar } from "@/components/tool-ui";
import { parseCurl, toFetch, toPython } from "./curl";

type Target = "fetch" | "python";

const SAMPLE = `curl -X POST https://api.example.com/v1/users \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer TOKEN" \\
  -d '{"name":"Alice","role":"admin"}'`;

export function CurlConverter(_props: ToolComponentProps) {
  const [input, setInput] = useState("");
  const [target, setTarget] = useState<Target>("fetch");

  const { output, error } = useMemo(() => {
    if (!input.trim()) return { output: "", error: null as string | null };
    try {
      const parsed = parseCurl(input);
      return {
        output: target === "fetch" ? toFetch(parsed) : toPython(parsed),
        error: null,
      };
    } catch (e) {
      return { output: "", error: (e as Error).message };
    }
  }, [input, target]);

  return (
    <div className="flex flex-col gap-4">
      <div className="inline-flex w-fit rounded-lg border border-neutral-300 p-1 dark:border-neutral-700">
        {(
          [
            ["fetch", "JavaScript (fetch)"],
            ["python", "Python (requests)"],
          ] as [Target, string][]
        ).map(([t, label]) => (
          <button
            key={t}
            onClick={() => setTarget(t)}
            className={`rounded-md px-4 py-1 text-sm font-medium transition ${
              target === t
                ? "bg-blue-600 text-white"
                : "text-neutral-600 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-800"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <textarea
        value={input}
        onChange={(e) => setInput(e.target.value)}
        placeholder="Paste a curl command…"
        spellCheck={false}
        className="h-40 w-full resize-y rounded-lg border border-neutral-300 bg-white p-3 font-mono text-sm outline-none focus:ring-2 focus:ring-blue-500 dark:border-neutral-700 dark:bg-neutral-900"
      />

      <SampleResetBar onSample={() => setInput(SAMPLE)} onReset={() => setInput("")} />

      {error ? (
        <ErrorNote>{error}</ErrorNote>
      ) : (
        <OutputPanel value={output} label={target === "fetch" ? "JavaScript" : "Python"} />
      )}
    </div>
  );
}
