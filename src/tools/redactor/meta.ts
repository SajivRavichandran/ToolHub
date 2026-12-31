import type { ToolMeta } from "@/tools/types";

export const meta: ToolMeta = {
  id: "redactor",
  name: "Text Redactor",
  description:
    "Detect and mask emails, phone numbers, cards, SSNs, IPs, JWTs and API keys in text. Runs locally.",
  icon: "🙈",
  type: "local",
};
