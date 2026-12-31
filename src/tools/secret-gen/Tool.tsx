"use client";

import { useEffect, useMemo, useState } from "react";
import type { ToolComponentProps } from "@/tools/types";
import {
  CopyButton,
  ErrorNote,
  OutputPanel,
  SampleResetBar,
} from "@/components/tool-ui";
import {
  generatePassword,
  generateSecret,
  totp,
  type SecretFormat,
  type TotpAlgo,
} from "./secret";

type Tab = "secret" | "totp";

function SecretTab() {
  const [format, setFormat] = useState<SecretFormat>("hex");
  const [bytes, setBytes] = useState(32);
  const [length, setLength] = useState(20);
  const [sets, setSets] = useState({ lower: true, upper: true, digits: true, symbols: true });
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);

  const run = () => {
    try {
      setError(null);
      setValue(
        format === "password"
          ? generatePassword({ length, ...sets })
          : generateSecret(format, bytes),
      );
    } catch (e) {
      setError((e as Error).message);
      setValue("");
    }
  };

  const formats: [SecretFormat, string][] = [
    ["hex", "Hex"],
    ["base64", "Base64"],
    ["base64url", "Base64URL"],
    ["password", "Password"],
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="inline-flex w-fit flex-wrap rounded-lg border border-neutral-300 p-1 dark:border-neutral-700">
        {formats.map(([f, label]) => (
          <button
            key={f}
            onClick={() => setFormat(f)}
            className={`rounded-md px-3 py-1 text-sm font-medium transition ${
              format === f
                ? "bg-blue-600 text-white"
                : "text-neutral-600 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-800"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {format === "password" ? (
        <div className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 text-sm text-neutral-600 dark:text-neutral-300">
            Length
            <input
              type="number"
              min={1}
              max={256}
              value={length}
              onChange={(e) => setLength(Number(e.target.value))}
              className="w-20 rounded-md border border-neutral-300 bg-white px-2 py-1 text-sm dark:border-neutral-700 dark:bg-neutral-900"
            />
          </label>
          {(["lower", "upper", "digits", "symbols"] as const).map((k) => (
            <label key={k} className="flex items-center gap-1 text-sm capitalize text-neutral-600 dark:text-neutral-300">
              <input
                type="checkbox"
                checked={sets[k]}
                onChange={(e) => setSets((s) => ({ ...s, [k]: e.target.checked }))}
                className="h-4 w-4"
              />
              {k}
            </label>
          ))}
        </div>
      ) : (
        <label className="flex w-fit items-center gap-2 text-sm text-neutral-600 dark:text-neutral-300">
          Bytes
          <input
            type="number"
            min={1}
            max={1024}
            value={bytes}
            onChange={(e) => setBytes(Number(e.target.value))}
            className="w-24 rounded-md border border-neutral-300 bg-white px-2 py-1 text-sm dark:border-neutral-700 dark:bg-neutral-900"
          />
        </label>
      )}

      <SampleResetBar onReset={() => { setValue(""); setError(null); }}>
        <button
          onClick={run}
          className="rounded-md bg-blue-600 px-4 py-1 text-sm font-medium text-white transition hover:bg-blue-700"
        >
          Generate
        </button>
      </SampleResetBar>

      {error && <ErrorNote>{error}</ErrorNote>}
      {value && <OutputPanel value={value} />}
    </div>
  );
}

function TotpTab() {
  const [secret, setSecret] = useState("");
  const [digits, setDigits] = useState(6);
  const [algo, setAlgo] = useState<TotpAlgo>("SHA-1");
  const [now, setNow] = useState(() => Date.now());
  const [state, setState] = useState<{ code: string; secondsRemaining: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (!secret.trim()) {
      setState(null);
      setError(null);
      return;
    }
    totp(secret, { digits, algo, timeMs: now })
      .then((r) => {
        if (!cancelled) {
          setState(r);
          setError(null);
        }
      })
      .catch((e) => {
        if (!cancelled) {
          setError((e as Error).message);
          setState(null);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [secret, digits, algo, now]);

  return (
    <div className="flex flex-col gap-4">
      <input
        value={secret}
        onChange={(e) => setSecret(e.target.value)}
        placeholder="Base32 secret, e.g. JBSWY3DPEHPK3PXP"
        spellCheck={false}
        className="w-full rounded-md border border-neutral-300 bg-white px-3 py-2 font-mono text-sm outline-none focus:ring-2 focus:ring-blue-500 dark:border-neutral-700 dark:bg-neutral-900"
      />
      <div className="flex flex-wrap items-center gap-4">
        <label className="flex items-center gap-2 text-sm text-neutral-600 dark:text-neutral-300">
          Digits
          <select
            value={digits}
            onChange={(e) => setDigits(Number(e.target.value))}
            className="rounded-md border border-neutral-300 bg-white px-2 py-1 text-sm dark:border-neutral-700 dark:bg-neutral-900"
          >
            <option value={6}>6</option>
            <option value={7}>7</option>
            <option value={8}>8</option>
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm text-neutral-600 dark:text-neutral-300">
          Algorithm
          <select
            value={algo}
            onChange={(e) => setAlgo(e.target.value as TotpAlgo)}
            className="rounded-md border border-neutral-300 bg-white px-2 py-1 text-sm dark:border-neutral-700 dark:bg-neutral-900"
          >
            <option value="SHA-1">SHA-1</option>
            <option value="SHA-256">SHA-256</option>
            <option value="SHA-512">SHA-512</option>
          </select>
        </label>
        <button
          onClick={() => setSecret("JBSWY3DPEHPK3PXP")}
          className="rounded-md border border-neutral-300 px-3 py-1 text-sm font-medium transition hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-800"
        >
          Use sample
        </button>
      </div>

      {error && <ErrorNote>{error}</ErrorNote>}
      {state && (
        <div className="flex items-center gap-4 rounded-lg border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
          <span className="font-mono text-3xl tracking-widest">{state.code}</span>
          <CopyButton text={state.code} />
          <div className="ml-auto flex items-center gap-2 text-sm text-neutral-500">
            <span className="tabular-nums">{state.secondsRemaining}s</span>
            <span className="relative inline-block h-6 w-6">
              <svg viewBox="0 0 36 36" className="h-6 w-6 -rotate-90">
                <circle cx="18" cy="18" r="16" fill="none" stroke="currentColor" strokeOpacity="0.2" strokeWidth="4" />
                <circle
                  cx="18"
                  cy="18"
                  r="16"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="4"
                  strokeDasharray={2 * Math.PI * 16}
                  strokeDashoffset={2 * Math.PI * 16 * (1 - state.secondsRemaining / 30)}
                />
              </svg>
            </span>
          </div>
        </div>
      )}
      <p className="text-xs text-neutral-500 dark:text-neutral-400">
        Codes are computed locally from the secret you paste — nothing is stored or sent.
      </p>
    </div>
  );
}

export function SecretGen(_props: ToolComponentProps) {
  const [tab, setTab] = useState<Tab>("secret");
  const tabs = useMemo(
    () => [
      { id: "secret" as Tab, label: "Secrets & passwords" },
      { id: "totp" as Tab, label: "TOTP" },
    ],
    [],
  );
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
      {tab === "secret" ? <SecretTab /> : <TotpTab />}
    </div>
  );
}
