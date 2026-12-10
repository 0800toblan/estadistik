// Generador QR ISO/IEC 18004 puro (modo Byte UTF-8, corrección M, versiones 1-8)
// sin dependencias externas, pensado para renderizar códigos escaneables en Canvas 2D.

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);

(() => {
  let x = 1;
  for (let i = 0; i < 255; i += 1) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i += 1) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

export function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(ecCount) {
  let poly = [1];
  for (let i = 0; i < ecCount; i += 1) {
    const next = new Array(poly.length + 1).fill(0);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j += 1) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function rsRemainder(data, ecCount) {
  const gen = rsGeneratorPoly(ecCount);
  const res = new Array(ecCount).fill(0);
  for (let i = 0; i < data.length; i += 1) {
    const factor = data[i] ^ res[0];
    res.shift();
    res.push(0);
    if (factor !== 0) {
      for (let j = 0; j < ecCount; j += 1) {
        res[j] ^= gfMul(gen[j + 1], factor);
      }
    }
  }
  return res;
}

// Especificación ISO/IEC 18004 para nivel de corrección M (V1 a V8)
const VERSION_SPECS_M = [
  null,
  {
    version: 1,
    size: 21,
    totalData: 16,
    ecPerBlock: 10,
    groups: [[1, 16]],
    align: [],
    remBits: 0,
  },
  {
    version: 2,
    size: 25,
    totalData: 28,
    ecPerBlock: 16,
    groups: [[1, 28]],
    align: [6, 18],
    remBits: 7,
  },
  {
    version: 3,
    size: 29,
    totalData: 44,
    ecPerBlock: 26,
    groups: [[1, 44]],
    align: [6, 22],
    remBits: 7,
  },
  {
    version: 4,
    size: 33,
    totalData: 64,
    ecPerBlock: 18,
    groups: [[2, 32]],
    align: [6, 26],
    remBits: 7,
  },
  {
    version: 5,
    size: 37,
    totalData: 86,
    ecPerBlock: 24,
    groups: [[2, 43]],
    align: [6, 30],
    remBits: 7,
  },
  {
    version: 6,
    size: 41,
    totalData: 108,
    ecPerBlock: 16,
    groups: [[4, 27]],
    align: [6, 34],
    remBits: 7,
  },
  {
    version: 7,
    size: 45,
    totalData: 124,
    ecPerBlock: 18,
    groups: [[4, 31]],
    align: [6, 22, 38],
    remBits: 0,
    versionBits: 0x07c94,
  },
  {
    version: 8,
    size: 49,
    totalData: 154,
    ecPerBlock: 22,
    groups: [
      [2, 38],
      [2, 39],
    ],
    align: [6, 24, 42],
    remBits: 0,
    versionBits: 0x085bc,
  },
];

function utf8Bytes(str) {
  return Array.from(new TextEncoder().encode(String(str || "")));
}

function chooseVersion(byteCount) {
  for (let v = 1; v < VERSION_SPECS_M.length; v += 1) {
    // 4 bits modo Byte + 8 bits longitud + 4 bits terminador = 2 bytes overhead
    if (byteCount <= VERSION_SPECS_M[v].totalData - 2) return v;
  }
  throw new Error("El texto excede la capacidad máxima del QR (152 bytes en versión 8-M).");
}

export function encodeQRCodewords(bytes, version) {
  const spec = VERSION_SPECS_M[version];
  if (!spec) throw new Error(`Versión QR no soportada: ${version}`);

  const bits = [];
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i -= 1) {
      bits.push((val >> i) & 1);
    }
  };

  // Modo Byte (0100) + longitud (8 bits)
  pushBits(0b0100, 4);
  pushBits(bytes.length, 8);
  for (const b of bytes) pushBits(b, 8);

  const maxBits = spec.totalData * 8;
  const terminatorLen = Math.min(4, maxBits - bits.length);
  pushBits(0, terminatorLen);
  while (bits.length % 8 !== 0) bits.push(0);

  const dataCodewords = [];
  for (let i = 0; i < bits.length; i += 8) {
    let byte = 0;
    for (let j = 0; j < 8; j += 1) byte = (byte << 1) | bits[i + j];
    dataCodewords.push(byte);
  }

  const PAD = [0xec, 0x11];
  let padIdx = 0;
  while (dataCodewords.length < spec.totalData) {
    dataCodewords.push(PAD[padIdx % 2]);
    padIdx += 1;
  }

  // Dividir en bloques y calcular ECC por bloque
  const dataBlocks = [];
  const ecBlocks = [];
  let offset = 0;
  for (const [count, len] of spec.groups) {
    for (let i = 0; i < count; i += 1) {
      const block = dataCodewords.slice(offset, offset + len);
      offset += len;
      dataBlocks.push(block);
      ecBlocks.push(rsRemainder(block, spec.ecPerBlock));
    }
  }

  // Entrelazar datos y EC
  const codewords = [];
  const maxDataLen = Math.max(...dataBlocks.map((b) => b.length));
  for (let col = 0; col < maxDataLen; col += 1) {
    for (const block of dataBlocks) {
      if (col < block.length) codewords.push(block[col]);
    }
  }
  for (let col = 0; col < spec.ecPerBlock; col += 1) {
    for (const ec of ecBlocks) {
      codewords.push(ec[col]);
    }
  }

  return { dataBlocks, ecBlocks, codewords };
}

