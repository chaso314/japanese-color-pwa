export interface ParsedMunsellNotation {
  readonly normalized: string;
  readonly isNeutral: boolean;
  /** Munsell 100-step hue circle in (0, 100] where 2.5R=2.5 ... 10RP=100. 0 when neutral. */
  readonly hue100: number;
  readonly value: number;
  readonly chroma: number;
}

export interface ChromaticityXY {
  readonly x: number;
  readonly y: number;
}

export interface MunsellRenotationEntry {
  readonly hueLabel: string;
  readonly hue100: number;
  readonly value: number;
  readonly chroma: number;
  readonly x: number;
  readonly y: number;
}

export type MunsellRenotationTable = ReadonlyMap<
  number,
  ReadonlyMap<number, ReadonlyMap<number, ChromaticityXY>>
>;

const HUE_FAMILY_BASE: Readonly<Record<string, number>> = {
  R: 0,
  YR: 10,
  Y: 20,
  GY: 30,
  G: 40,
  BG: 50,
  B: 60,
  PB: 70,
  P: 80,
  RP: 90,
};

const HUE_FAMILIES_BY_ORDER = ["R", "YR", "Y", "GY", "G", "BG", "B", "PB", "P", "RP"] as const;

const VALUE_GRID = [0.2, 0.4, 0.6, 0.8, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;

// CIE 1931 2° Illuminant C & D65 whitepoints (ASTM E308)
const ILLUMINANT_C_XYZ = [0.98074, 1.0, 1.18232] as const;
const ILLUMINANT_D65_XYZ = [0.95047, 1.0, 1.08883] as const;
const ILLUMINANT_C_SUM = ILLUMINANT_C_XYZ[0] + ILLUMINANT_C_XYZ[1] + ILLUMINANT_C_XYZ[2];
export const ILLUMINANT_C_XY: ChromaticityXY = {
  x: ILLUMINANT_C_XYZ[0] / ILLUMINANT_C_SUM,
  y: ILLUMINANT_C_XYZ[1] / ILLUMINANT_C_SUM,
};

// Bradford chromatic adaptation matrices
const BRADFORD_M: readonly (readonly [number, number, number])[] = [
  [0.8951, 0.2664, -0.1614],
  [-0.7502, 1.7135, 0.0367],
  [0.0389, -0.0685, 1.0296],
];

const BRADFORD_M_INV: readonly (readonly [number, number, number])[] = [
  [0.9869929, -0.1470543, 0.1599627],
  [0.4323053, 0.5183603, 0.0492912],
  [-0.0085287, 0.0400428, 0.9684867],
];

// CIE XYZ (D65) -> linear sRGB (IEC 61966-2-1)
const XYZ_TO_LINEAR_SRGB: readonly (readonly [number, number, number])[] = [
  [3.2404542, -1.5371385, -0.4985314],
  [-0.969266, 1.8760108, 0.041556],
  [0.0556434, -0.2040259, 1.0572252],
];

function multiply3x3(
  m: readonly (readonly [number, number, number])[],
  v: readonly [number, number, number],
): [number, number, number] {
  const r0 = m[0]!;
  const r1 = m[1]!;
  const r2 = m[2]!;
  return [
    r0[0] * v[0] + r0[1] * v[1] + r0[2] * v[2],
    r1[0] * v[0] + r1[1] * v[1] + r1[2] * v[2],
    r2[0] * v[0] + r2[1] * v[1] + r2[2] * v[2],
  ];
}

function parseHueLabelTo100(hueLabel: string): number {
  const match = hueLabel.trim().match(/^([0-9]+(?:\.[0-9]+)?)(RP|YR|GY|BG|PB|[RYGBP])$/);
  if (!match) {
    throw new Error(`Invalid Munsell hue label: ${hueLabel}`);
  }
  const num = Number(match[1]);
  const family = match[2]!;
  const base = HUE_FAMILY_BASE[family];
  if (base === undefined || !Number.isFinite(num) || num <= 0 || num > 10) {
    throw new Error(`Out-of-range Munsell hue: ${hueLabel}`);
  }
  const total = base + num;
  return total > 100 ? total - 100 : total;
}

/**
 * Munsell 文字列記号（例: "10RP 9/2.5", "N 9.5", "N1.5"）をパースして正規化する。
 */
export function parseMunsellNotation(raw: string): ParsedMunsellNotation {
  const trimmed = raw.trim().replace(/\s+/g, " ");
  const neutralMatch = trimmed.match(/^N\s*([0-9]+(?:\.[0-9]+)?)(?:\/0(?:\.0+)?)?$/i);
  if (neutralMatch) {
    const value = Number(neutralMatch[1]);
    if (!Number.isFinite(value) || value < 0 || value > 10) {
      throw new Error(`Invalid neutral Munsell value: ${raw}`);
    }
    return {
      normalized: `N ${value}`,
      isNeutral: true,
      hue100: 0,
      value,
      chroma: 0,
    };
  }

  const chromaticMatch = trimmed.match(
    /^([0-9]+(?:\.[0-9]+)?)(RP|YR|GY|BG|PB|[RYGBP])\s+([0-9]+(?:\.[0-9]+)?)\/([0-9]+(?:\.[0-9]+)?)$/i,
  );
  if (!chromaticMatch) {
    throw new Error(`Unrecognized Munsell notation: ${raw}`);
  }

  const hueNum = Number(chromaticMatch[1]);
  const family = chromaticMatch[2]!.toUpperCase();
  const value = Number(chromaticMatch[3]);
  const chroma = Number(chromaticMatch[4]);
  const base = HUE_FAMILY_BASE[family];

  if (
    base === undefined ||
    !Number.isFinite(hueNum) ||
    hueNum <= 0 ||
    hueNum > 10 ||
    !Number.isFinite(value) ||
    value < 0 ||
    value > 10 ||
    !Number.isFinite(chroma) ||
    chroma < 0
  ) {
    throw new Error(`Invalid Munsell numeric components: ${raw}`);
  }

  const hue100 = base + hueNum;
  if (chroma === 0) {
    return {
      normalized: `N ${value}`,
      isNeutral: true,
      hue100: 0,
      value,
      chroma: 0,
    };
  }

  return {
    normalized: `${hueNum}${family} ${value}/${chroma}`,
    isNeutral: false,
    hue100,
    value,
    chroma,
  };
}

/**
 * ASTM D1535-08e1 5次明度多項式によりマンセル明度 V (0..10) を相対輝度 Y (0..1) へ変換する。
 */
export function astmMunsellValueToY(v: number): number {
  if (v <= 0) {
    return 0;
  }
  if (v >= 10) {
    return 1;
  }
  const yPercent =
    1.1914 * v - 0.22533 * v ** 2 + 0.23352 * v ** 3 - 0.020484 * v ** 4 + 0.00081939 * v ** 5;
  return Math.max(0, Math.min(1, yPercent / 100));
}

/**
 * colour-science の Munsell Renotation `all.py` ソーステキストをパースして索引テーブルを構築する。
 */
export function parseMunsellRenotationPython(pythonSource: string): MunsellRenotationTable {
  const rowRegex =
    /\(\("([^"]+)",\s*([0-9]+(?:\.[0-9]+)?),\s*([0-9]+(?:\.[0-9]+)?)\),\s*\[([-0-9.eE+]+),\s*([-0-9.eE+]+),\s*([-0-9.eE+]+)\]\)/g;

  const root = new Map<number, Map<number, Map<number, ChromaticityXY>>>();

  for (const match of pythonSource.matchAll(rowRegex)) {
    const hue100 = parseHueLabelTo100(match[1]!);
    const value = Number(match[2]);
    const chroma = Number(match[3]);
    const x = Number(match[4]);
    const y = Number(match[5]);

    let byValue = root.get(hue100);
    if (!byValue) {
      byValue = new Map<number, Map<number, ChromaticityXY>>();
      root.set(hue100, byValue);
    }
    let byChroma = byValue.get(value);
    if (!byChroma) {
      byChroma = new Map<number, ChromaticityXY>();
      byValue.set(value, byChroma);
    }
    byChroma.set(chroma, { x, y });
  }

  return root;
}

function getXyAtGridHueValue(
  table: MunsellRenotationTable,
  hue100: number,
  gridValue: number,
  chroma: number,
): ChromaticityXY {
  if (chroma <= 0) {
    return ILLUMINANT_C_XY;
  }
  const byValue = table.get(hue100);
  const byChroma = byValue?.get(gridValue);
  if (!byChroma) {
    throw new Error(`Missing renotation table entry for hue=${hue100}, V=${gridValue}`);
  }

  const availableChromas = [...byChroma.keys()].sort((a, b) => a - b);
  const maxChroma = availableChromas[availableChromas.length - 1];
  if (maxChroma === undefined) {
    return ILLUMINANT_C_XY;
  }

  const cLow = Math.floor(chroma / 2) * 2;
  const cHigh = cLow + 2;

  const lowPoint = cLow === 0 ? ILLUMINANT_C_XY : byChroma.get(cLow);
  if (lowPoint && chroma === cLow) {
    return lowPoint;
  }
  const highPoint = byChroma.get(cHigh);

  if (lowPoint && highPoint) {
    const t = (chroma - cLow) / 2;
    return {
      x: lowPoint.x + (highPoint.x - lowPoint.x) * t,
      y: lowPoint.y + (highPoint.y - lowPoint.y) * t,
    };
  }

  // Fallback radial extrapolation from highest adjacent grid chromas if notation exceeds all.dat bound
  if (chroma > maxChroma) {
    const prevChroma =
      availableChromas.length >= 2 ? availableChromas[availableChromas.length - 2]! : 0;
    const p1 = prevChroma === 0 ? ILLUMINANT_C_XY : byChroma.get(prevChroma)!;
    const p2 = byChroma.get(maxChroma)!;
    const step = maxChroma - prevChroma;
    const t = (chroma - prevChroma) / step;
    return {
      x: p1.x + (p2.x - p1.x) * t,
      y: p1.y + (p2.y - p1.y) * t,
    };
  }

  throw new Error(
    `Missing chroma bracket (${cLow}, ${cHigh}) at hue=${hue100}, V=${gridValue} (max=${maxChroma})`,
  );
}

function getXyAtGridValue(
  table: MunsellRenotationTable,
  hue100: number,
  gridValue: number,
  chroma: number,
): ChromaticityXY {
  if (chroma <= 0) {
    return ILLUMINANT_C_XY;
  }

  // Wrap hue100 onto 2.5 .. 100 steps
  const hNorm = ((hue100 % 100) + 100) % 100;
  const stepIndex = Math.floor(hNorm / 2.5);
  const hLowRaw = stepIndex * 2.5;
  const hLow = hLowRaw === 0 ? 100 : hLowRaw;
  const hHighRaw = (stepIndex + 1) * 2.5;
  const hHigh = hHighRaw > 100 ? hHighRaw - 100 : hHighRaw;
  const tHue = (hNorm - hLowRaw) / 2.5;

  const pLow = getXyAtGridHueValue(table, hLow, gridValue, chroma);
  if (tHue === 0) {
    return pLow;
  }
  const pHigh = getXyAtGridHueValue(table, hHigh, gridValue, chroma);

  // Interpolate in polar coordinates around Illuminant C whitepoint to follow constant-chroma arcs smoothly
  const dx1 = pLow.x - ILLUMINANT_C_XY.x;
  const dy1 = pLow.y - ILLUMINANT_C_XY.y;
  const dx2 = pHigh.x - ILLUMINANT_C_XY.x;
  const dy2 = pHigh.y - ILLUMINANT_C_XY.y;

  const r1 = Math.hypot(dx1, dy1);
  const r2 = Math.hypot(dx2, dy2);
  const a1 = Math.atan2(dy1, dx1);
  const a2 = Math.atan2(dy2, dx2);

  let deltaA = a2 - a1;
  while (deltaA > Math.PI) deltaA -= Math.PI * 2;
  while (deltaA < -Math.PI) deltaA += Math.PI * 2;

  const r = r1 + (r2 - r1) * tHue;
  const a = a1 + deltaA * tHue;

  return {
    x: ILLUMINANT_C_XY.x + r * Math.cos(a),
    y: ILLUMINANT_C_XY.y + r * Math.sin(a),
  };
}

/**
 * OSA 1943 Munsell Renotation Table 上で 3次元補間を行い CIE xy 色度を求める（C光源）。
 */
export function interpolateMunsellXy(
  table: MunsellRenotationTable,
  parsed: ParsedMunsellNotation,
): ChromaticityXY {
  if (parsed.isNeutral || parsed.chroma === 0) {
    return ILLUMINANT_C_XY;
  }

  const clampedValue = Math.max(
    VALUE_GRID[0],
    Math.min(VALUE_GRID[VALUE_GRID.length - 1]!, parsed.value),
  );
  const exactGridValue = VALUE_GRID.find((v) => v === clampedValue);
  if (exactGridValue !== undefined) {
    return getXyAtGridValue(table, parsed.hue100, exactGridValue, parsed.chroma);
  }

  let vLowIdx = 0;
  for (let i = 0; i < VALUE_GRID.length - 1; i += 1) {
    if (VALUE_GRID[i]! <= clampedValue && clampedValue <= VALUE_GRID[i + 1]!) {
      vLowIdx = i;
      break;
    }
  }
  const vLow = VALUE_GRID[vLowIdx]!;
  const vHigh = VALUE_GRID[vLowIdx + 1] ?? vLow;
  const tVal = vHigh === vLow ? 0 : (clampedValue - vLow) / (vHigh - vLow);

  const xyLow = getXyAtGridValue(table, parsed.hue100, vLow, parsed.chroma);
  if (tVal === 0) {
    return xyLow;
  }
  const xyHigh = getXyAtGridValue(table, parsed.hue100, vHigh, parsed.chroma);

  return {
    x: xyLow.x + (xyHigh.x - xyLow.x) * tVal,
    y: xyLow.y + (xyHigh.y - xyLow.y) * tVal,
  };
}

/**
 * CIE Illuminant C の XYZ を Bradford 色順応で CIE D65 の XYZ へ変換する。
 */
export function adaptIlluminantCToD65Bradford(
  xyzC: readonly [number, number, number],
): [number, number, number] {
  const srcCone = multiply3x3(BRADFORD_M, xyzC);
  const cWhiteCone = multiply3x3(BRADFORD_M, ILLUMINANT_C_XYZ);
  const d65WhiteCone = multiply3x3(BRADFORD_M, ILLUMINANT_D65_XYZ);

  const adaptedCone: [number, number, number] = [
    srcCone[0] * (d65WhiteCone[0] / cWhiteCone[0]),
    srcCone[1] * (d65WhiteCone[1] / cWhiteCone[1]),
    srcCone[2] * (d65WhiteCone[2] / cWhiteCone[2]),
  ];

  return multiply3x3(BRADFORD_M_INV, adaptedCone);
}

function linearSrgbChannelToSrgbByte(linear: number): number {
  const clamped = Math.max(0, Math.min(1, linear));
  const encoded =
    clamped <= 0.0031308 ? 12.92 * clamped : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055;
  return Math.max(0, Math.min(255, Math.round(encoded * 255)));
}

/**
 * CIE D65 XYZ を sRGB HEX (`#RRGGBB`) へ変換する。
 */
export function xyzD65ToSrgbHex(xyzD65: readonly [number, number, number]): {
  readonly hex: string;
  readonly outOfGamut: boolean;
} {
  const [lr, lg, lb] = multiply3x3(XYZ_TO_LINEAR_SRGB, xyzD65);
  const outOfGamut = lr < 0 || lr > 1 || lg < 0 || lg > 1 || lb < 0 || lb > 1;
  const r = linearSrgbChannelToSrgbByte(lr);
  const g = linearSrgbChannelToSrgbByte(lg);
  const b = linearSrgbChannelToSrgbByte(lb);
  const hex = `#${[r, g, b]
    .map((c) => c.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase()}`;
  return { hex, outOfGamut };
}

/**
 * マンセル記号（例: "10RP 9/2.5"）を OSA 1943 Renotation + ASTM D1535 + Bradford C→D65 で sRGB HEX へ変換する。
 */
export function convertMunsellToSrgb(
  table: MunsellRenotationTable,
  munsellRaw: string,
): {
  readonly normalized: string;
  readonly hex: string;
  readonly outOfGamut: boolean;
  readonly x: number;
  readonly y: number;
  readonly luminanceY: number;
} {
  const parsed = parseMunsellNotation(munsellRaw);
  const Y = astmMunsellValueToY(parsed.value);
  const { x, y } = interpolateMunsellXy(table, parsed);

  const xyzC: [number, number, number] =
    Y <= 0 ? [0, 0, 0] : [(x / y) * Y, Y, ((1 - x - y) / y) * Y];

  const xyzD65 = adaptIlluminantCToD65Bradford(xyzC);
  const { hex, outOfGamut } = xyzD65ToSrgbHex(xyzD65);

  return {
    normalized: parsed.normalized,
    hex,
    outOfGamut,
    x,
    y,
    luminanceY: Y,
  };
}

export { HUE_FAMILIES_BY_ORDER };
