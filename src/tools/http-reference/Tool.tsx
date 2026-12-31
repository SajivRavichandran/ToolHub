"use client";

import { useMemo, useState } from "react";
import type { ToolComponentProps } from "@/tools/types";
import { HEADERS, STATUS_CODES, statusClass } from "./data";

type Tab = "status" | "headers";

const CLASS_COLOR: Record<string, string> = {
  Informational: "text-blue-600 dark:text-blue-400",
  Success: "text-green-600 dark:text-green-400",
  Redirection: "text-amber-600 dark:text-amber-400",
  "Client Error": "text-orange-600 dark:text-orange-400",
  "Server Error": "text-red-600 dark:text-red-400",
};

export function HttpReference(_props: ToolComponentProps) {
  const [tab, setTab] = useState<Tab>("status");
  const [q, setQ] = useState("");

  const query = q.trim().toLowerCase();

  const statuses = useMemo(
    () =>
      STATUS_CODES.filter(
        (s) =>
          !query ||
          String(s.code).includes(query) ||
          s.text.toLowerCase().includes(query) ||
          s.summary.toLowerCase().includes(query),
      ),
    [query],
  );
  const headers = useMemo(
    () =>
      HEADERS.filter(
        (h) =>
          !query ||
          h.name.toLowerCase().includes(query) ||
          h.summary.toLowerCase().includes(query),
      ),
    [query],
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-1 border-b border-neutral-200 dark:border-neutral-800">
        {([
          ["status", "Status codes"],
          ["headers", "Headers"],
        ] as [Tab, string][]).map(([id, label]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium transition ${
              tab === id
                ? "border-blue-600 text-blue-600 dark:text-blue-400"
                : "border-transparent text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={tab === "status" ? "Search code or text (e.g. 404, timeout)…" : "Search header (e.g. cache, cors)…"}
        className="w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500 dark:border-neutral-700 dark:bg-neutral-900"
      />

      <div className="overflow-hidden rounded-lg border border-neutral-200 dark:border-neutral-800">
        {tab === "status" ? (
          <table className="w-full text-sm">
            <tbody>
              {statuses.map((s) => (
                <tr key={s.code} className="border-b border-neutral-100 align-top last:border-0 dark:border-neutral-800">
                  <td className={`w-16 p-2 font-mono font-bold ${CLASS_COLOR[statusClass(s.code)]}`}>{s.code}</td>
                  <td className="w-44 p-2 font-medium">{s.text}</td>
                  <td className="p-2 text-neutral-500 dark:text-neutral-400">{s.summary}</td>
                </tr>
              ))}
              {statuses.length === 0 && (
                <tr>
                  <td className="p-3 text-sm text-neutral-500">No matches.</td>
                </tr>
              )}
            </tbody>
          </table>
        ) : (
          <table className="w-full text-sm">
            <tbody>
              {headers.map((h) => (
                <tr key={h.name} className="border-b border-neutral-100 align-top last:border-0 dark:border-neutral-800">
                  <td className="w-56 break-all p-2 font-mono font-medium">{h.name}</td>
                  <td className="w-24 p-2 text-xs text-neutral-400">{h.direction}</td>
                  <td className="p-2 text-neutral-500 dark:text-neutral-400">{h.summary}</td>
                </tr>
              ))}
              {headers.length === 0 && (
                <tr>
                  <td className="p-3 text-sm text-neutral-500">No matches.</td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
