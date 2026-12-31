// YAML <-> JSON conversion backed by js-yaml (YAML 1.2). Pure and testable.
import { load, dump, YAMLException } from "js-yaml";

function friendly(e: unknown): string {
  if (e instanceof YAMLException) {
    // js-yaml messages include the mark (line/column) already.
    return e.message;
  }
  return (e as Error).message || "Could not parse input.";
}

/** Parse YAML and return pretty-printed JSON. */
export function yamlToJson(yaml: string, indent = 2): string {
  if (!yaml.trim()) return "";
  let data: unknown;
  try {
    data = load(yaml);
  } catch (e) {
    throw new Error(friendly(e));
  }
  if (data === undefined) return "";
  return JSON.stringify(data, null, indent);
}

/** Parse JSON and return YAML. */
export function jsonToYaml(json: string): string {
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch (e) {
    throw new Error(`Invalid JSON: ${(e as Error).message}`);
  }
  try {
    return dump(data, { indent: 2, lineWidth: -1, noRefs: true });
  } catch (e) {
    throw new Error(friendly(e));
  }
}

/** Validate YAML; returns true or throws with a readable message. */
export function validateYaml(yaml: string): true {
  try {
    load(yaml);
    return true;
  } catch (e) {
    throw new Error(friendly(e));
  }
}
