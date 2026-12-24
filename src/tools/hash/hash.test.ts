import { describe, it, expect } from "vitest";
import { hashText, hashBytes, hashAll } from "./hash";

// Known NIST/standard vectors for "abc".
const ABC = {
  "SHA-256":
    "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
  "SHA-384":
    "cb00753f45a35e8bb5a03d699ac65007272c32ab0eded1631a8b605a43ff5bed" +
    "8086072ba1e7cc2358baeca134c825a7",
  "SHA-512":
    "ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a" +
    "2192992a274fc1a836ba3c23a3feebbd454d4423643ce80e2a9ac94fa54ca49f",
} as const;

describe("hashText", () => {
  it("matches the SHA-256 vector for 'abc'", async () => {
    expect(await hashText("abc", "SHA-256")).toBe(ABC["SHA-256"]);
  });
  it("matches the SHA-384 vector for 'abc'", async () => {
    expect(await hashText("abc", "SHA-384")).toBe(ABC["SHA-384"]);
  });
  it("matches the SHA-512 vector for 'abc'", async () => {
    expect(await hashText("abc", "SHA-512")).toBe(ABC["SHA-512"]);
  });
  it("hashes empty string (SHA-256)", async () => {
    expect(await hashText("", "SHA-256")).toBe(
      "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    );
  });
  it("handles unicode via UTF-8 bytes", async () => {
    const digest = await hashText("café 🌍", "SHA-256");
    expect(digest).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe("hashBytes", () => {
  it("hashes raw bytes identically to the text path", async () => {
    const bytes = new TextEncoder().encode("abc");
    expect(await hashBytes(bytes, "SHA-256")).toBe(ABC["SHA-256"]);
  });
});

describe("hashAll", () => {
  it("returns all three digests", async () => {
    const all = await hashAll(new TextEncoder().encode("abc"));
    expect(all["SHA-256"]).toBe(ABC["SHA-256"]);
    expect(all["SHA-384"]).toBe(ABC["SHA-384"]);
    expect(all["SHA-512"]).toBe(ABC["SHA-512"]);
  });
});
