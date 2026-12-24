// In-memory handoff for cross-tool navigation (e.g. "Open in Decoder" from the
// JWT Creator). Deliberately NOT persisted — never written to storage, disk or
// the URL — so pasted inputs are not retained anywhere, per ToolHub's
// local-only / no-persistence rule. The payload is read once and cleared.

let pending: { toolId: string; payload: unknown } | null = null;

export function setHandoff(toolId: string, payload: unknown): void {
  pending = { toolId, payload };
}

/** Read and clear the handoff payload for a tool, if one is waiting. */
export function consumeHandoff<T = unknown>(toolId: string): T | undefined {
  if (pending && pending.toolId === toolId) {
    const p = pending.payload as T;
    pending = null;
    return p;
  }
  return undefined;
}
