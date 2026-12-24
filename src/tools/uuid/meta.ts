import type { ToolMeta } from "@/tools/types";

export const meta: ToolMeta = {
  id: "uuid",
  name: "UUID Generator",
  description:
    "Generate v4 (random) or v7 (time-ordered) UUIDs in bulk, with case and hyphen options. Runs locally.",
  icon: "🆔",
  type: "local",
};
