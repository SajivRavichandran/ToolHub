import { describe, it, expect } from "vitest";
import { redactText, REDACTORS, type RedactType } from "./redact";

const ALL: RedactType[] = REDACTORS.map((r) => r.type);

describe("redactText", () => {
  it("redacts an email with a label", () => {
    const r = redactText("ping alice@example.com now", ["email"]);
    expect(r.output).toBe("ping [EMAIL] now");
    expect(r.counts.email).toBe(1);
    expect(r.total).toBe(1);
  });

  it("block mode masks with same-length █", () => {
    const r = redactText("a@b.co", ["email"], "block");
    expect(r.output).toBe("█".repeat("a@b.co".length));
  });

  it("redacts an SSN", () => {
    const r = redactText("ssn 123-45-6789 end", ["ssn"]);
    expect(r.output).toBe("ssn [SSN] end");
  });

  it("redacts an IPv4 address", () => {
    expect(redactText("host 192.168.0.1", ["ipv4"]).output).toBe("host [IPV4]");
  });

  it("redacts a JWT before it looks like something else", () => {
    const jwt =
      "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.abc-DEF_123";
    const r = redactText(`token=${jwt}`, ALL);
    expect(r.output).toBe("token=[JWT]");
    expect(r.counts.jwt).toBe(1);
  });

  it("redacts an AWS access key id", () => {
    const r = redactText("AKIAIOSFODNN7EXAMPLE", ["apiKey"]);
    expect(r.output).toBe("[API_KEY]");
  });

  it("leaves disabled categories untouched", () => {
    const r = redactText("mail a@b.com ip 10.0.0.1", ["email"]);
    expect(r.output).toBe("mail [EMAIL] ip 10.0.0.1");
    expect(r.counts.ipv4).toBe(0);
  });

  it("counts multiple hits across types", () => {
    const r = redactText("a@b.com and c@d.org at 1.2.3.4", ["email", "ipv4"]);
    expect(r.counts.email).toBe(2);
    expect(r.counts.ipv4).toBe(1);
    expect(r.total).toBe(3);
  });

  it("returns text unchanged when nothing enabled", () => {
    const r = redactText("a@b.com", []);
    expect(r.output).toBe("a@b.com");
    expect(r.total).toBe(0);
  });

  it("does not misclassify an email as a phone number", () => {
    const r = redactText("alice@example.com", ALL);
    expect(r.output).toBe("[EMAIL]");
  });
});
