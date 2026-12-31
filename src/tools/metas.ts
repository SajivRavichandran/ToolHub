import type { ToolMeta } from "@/tools/types";

import { meta as summarizer } from "@/tools/summarizer/meta";
import { meta as explainCode } from "@/tools/explain-code/meta";
import { meta as csrGenerator } from "@/tools/csr-generator/meta";
import { meta as jwtCreator } from "@/tools/jwt-creator/meta";
import { meta as jwtDecoder } from "@/tools/jwt-decoder/meta";
import { meta as rewrite } from "@/tools/rewrite/meta";
import { meta as jsonFormatter } from "@/tools/json-formatter/meta";
import { meta as wordCounter } from "@/tools/word-counter/meta";
import { meta as textCompare } from "@/tools/text-compare/meta";
import { meta as base64 } from "@/tools/base64/meta";
import { meta as urlTools } from "@/tools/url-tools/meta";
import { meta as uuid } from "@/tools/uuid/meta";
import { meta as hash } from "@/tools/hash/meta";
import { meta as xmlFormatter } from "@/tools/xml-formatter/meta";
import { meta as yamlTools } from "@/tools/yaml-tools/meta";
import { meta as regexTester } from "@/tools/regex-tester/meta";
import { meta as redactor } from "@/tools/redactor/meta";
import { meta as curlConverter } from "@/tools/curl-converter/meta";
import { meta as secretGen } from "@/tools/secret-gen/meta";
import { meta as httpReference } from "@/tools/http-reference/meta";
import { meta as mockJson } from "@/tools/mock-json/meta";

/**
 * The single ordered list of tools. This is the ONLY place a new tool's
 * metadata is registered. Pure data — safe to import on the server.
 *
 * To add a tool: create `src/tools/<id>/meta.ts`, add one line here, and
 * (for a local tool) one line in `registry.tsx` mapping its component.
 */
export const toolMetas: ToolMeta[] = [
  summarizer,
  explainCode,
  csrGenerator,
  jwtCreator,
  jwtDecoder,
  rewrite,
  jsonFormatter,
  xmlFormatter,
  yamlTools,
  wordCounter,
  textCompare,
  base64,
  urlTools,
  uuid,
  hash,
  regexTester,
  redactor,
  curlConverter,
  secretGen,
  mockJson,
  httpReference,
];