export function formatInfoBits(mask) {
  // EC-M => 00 (0), seguido de 3 bits de máscara
  const data = (0b00 << 3) | (mask & 0b111);
  let rem = data << 10;
  const gen = 0x537;
  for (let i = 14; i >= 10; i -= 1) {
    if ((rem >> i) & 1) {
      rem ^= gen << (i - 10);
    }
  }
  return ((data << 10) | rem) ^ 0x5412;
}

const MASK_FNS = [
  (r, c) => (r + c) % 2 === 0,
  (r) => r % 2 === 0,
  (_r, c) => c % 3 === 0,
  (r, c) => (r + c) % 3 === 0,
  (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
  (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
  (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
  (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
];

function createEmptyGrid(size) {
  return Array.from({ length: size }, () => new Array(size).fill(false));
}

function setFinderAndSeparator(modules, reserved, row, col, size) {
  for (let dr = -1; dr <= 7; dr += 1) {
    for (let dc = -1; dc <= 7; dc += 1) {
      const r = row + dr;
      const c = col + dc;
      if (r < 0 || r >= size || c < 0 || c >= size) continue;
      reserved[r][c] = true;
      const isBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
      const isCenter = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
      const insideFinder = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
      modules[r][c] = insideFinder && (isBorder || isCenter);
    }
  }
}

function setAlignment(modules, reserved, centerR, centerC) {
  for (let dr = -2; dr <= 2; dr += 1) {
    for (let dc = -2; dc <= 2; dc += 1) {
      const r = centerR + dr;
      const c = centerC + dc;
      reserved[r][c] = true;
      modules[r][c] = Math.abs(dr) === 2 || Math.abs(dc) === 2 || (dr === 0 && dc === 0);
    }
  }
}

function placeFunctionPatterns(spec) {
  const { size, version, align, versionBits } = spec;
  const modules = createEmptyGrid(size);
  const reserved = createEmptyGrid(size);

  setFinderAndSeparator(modules, reserved, 0, 0, size);
  setFinderAndSeparator(modules, reserved, 0, size - 7, size);
  setFinderAndSeparator(modules, reserved, size - 7, 0, size);

  // Patrones de sincronización (timing)
  for (let i = 8; i < size - 8; i += 1) {
    const bit = i % 2 === 0;
    if (!reserved[6][i]) {
      reserved[6][i] = true;
      modules[6][i] = bit;
    }
    if (!reserved[i][6]) {
      reserved[i][6] = true;
      modules[i][6] = bit;
    }
  }

  // Patrones de alineación
  for (const r of align) {
    for (const c of align) {
      const inTopLeft = r < 9 && c < 9;
      const inTopRight = r < 9 && c >= size - 8;
      const inBottomLeft = r >= size - 8 && c < 9;
      if (inTopLeft || inTopRight || inBottomLeft) continue;
      setAlignment(modules, reserved, r, c);
    }
  }

  // Módulo oscuro obligatorio
  modules[4 * version + 9][8] = true;
  reserved[4 * version + 9][8] = true;

  // Reservar zonas de formato
  for (let i = 0; i <= 8; i += 1) {
    if (i !== 6) {
      reserved[8][i] = true;
      reserved[i][8] = true;
    }
  }
  for (let i = size - 8; i < size; i += 1) {
    reserved[8][i] = true;
  }
  for (let i = size - 7; i < size; i += 1) {
    reserved[i][8] = true;
  }

  // Información de versión (V7+)
  if (version >= 7 && versionBits != null) {
    for (let i = 0; i < 18; i += 1) {
      const bit = Boolean((versionBits >> i) & 1);
      const a = Math.floor(i / 3);
      const b = size - 11 + (i % 3);
      modules[b][a] = bit;
      reserved[b][a] = true;
      modules[a][b] = bit;
      reserved[a][b] = true;
    }
  }

  return { modules, reserved };
}

function writeFormatInfo(modules, size, mask) {
  const fmt = formatInfoBits(mask);
  const bit = (i) => Boolean((fmt >> i) & 1);

  // Copia principal (arriba-izquierda)
  const coordsPrimary = [
    [8, 0],
    [8, 1],
    [8, 2],
    [8, 3],
    [8, 4],
    [8, 5],
    [8, 7],
    [8, 8],
    [7, 8],
    [5, 8],
    [4, 8],
    [3, 8],
    [2, 8],
    [1, 8],
    [0, 8],
  ];
  for (let i = 0; i < 15; i += 1) {
    const [r, c] = coordsPrimary[i];
    modules[r][c] = bit(14 - i);
  }

  // Segunda copia (abajo-izquierda y arriba-derecha)
  for (let i = 0; i < 7; i += 1) {
    modules[size - 1 - i][8] = bit(14 - i);
  }
  for (let i = 0; i < 8; i += 1) {
    modules[8][size - 8 + i] = bit(7 - i);
  }
}

function placeDataBits(modules, reserved, size, codewords, remBits) {
  const dataBits = [];
  for (const cw of codewords) {
    for (let i = 7; i >= 0; i -= 1) {
      dataBits.push(Boolean((cw >> i) & 1));
    }
  }
  for (let i = 0; i < remBits; i += 1) dataBits.push(false);

  let bitIdx = 0;
  let goingUp = true;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let step = 0; step < size; step += 1) {
      const r = goingUp ? size - 1 - step : step;
      for (const c of [right, right - 1]) {
        if (reserved[r][c]) continue;
        modules[r][c] = bitIdx < dataBits.length ? dataBits[bitIdx] : false;
        bitIdx += 1;
      }
    }
    goingUp = !goingUp;
  }
}

function penaltyScore(modules, size) {
  let score = 0;

  // N1: 5+ módulos consecutivos del mismo color en fila o columna
  const evalLine = (getter) => {
    let runColor = getter(0);
    let runLen = 1;
    for (let i = 1; i < size; i += 1) {
      const cur = getter(i);
      if (cur === runColor) {
        runLen += 1;
      } else {
        if (runLen >= 5) score += 3 + (runLen - 5);
        runColor = cur;
        runLen = 1;
      }
    }
    if (runLen >= 5) score += 3 + (runLen - 5);
  };
  for (let i = 0; i < size; i += 1) {
    evalLine((c) => modules[i][c]);
    evalLine((r) => modules[r][i]);
  }

  // N2: bloques 2x2 del mismo color
  for (let r = 0; r < size - 1; r += 1) {
    for (let c = 0; c < size - 1; c += 1) {
      const v = modules[r][c];
      if (modules[r][c + 1] === v && modules[r + 1][c] === v && modules[r + 1][c + 1] === v) {
        score += 3;
      }
    }
  }

  // N3: patrón 1:1:3:1:1 con 4 blancos antes o después
  const matchesFinderLike = (line, start) => {
    const patA = [true, false, true, true, true, false, true, false, false, false, false];
    const patB = [false, false, false, false, true, false, true, true, true, false, true];
    let okA = true;
    let okB = true;
    for (let k = 0; k < 11; k += 1) {
      if (line[start + k] !== patA[k]) okA = false;
      if (line[start + k] !== patB[k]) okB = false;
    }
    return okA || okB;
  };
  for (let i = 0; i < size; i += 1) {
    const row = modules[i];
    const col = modules.map((r) => r[i]);
    for (let s = 0; s <= size - 11; s += 1) {
      if (matchesFinderLike(row, s)) score += 40;
      if (matchesFinderLike(col, s)) score += 40;
    }
  }

  // N4: proporción de módulos oscuros
  let dark = 0;
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      if (modules[r][c]) dark += 1;
    }
  }
  const pct = (dark * 100) / (size * size);
  const prev5 = Math.floor(pct / 5) * 5;
  const next5 = Math.ceil(pct / 5) * 5;
  score += Math.min(Math.abs(prev5 - 50) / 5, Math.abs(next5 - 50) / 5) * 10;

  return score;
}

export function generarMatrizQR(texto) {
  const bytes = utf8Bytes(texto);
  const version = chooseVersion(bytes.length);
  const spec = VERSION_SPECS_M[version];
  const { codewords } = encodeQRCodewords(bytes, version);
  const { modules: baseModules, reserved } = placeFunctionPatterns(spec);

  placeDataBits(baseModules, reserved, spec.size, codewords, spec.remBits);

  let bestMask = 0;
  let bestScore = Infinity;
  let bestModules = null;

  for (let mask = 0; mask < 8; mask += 1) {
    const candidate = baseModules.map((row) => row.slice());
    const maskFn = MASK_FNS[mask];
    for (let r = 0; r < spec.size; r += 1) {
      for (let c = 0; c < spec.size; c += 1) {
        if (!reserved[r][c] && maskFn(r, c)) {
          candidate[r][c] = !candidate[r][c];
        }
      }
    }
    writeFormatInfo(candidate, spec.size, mask);
    const sc = penaltyScore(candidate, spec.size);
    if (sc < bestScore) {
      bestScore = sc;
      bestMask = mask;
      bestModules = candidate;
    }
  }

  return {
    version,
    size: spec.size,
    mask: bestMask,
    modules: bestModules,
  };
}
