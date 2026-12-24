"use client";

import { useEffect, useMemo, useState } from "react";
import type { ToolComponentProps } from "@/tools/types";
import { consumeHandoff } from "@/lib/tool-handoff";
import {
  CopyButton,
  ErrorNote,
  SampleResetBar,
} from "@/components/tool-ui";
import {
  analyzeTime,
  decodeJwt,
  humanizeDuration,
  type TimeClaim,
} from "./jwt-decode";

const b64url = (o: unknown) =>
  btoa(JSON.stringify(o))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

const SAMPLE = `${b64url({ alg: "HS256", typ: "JWT" })}.${b64url({
  sub: "1234567890",
  name: "Ada Lovelace",
  admin: true,
  iat: 1516239022,
  exp: 1516242622,
})}.signature_is_not_verified`;

export function JwtDecoder({ openTool }: ToolComponentProps) {
  const [input, setInput] = useState("");

  // Pick up a token handed over from the JWT Creator ("Open in Decoder").
  useEffect(() => {
    const t = consumeHandoff<string>("jwt-decoder");
    if (t) setInput(t);
  }, []);

  const result = useMemo(() => {
    if (!input.trim()) return null;
    try {
      const decoded = decodeJwt(input);
      return { decoded, error: null as string | null };
    } catch (e) {
      return { decoded: null, error: (e as Error).message };
    }
  }, [input]);

  const time = useMemo(
    () => (result?.decoded ? analyzeTime(result.decoded.payload) : null),
    [result],
  );

  return (
    <div className="flex flex-col gap-4">
      <textarea
        value={input}
        onChange={(e) => setInput(e.target.value)}
        placeholder="Paste a JWT (a 'Bearer ' prefix is fine)…"
        spellCheck={false}
        className="h-28 w-full resize-y rounded-lg border border-neutral-300 bg-white p-3 font-mono text-sm outline-none focus:ring-2 focus:ring-blue-500 dark:border-neutral-700 dark:bg-neutral-900"
      />

      <SampleResetBar
        onSample={() => setInput(SAMPLE)}
        onReset={() => setInput("")}
      >
        <button
          type="button"
          onClick={() => openTool?.("jwt-creator")}
          className="rounded-md border border-neutral-300 px-3 py-1 text-sm font-medium transition hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-800"
        >
          Open in Creator →
        </button>
        <span className="text-xs text-neutral-400">
          Decode only — signature is not verified.
        </span>
      </SampleResetBar>

      {result?.error && <ErrorNote>{result.error}</ErrorNote>}

      {result?.decoded && (
        <div className="flex flex-col gap-4">
          {time && <TimePanel time={time} />}

          <Segment
            label="Header"
            json={JSON.stringify(result.decoded.header, null, 2)}
          />
          <Segment
            label="Payload"
            json={JSON.stringify(result.decoded.payload, null, 2)}
          />

          <div className="flex flex-col gap-2">
            <span className="text-xs font-medium uppercase tracking-wide text-neutral-400">
              Signature (not verified)
            </span>
            <pre className="overflow-auto whitespace-pre-wrap break-all rounded-lg border border-neutral-200 bg-neutral-50 p-3 font-mono text-xs text-neutral-500 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-400">
              {result.decoded.signature || "(none)"}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}

function Segment({ label, json }: { label: string; json: string }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <span className="text-xs font-medium uppercase tracking-wide text-neutral-400">
          {label}
        </span>
        <CopyButton text={json} className="ml-auto" />
      </div>
      <pre className="max-h-[40vh] overflow-auto whitespace-pre-wrap break-all rounded-lg border border-neutral-200 bg-neutral-50 p-3 font-mono text-sm dark:border-neutral-800 dark:bg-neutral-950">
        {json}
      </pre>
    </div>
  );
}

function TimePanel({ time }: { time: ReturnType<typeof analyzeTime> }) {
  const badge = (() => {
    switch (time.status) {
      case "valid":
        return {
          cls: "bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300",
          text: `✓ Valid${
            time.expiresInSec !== undefined
              ? ` · expires in ${humanizeDuration(time.expiresInSec)}`
              : ""
          }`,
        };
      case "expired":
        return {
          cls: "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300",
          text: `✕ Expired${
            time.expiresInSec !== undefined
              ? ` ${humanizeDuration(time.expiresInSec)} ago`
              : ""
          }`,
        };
      case "not-yet-valid":
        return {
          cls: "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300",
          text: `⧗ Not valid yet${
            time.activeInSec !== undefined
              ? ` · active in ${humanizeDuration(time.activeInSec)}`
              : ""
          }`,
        };
      default:
        return {
          cls: "bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300",
          text: "No exp claim",
        };
    }
  })();

  return (
    <div className="flex flex-col gap-2 rounded-lg border border-neutral-200 p-3 dark:border-neutral-800">
      <span
        className={`w-fit rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge.cls}`}
      >
        {badge.text}
      </span>
      {time.claims.length > 0 && (
        <table className="text-xs">
          <tbody>
            {time.claims.map((c: TimeClaim) => (
              <tr key={c.name}>
                <td className="pr-3 font-mono font-semibold text-neutral-500">
                  {c.name}
                </td>
                <td className="pr-3 font-mono text-neutral-400">{c.seconds}</td>
                <td className="text-neutral-600 dark:text-neutral-300">
                  {c.date.toLocaleString()}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
