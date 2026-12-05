import { afterEach, describe, expect, it, vi } from "vitest";
import { uid } from "./helpers";

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe("uid", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("usa crypto.randomUUID cuando existe", () => {
    vi.stubGlobal("crypto", {
      randomUUID: () => "11111111-2222-4333-8444-555555555555",
    });
    expect(uid()).toBe("11111111-2222-4333-8444-555555555555");
  });

  it("genera un UUID v4 válido sin randomUUID (http por IP)", () => {
    vi.stubGlobal("crypto", {
      getRandomValues: (bytes) => {
        bytes.fill(0xff);
        return bytes;
      },
    });

    const id = uid();

    expect(id).toMatch(UUID_V4);
    expect(id).toBe("ffffffff-ffff-4fff-bfff-ffffffffffff");
  });

  it("sigue generando un UUID válido sin crypto", () => {
    vi.stubGlobal("crypto", undefined);
    expect(uid()).toMatch(UUID_V4);
  });
});
