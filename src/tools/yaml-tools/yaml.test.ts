import { describe, it, expect } from "vitest";
import { yamlToJson, jsonToYaml, validateYaml } from "./yaml";

describe("yamlToJson", () => {
  it("converts a simple mapping", () => {
    expect(yamlToJson("name: ToolHub\nversion: 2")).toBe(
      '{\n  "name": "ToolHub",\n  "version": 2\n}',
    );
  });
  it("converts nested structures and lists", () => {
    const yaml = "a:\n  - 1\n  - 2\nb:\n  c: true";
    expect(JSON.parse(yamlToJson(yaml))).toEqual({ a: [1, 2], b: { c: true } });
  });
  it("returns empty string for empty input", () => {
    expect(yamlToJson("")).toBe("");
  });
  it("throws on invalid YAML", () => {
    expect(() => yamlToJson("a:\n  - 1\n - 2")).toThrow();
  });
});

describe("jsonToYaml", () => {
  it("converts JSON to YAML", () => {
    const yaml = jsonToYaml('{"name":"ToolHub","tags":["a","b"]}');
    expect(yaml).toContain("name: ToolHub");
    expect(yaml).toContain("- a");
    expect(yaml).toContain("- b");
  });
  it("round-trips YAML -> JSON -> YAML", () => {
    const yaml = "name: x\nitems:\n  - 1\n  - 2\n";
    const json = yamlToJson(yaml);
    const back = jsonToYaml(json);
    expect(yamlToJson(back)).toBe(json);
  });
  it("throws on invalid JSON", () => {
    expect(() => jsonToYaml("{not json}")).toThrow(/Invalid JSON/);
  });
});

describe("validateYaml", () => {
  it("accepts valid YAML", () => {
    expect(validateYaml("a: 1")).toBe(true);
  });
  it("throws on invalid YAML", () => {
    expect(() => validateYaml("a:\n  - 1\n - 2")).toThrow();
  });
});
