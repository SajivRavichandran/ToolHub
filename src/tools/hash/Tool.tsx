"use client";

import { useRef, useState } from "react";
import type { ToolComponentProps } from "@/tools/types";
import {
  CopyButton,
  ErrorNote,
  SampleResetBar,
} from "@/components/tool-ui";
import { HASH_ALGOS, hashAll, type HashAlgo } from "./hash";

type Source = "text" | "file";

export function HashTool(_props: ToolComponentProps) {
  const [source, setSource] = useState<Source>("text");
  const [text, setText] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  const [digests, setDigests] = useState<Record<HashAlgo, string> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const runText = async (value: string) => {
    setError(null);
    if (!value) {
      setDigests(null);
      return;
    }
    setBusy(true);
    try {
      setDigests(await hashAll(new TextEncoder().encode(value)));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const runFile = async (file: File) => {
    setError(null);
    setFileName(file.name);
    setBusy(true);
    try {
      const buf = await file.arrayBuffer();
      setDigests(await hashAll(buf));
    } catch (e) {
      setError((e as Error).message || "Could not read the file.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="inline-flex w-fit rounded-lg border border-neutral-300 p-1 dark:border-neutral-700">
        {(["text", "file"] as Source[]).map((s) => (
          <button
            key={s}
            onClick={() => {
              setSource(s);
              setDigests(null);
              setError(null);
              setFileName(null);
            }}
            className={`rounded-md px-4 py-1 text-sm font-medium capitalize transition ${
              source === s
                ? "bg-blue-600 text-white"
                : "text-neutral-600 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-800"
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      {source === "text" ? (
        <>
          <textarea
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              void runText(e.target.value);
            }}
            placeholder="Text to hash…"
            spellCheck={false}
            className="h-28 w-full resize-y rounded-lg border border-neutral-300 bg-white p-3 font-mono text-sm outline-none focus:ring-2 focus:ring-blue-500 dark:border-neutral-700 dark:bg-neutral-900"
          />
          <SampleResetBar
            onSample={() => {
              setText("abc");
              void runText("abc");
            }}
            onReset={() => {
              setText("");
              setDigests(null);
            }}
          />
        </>
      ) : (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            const f = e.dataTransfer.files?.[0];
            if (f) void runFile(f);
          }}
          onClick={() => inputRef.current?.click()}
          className={`flex h-32 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed p-4 text-center text-sm transition ${
            dragOver
              ? "border-blue-500 bg-blue-50 dark:bg-blue-950/30"
              : "border-neutral-300 hover:border-neutral-400 dark:border-neutral-700 dark:hover:border-neutral-600"
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void runFile(f);
            }}
          />
          <span className="font-medium text-neutral-600 dark:text-neutral-300">
            {fileName ?? "Drop a file here, or click to choose"}
          </span>
          <span className="text-xs text-neutral-400">
            The file never leaves your browser — hashed locally.
          </span>
        </div>
      )}

      {busy && (
        <p className="text-sm text-neutral-500 dark:text-neutral-400">Hashing…</p>
      )}
      {error && <ErrorNote>{error}</ErrorNote>}

      {digests && !busy && (
        <div className="flex flex-col gap-3">
          {HASH_ALGOS.map((algo) => (
            <div key={algo} className="flex flex-col gap-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium uppercase tracking-wide text-neutral-400">
                  {algo}
                </span>
                <CopyButton text={digests[algo]} />
              </div>
              <pre className="overflow-auto whitespace-pre-wrap break-all rounded-lg border border-neutral-200 bg-neutral-50 p-3 font-mono text-sm dark:border-neutral-800 dark:bg-neutral-950">
                {digests[algo]}
              </pre>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
