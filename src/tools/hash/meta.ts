import type { ToolMeta } from "@/tools/types";

export const meta: ToolMeta = {
  id: "hash",
  name: "Hash (SHA-2)",
  description:
    "Compute SHA-256/384/512 digests of text or a dropped file, entirely in your browser. Runs locally.",
  icon: "#️⃣",
  type: "local",
};
