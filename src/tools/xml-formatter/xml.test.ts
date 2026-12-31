import { describe, it, expect } from "vitest";
import { formatXml, minifyXml, validateXml, XmlError } from "./xml";

describe("validateXml", () => {
  it("accepts well-formed XML", () => {
    expect(validateXml("<a><b>x</b></a>")).toBe(true);
  });
  it("rejects a mismatched close tag", () => {
    expect(() => validateXml("<a></b>")).toThrow(XmlError);
    expect(() => validateXml("<a></b>")).toThrow(/Mismatched/);
  });
  it("rejects an unclosed tag", () => {
    expect(() => validateXml("<a><b></a>")).toThrow(/Mismatched|Unclosed/);
  });
  it("rejects a stray closing tag", () => {
    expect(() => validateXml("</a>")).toThrow(/nothing is open/);
  });
  it("rejects an unterminated tag", () => {
    expect(() => validateXml("<a")).toThrow(/Unterminated tag/);
  });
  it("accepts self-closing tags", () => {
    expect(validateXml('<root><img src="x"/></root>')).toBe(true);
  });
});

describe("formatXml", () => {
  it("indents nested elements", () => {
    expect(formatXml("<a><b>x</b></a>")).toBe("<a>\n  <b>x</b>\n</a>");
  });
  it("keeps leaf text inline", () => {
    expect(formatXml("<a><b>hi</b><c>yo</c></a>")).toBe(
      "<a>\n  <b>hi</b>\n  <c>yo</c>\n</a>",
    );
  });
  it("handles self-closing, comments and declarations", () => {
    const xml = '<?xml version="1.0"?><root><!--c--><x/></root>';
    expect(formatXml(xml)).toBe(
      '<?xml version="1.0"?>\n<root>\n  <!--c-->\n  <x/>\n</root>',
    );
  });
  it("respects a custom indent", () => {
    expect(formatXml("<a><b>x</b></a>", 4)).toBe("<a>\n    <b>x</b>\n</a>");
  });
  it("does not split tags with quoted '>' in attributes", () => {
    expect(formatXml('<a><b c="x>y">t</b></a>')).toBe(
      '<a>\n  <b c="x>y">t</b>\n</a>',
    );
  });
});

describe("minifyXml", () => {
  it("collapses inter-tag whitespace", () => {
    const pretty = "<a>\n  <b>x</b>\n</a>";
    expect(minifyXml(pretty)).toBe("<a><b>x</b></a>");
  });
  it("preserves CDATA", () => {
    const xml = "<a><![CDATA[ keep  this ]]></a>";
    expect(minifyXml(xml)).toBe("<a><![CDATA[ keep  this ]]></a>");
  });
});
