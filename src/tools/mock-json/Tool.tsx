"use client";

import { useState } from "react";
import type { ToolComponentProps } from "@/tools/types";
import { ErrorNote, OutputPanel, SampleResetBar } from "@/components/tool-ui";
import { generateMock } from "./mock";

const SAMPLE = `{
  "id": "{{uuid}}",
  "name": "{{fullName}}",
  "email": "{{email}}",
  "age": "{{int:18..65}}",
  "active": "{{bool}}",
  "city": "{{city}}",
  "joined": "{{date:past}}",
  "role": "{{pick:admin|editor|viewer}}",
  "bio": "{{lorem:8}}"
}`;

const TOKENS = [
  "uuid", "firstName", "lastName", "fullName", "email", "city", "company",
  "word", "bool", "int:1..100", "float:0..1", "date", "date:past",
  "date:future", "lorem:5", "pick:a|b|c",
];

export function MockJson(_props: ToolComponentProps) {
  const [template, setTemplate] = useState("");
  const [count, setCount] = useState(3);
  const [output, setOutput] = useState("");
  const [error, setError] = useState<string | null>(null);

  const run = () => {
    try {
      setError(null);
      setOutput(generateMock(template, count));
    } catch (e) {
      setError((e as Error).message);
      setOutput("");
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-1 text-xs">
        {TOKENS.map((t) => (
          <code
            key={t}
            className="rounded bg-neutral-100 px-1.5 py-0.5 font-mono text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300"
          >{`{{${t}}}`}</code>
        ))}
      </div>

      <textarea
        value={template}
        onChange={(e) => setTemplate(e.target.value)}
        placeholder='Template JSON with {{tokens}}, e.g. {"id":"{{uuid}}"}'
        spellCheck={false}
        className="h-56 w-full resize-y rounded-lg border border-neutral-300 bg-white p-3 font-mono text-sm outline-none focus:ring-2 focus:ring-blue-500 dark:border-neutral-700 dark:bg-neutral-900"
      />

      <SampleResetBar
        onSample={() => setTemplate(SAMPLE)}
        onReset={() => {
          setTemplate("");
          setOutput("");
          setError(null);
        }}
      >
        <label className="flex items-center gap-2 text-sm text-neutral-600 dark:text-neutral-300">
          Count
          <input
            type="number"
            min={1}
            max={1000}
            value={count}
            onChange={(e) => setCount(Number(e.target.value))}
            className="w-20 rounded-md border border-neutral-300 bg-white px-2 py-1 text-sm dark:border-neutral-700 dark:bg-neutral-900"
          />
        </label>
        <button
          onClick={run}
          className="rounded-md bg-blue-600 px-4 py-1 text-sm font-medium text-white transition hover:bg-blue-700"
        >
          Generate
        </button>
      </SampleResetBar>

      {error && <ErrorNote>{error}</ErrorNote>}
      {output && <OutputPanel value={output} label="Mock data" />}
    </div>
  );
}
