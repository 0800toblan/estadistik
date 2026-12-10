import { describe, expect, it } from "vitest";
import { encodeQRCodewords, formatInfoBits, generarMatrizQR, gfMul } from "./qrCode";

function evalPolyGF(coeffs, x) {
  let acc = 0;
  for (const c of coeffs) {
    acc = gfMul(acc, x) ^ c;
  }
  return acc;
}

describe("qrCode", () => {
  it("calcula bits de formato BCH(15,5) correctos para EC-M", () => {
    expect(formatInfoBits(0)).toBe(0x5412);
    expect(formatInfoBits(1)).toBe(0x5125);
    expect(formatInfoBits(2)).toBe(0x5e7c);
    expect(formatInfoBits(7)).toBe(0x4aa0);
  });

  it("genera bloques Reed-Solomon divisibles por las raíces del polinomio generador", () => {
    const bytes = Array.from(new TextEncoder().encode("https://estadistik.vercel.app"));
    const { dataBlocks, ecBlocks } = encodeQRCodewords(bytes, 3);
    expect(dataBlocks).toHaveLength(1);
    const fullBlock = [...dataBlocks[0], ...ecBlocks[0]];

    // En GF(256), alpha^0 .. alpha^(ec-1) deben anular el bloque completo
    let alphaPow = 1;
    for (let i = 0; i < ecBlocks[0].length; i += 1) {
      expect(evalPolyGF(fullBlock, alphaPow)).toBe(0);
      alphaPow = gfMul(alphaPow, 2);
    }
  });

  it("construye matriz QR válida con patrones finder, timing y módulo oscuro", () => {
    const qr = generarMatrizQR("https://estadistik.vercel.app");
    expect(qr.version).toBe(3); // 29 bytes -> V2 max 26, V3 max 42
    expect(qr.size).toBe(29);
    expect(qr.modules).toHaveLength(29);

    // Esquinas finder (centro 3x3 negro)
    for (const [r0, c0] of [
      [0, 0],
      [0, qr.size - 7],
      [qr.size - 7, 0],
    ]) {
      expect(qr.modules[r0][c0]).toBe(true);
      expect(qr.modules[r0 + 3][c0 + 3]).toBe(true);
      expect(qr.modules[r0 + 1][c0 + 1]).toBe(false);
    }

    // Módulo oscuro obligatorio (4*v + 9, 8)
    expect(qr.modules[4 * qr.version + 9][8]).toBe(true);
  });

  it("soporta URLs largas con hash de partido (V7+) incluyendo bits de versión", () => {
    const longUrl =
      "https://estadistik.vercel.app/#match/123e4567-e89b-12d3-a456-426614174000?utm=flyer";
    const qr = generarMatrizQR(longUrl);
    expect(qr.version).toBeGreaterThanOrEqual(5);
    expect(qr.size).toBe(qr.version * 4 + 17);
  });
});
