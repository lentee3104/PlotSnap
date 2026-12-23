import type { ImageBuffer, LAB, RGB } from './types';

// Precomputed sRGB [0..255] -> linear RGB lookup table (IEC 61966-2-1)
const SRGB_TO_LINEAR = new Float64Array(256);
for (let i = 0; i < 256; i++) {
  const c = i / 255;
  SRGB_TO_LINEAR[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

// D65 2-degree standard observer reference white
const REF_X = 0.95047;
const REF_Y = 1.0;
const REF_Z = 1.08883;

const LAB_EPSILON = 216 / 24389; // 0.008856451679035631
const LAB_KAPPA = 24389 / 27; // 903.2962962962963
const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;
const POW_25_7 = Math.pow(25, 7);

function labF(t: number): number {
  return t > LAB_EPSILON ? Math.cbrt(t) : (LAB_KAPPA * t + 16) / 116;
}

function labFInv(t: number): number {
  const t3 = t * t * t;
  return t3 > LAB_EPSILON ? t3 : (116 * t - 16) / LAB_KAPPA;
}

function linearToSrgbByte(c: number): number {
  const clamped = Math.max(0, Math.min(1, c));
  const v =
    clamped <= 0.0031308
      ? 12.92 * clamped
      : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055;
  return Math.round(Math.max(0, Math.min(255, v * 255)));
}

/**
 * Convert sRGB [0..255] triplet to CIE L*a*b* (D65 illuminant, 2-degree observer).
 */
export function rgbToLab(r: number, g: number, b: number): LAB {
  const ri = Math.max(0, Math.min(255, Math.round(r)));
  const gi = Math.max(0, Math.min(255, Math.round(g)));
  const bi = Math.max(0, Math.min(255, Math.round(b)));

  const rl = SRGB_TO_LINEAR[ri] ?? 0;
  const gl = SRGB_TO_LINEAR[gi] ?? 0;
  const bl = SRGB_TO_LINEAR[bi] ?? 0;

  // sRGB -> XYZ (D65)
  const x = (0.4124564 * rl + 0.3575761 * gl + 0.1804375 * bl) / REF_X;
  const y = (0.2126729 * rl + 0.7151522 * gl + 0.0721750 * bl) / REF_Y;
  const z = (0.0193339 * rl + 0.1191920 * gl + 0.9503041 * bl) / REF_Z;

  const fx = labF(x);
  const fy = labF(y);
  const fz = labF(z);

  const L = 116 * fy - 16;
  const a = 500 * (fx - fy);
  const bVal = 200 * (fy - fz);

  return [L, a, bVal];
}

/**
 * Convert CIE L*a*b* back to sRGB [0..255].
 */
export function labToRgb(lab: LAB): RGB {
  const [L, a, b] = lab;
  const fy = (L + 16) / 116;
  const fx = a / 500 + fy;
  const fz = fy - b / 200;

  const X = labFInv(fx) * REF_X;
  const Y = L > LAB_KAPPA * LAB_EPSILON ? Math.pow((L + 16) / 116, 3) * REF_Y : (L / LAB_KAPPA) * REF_Y;
  const Z = labFInv(fz) * REF_Z;

  const rl = 3.2404542 * X - 1.5371385 * Y - 0.4985314 * Z;
  const gl = -0.9692660 * X + 1.8760108 * Y + 0.0415560 * Z;
  const bl = 0.0556434 * X - 0.2040259 * Y + 1.0572252 * Z;

  return [linearToSrgbByte(rl), linearToSrgbByte(gl), linearToSrgbByte(bl)];
}

/**
 * Compute chroma C* = sqrt(a*^2 + b*^2). Neutral grays have chroma ~ 0.
 */
export function labChroma(lab: LAB): number {
  return Math.hypot(lab[1], lab[2]);
}

/**
 * CIE76 Euclidean color difference in CIELAB space.
 */
export function deltaE76(lab1: LAB, lab2: LAB): number {
  const dL = lab1[0] - lab2[0];
  const da = lab1[1] - lab2[1];
  const db = lab1[2] - lab2[2];
  return Math.sqrt(dL * dL + da * da + db * db);
}

/**
 * Exact CIEDE2000 perceptual color difference (Sharma, Wu, Dalal 2005).
 */
export function deltaE2000(lab1: LAB, lab2: LAB, kL = 1, kC = 1, kH = 1): number {
  const [L1, a1, b1] = lab1;
  const [L2, a2, b2] = lab2;

  const C1 = Math.hypot(a1, b1);
  const C2 = Math.hypot(a2, b2);
  const Cbar = 0.5 * (C1 + C2);
  const Cbar7 = Math.pow(Cbar, 7);
  const G = 0.5 * (1 - Math.sqrt(Cbar7 / (Cbar7 + POW_25_7)));

  const a1p = (1 + G) * a1;
  const a2p = (1 + G) * a2;
  const C1p = Math.hypot(a1p, b1);
  const C2p = Math.hypot(a2p, b2);

  const h1p =
    C1p === 0 ? 0 : (Math.atan2(b1, a1p) * RAD_TO_DEG + 360) % 360;
  const h2p =
    C2p === 0 ? 0 : (Math.atan2(b2, a2p) * RAD_TO_DEG + 360) % 360;

  const dLp = L2 - L1;
  const dCp = C2p - C1p;

  let dhp = 0;
  if (C1p * C2p !== 0) {
    const diff = h2p - h1p;
    if (Math.abs(diff) <= 180) {
      dhp = diff;
    } else if (diff > 180) {
      dhp = diff - 360;
    } else {
      dhp = diff + 360;
    }
  }
  const dHp = 2 * Math.sqrt(C1p * C2p) * Math.sin(0.5 * dhp * DEG_TO_RAD);

  const Lbarp = 0.5 * (L1 + L2);
  const Cbarp = 0.5 * (C1p + C2p);

  let hbarp = h1p + h2p;
  if (C1p * C2p !== 0) {
    if (Math.abs(h1p - h2p) <= 180) {
      hbarp = 0.5 * (h1p + h2p);
    } else if (h1p + h2p < 360) {
      hbarp = 0.5 * (h1p + h2p + 360);
    } else {
      hbarp = 0.5 * (h1p + h2p - 360);
    }
  }

  const T =
    1 -
    0.17 * Math.cos((hbarp - 30) * DEG_TO_RAD) +
    0.24 * Math.cos(2 * hbarp * DEG_TO_RAD) +
    0.32 * Math.cos((3 * hbarp + 6) * DEG_TO_RAD) -
    0.2 * Math.cos((4 * hbarp - 63) * DEG_TO_RAD);

  const dTheta = 30 * Math.exp(-Math.pow((hbarp - 275) / 25, 2));
  const Cbarp7 = Math.pow(Cbarp, 7);
  const RC = 2 * Math.sqrt(Cbarp7 / (Cbarp7 + POW_25_7));

  const LbarpMinus50Sq = (Lbarp - 50) * (Lbarp - 50);
  const SL = 1 + (0.015 * LbarpMinus50Sq) / Math.sqrt(20 + LbarpMinus50Sq);
  const SC = 1 + 0.045 * Cbarp;
  const SH = 1 + 0.015 * Cbarp * T;
  const RT = -Math.sin(2 * dTheta * DEG_TO_RAD) * RC;

  const termL = dLp / (kL * SL);
  const termC = dCp / (kC * SC);
  const termH = dHp / (kH * SH);

  return Math.sqrt(termL * termL + termC * termC + termH * termH + RT * termC * termH);
}

export function rgbToHex(rgb: RGB): string {
  const [r, g, b] = rgb;
  const hex = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${hex(r)}${hex(g)}${hex(b)}`;
}

export function hexToRgb(hex: string): RGB {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = Number.parseInt(full, 16);
  if (Number.isNaN(num)) {
    return [56, 189, 248];
  }
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

/**
 * Sample the core curve RGB near a clicked pixel.
 * Prefers the highest-chroma non-background pixel in a small neighborhood so clicking
 * slightly off-center of a thin anti-aliased curve still picks its true pigment color.
 */
export function sampleCurveColorFromImage(
  image: ImageBuffer,
  px: number,
  py: number,
  radius = 3
): { rgb: RGB; lab: LAB; bestPixel: { x: number; y: number } } {
  const cx = Math.max(0, Math.min(image.width - 1, Math.round(px)));
  const cy = Math.max(0, Math.min(image.height - 1, Math.round(py)));

  const centerOffset = (cy * image.width + cx) * 4;
  const centerRgb: RGB = [
    image.data[centerOffset] ?? 0,
    image.data[centerOffset + 1] ?? 0,
    image.data[centerOffset + 2] ?? 0,
  ];
  const centerLab = rgbToLab(centerRgb[0], centerRgb[1], centerRgb[2]);

  let bestRgb: RGB = centerRgb;
  let bestLab: LAB = centerLab;
  let bestPixel = { x: cx, y: cy };
  let bestScore = -Infinity;

  for (let dy = -radius; dy <= radius; dy++) {
    const y = cy + dy;
    if (y < 0 || y >= image.height) continue;
    for (let dx = -radius; dx <= radius; dx++) {
      const x = cx + dx;
      if (x < 0 || x >= image.width) continue;
      const dist = Math.hypot(dx, dy);
      if (dist > radius + 0.25) continue;

      const idx = (y * image.width + x) * 4;
      const r = image.data[idx] ?? 0;
      const g = image.data[idx + 1] ?? 0;
      const b = image.data[idx + 2] ?? 0;
      const lab = rgbToLab(r, g, b);
      const chroma = labChroma(lab);

      // Ignore near-white background pixels unless everything is near-white
      const isNearWhite = lab[0] > 93 && chroma < 8;
      if (isNearWhite) continue;

      // Score favors rich chroma and darkness (away from white paper) while staying close to click
      const darkness = 100 - lab[0];
      const score = chroma * 1.8 + darkness * 0.45 - dist * 5.5;
      if (score > bestScore) {
        bestScore = score;
        bestRgb = [r, g, b];
        bestLab = lab;
        bestPixel = { x, y };
      }
    }
  }

  return { rgb: bestRgb, lab: bestLab, bestPixel };
}
