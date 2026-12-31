"use client";

import { useMemo, useState } from "react";
import type { ToolComponentProps } from "@/tools/types";
import { ErrorNote, OutputPanel, SampleResetBar } from "@/components/tool-ui";
import { jsonToYaml, yamlToJson } from "./yaml";

type Direction = "yaml2json" | "json2yaml";

const SAMPLE_YAML =
  "name: ToolHub\nversion: 2\ntags:\n  - dev\n  - local\nnested:\n  enabled: true\n  retries: 3";
const SAMPLE_JSON =
  '{\n  "name": "ToolHub",\n  "version": 2,\n  "tags": ["dev", "local"]\n}';

export function YamlTools(_props: ToolComponentProps) {
  const [dir, setDir] = useState<Direction>("yaml2json");
  const [input, setInput] = useState("");

  const { output, error } = useMemo(() => {
    if (!input.trim()) return { output: "", error: null as string | null };
    try {
      return {
        output: dir === "yaml2json" ? yamlToJson(input, 2) : jsonToYaml(input),
        error: null,
      };
    } catch (e) {
      return { output: "", error: (e as Error).message };
    }
  }, [input, dir]);

  const yamlToJsonMode = dir === "yaml2json";

  return (
    <div className="flex flex-col gap-4">
      <div className="inline-flex w-fit rounded-lg border border-neutral-300 p-1 dark:border-neutral-700">
        {(
          [
            ["yaml2json", "YAML → JSON"],
            ["json2yaml", "JSON → YAML"],
          ] as [Direction, string][]
        ).map(([d, label]) => (
          <button
            key={d}
            onClick={() => setDir(d)}
            className={`rounded-md px-4 py-1 text-sm font-medium transition ${
              dir === d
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
        placeholder={yamlToJsonMode ? "Paste YAML here…" : "Paste JSON here…"}
        spellCheck={false}
        className="h-44 w-full resize-y rounded-lg border border-neutral-300 bg-white p-3 font-mono text-sm outline-none focus:ring-2 focus:ring-blue-500 dark:border-neutral-700 dark:bg-neutral-900"
      />

      <SampleResetBar
        onSample={() => setInput(yamlToJsonMode ? SAMPLE_YAML : SAMPLE_JSON)}
        onReset={() => setInput("")}
      />

      {error ? (
        <ErrorNote>{error}</ErrorNote>
      ) : (
        <OutputPanel value={output} label={yamlToJsonMode ? "JSON" : "YAML"} />
      )}
    </div>
  );
}
