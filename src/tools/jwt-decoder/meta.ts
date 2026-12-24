import type { ToolMeta } from "@/tools/types";

export const meta: ToolMeta = {
  id: "jwt-decoder",
  name: "JWT Decoder",
  description:
    "Decode a JWT's header, payload and claims with readable expiry — no signature verification. Runs locally.",
  icon: "🔎",
  type: "local",
};
