import type { ToolMeta } from "@/tools/types";

export const meta: ToolMeta = {
  id: "secret-gen",
  name: "Secret & TOTP",
  description:
    "Generate random secrets and passwords, and compute live TOTP (RFC 6238) codes. Runs locally.",
  icon: "🔐",
  type: "local",
};
