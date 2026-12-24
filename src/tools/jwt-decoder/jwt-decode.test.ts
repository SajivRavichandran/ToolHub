import { describe, it, expect } from "vitest";
import {
  decodeJwt,
  normalizeToken,
  base64UrlToString,
  analyzeTime,
  humanizeDuration,
} from "./jwt-decode";

// Build a token from header/payload objects (unsigned — signature is cosmetic).
function makeToken(
  header: Record<string, unknown>,
  payload: Record<string, unknown>,
  sig = "sig",
): string {
  const enc = (o: unknown) =>
    Buffer.from(JSON.stringify(o)).toString("base64url");
  return `${enc(header)}.${enc(payload)}.${sig}`;
}

describe("base64UrlToString", () => {
  it("decodes url-safe base64 to UTF-8 (incl. unicode)", () => {
    const seg = Buffer.from("héllo 🌍").toString("base64url");
    expect(base64UrlToString(seg)).toBe("héllo 🌍");
  });
  it("throws on invalid base64url", () => {
    expect(() => base64UrlToString("@@@")).toThrow();
  });
});

describe("normalizeToken", () => {
  it("strips a Bearer prefix and whitespace", () => {
    expect(normalizeToken("  Bearer abc.def.ghi ")).toBe("abc.def.ghi");
  });
});

describe("decodeJwt", () => {
  it("decodes header and payload", () => {
    const token = makeToken(
      { alg: "HS256", typ: "JWT" },
      { sub: "123", name: "Ada" },
    );
    const d = decodeJwt(token);
    expect(d.header.alg).toBe("HS256");
    expect(d.payload.sub).toBe("123");
    expect(d.signature).toBe("sig");
  });

  it("handles a Bearer prefix", () => {
    const token = "Bearer " + makeToken({ alg: "none" }, { a: 1 });
    expect(() => decodeJwt(token)).not.toThrow();
  });

  it("errors with the part count when not 3 segments", () => {
    expect(() => decodeJwt("a.b")).toThrow(/found 2/);
  });

  it("names the segment when base64url is invalid", () => {
    expect(() => decodeJwt("@@@.e30.sig")).toThrow(/Header \(segment 1\)/);
  });

  it("names the segment when JSON is invalid", () => {
    const badPayload = Buffer.from("not json").toString("base64url");
    const token = `${Buffer.from('{"alg":"HS256"}').toString("base64url")}.${badPayload}.sig`;
    expect(() => decodeJwt(token)).toThrow(/Payload \(segment 2\)/);
  });

  it("rejects an empty token", () => {
    expect(() => decodeJwt("   ")).toThrow(/No token/);
  });
});

describe("analyzeTime", () => {
  const now = 1_700_000_000_000; // fixed ms

  it("reports valid with time remaining", () => {
    const a = analyzeTime({ exp: 1_700_000_000 + 3600, iat: 1_700_000_000 }, now);
    expect(a.status).toBe("valid");
    expect(a.expiresInSec).toBe(3600);
    expect(a.claims.map((c) => c.name)).toEqual(["iat", "exp"]);
  });

  it("reports expired", () => {
    const a = analyzeTime({ exp: 1_700_000_000 - 10 }, now);
    expect(a.status).toBe("expired");
    expect(a.expiresInSec).toBe(-10);
  });

  it("reports not-yet-valid when nbf is in the future", () => {
    const a = analyzeTime({ nbf: 1_700_000_000 + 60, exp: 1_700_000_000 + 600 }, now);
    expect(a.status).toBe("not-yet-valid");
    expect(a.activeInSec).toBe(60);
  });

  it("is unknown without exp", () => {
    expect(analyzeTime({ iat: 1_700_000_000 }, now).status).toBe("unknown");
  });

  it("ignores non-numeric time claims", () => {
    const a = analyzeTime({ exp: "soon" as unknown as number }, now);
    expect(a.status).toBe("unknown");
    expect(a.claims).toHaveLength(0);
  });
});

describe("humanizeDuration", () => {
  it("formats multiple units", () => {
    expect(humanizeDuration(3600 + 2 * 60 + 5)).toBe("1h 2m 5s");
  });
  it("formats days", () => {
    expect(humanizeDuration(86400 + 3600)).toBe("1d 1h");
  });
  it("handles zero", () => {
    expect(humanizeDuration(0)).toBe("0s");
  });
  it("uses magnitude for negatives", () => {
    expect(humanizeDuration(-90)).toBe("1m 30s");
  });
});
