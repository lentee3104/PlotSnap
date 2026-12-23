import { describe, expect, it } from 'vitest';
import { buildCalibrationModel } from '../calibration';
import { DEFAULT_EXTRACTION_PARAMS, extractCurveFromImage } from '../curveExtractor';
import type { CalibrationConfig, ImageBuffer, RGB } from '../types';

/**
 * Minimal headless RGBA rasterizer for synthetic ground-truth benchmark verification in Node.
 */
function createBlankImage(width: number, height: number, bg: RGB = [255, 255, 255]): ImageBuffer {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    data[i * 4] = bg[0];
    data[i * 4 + 1] = bg[1];
    data[i * 4 + 2] = bg[2];
    data[i * 4 + 3] = 255;
  }
  return { width, height, data };
}

function blendPixel(img: ImageBuffer, x: number, y: number, color: RGB, alpha: number): void {
  if (x < 0 || y < 0 || x >= img.width || y >= img.height || alpha <= 0) return;
  const a = Math.min(1, alpha);
  const idx = (y * img.width + x) * 4;
  img.data[idx] = Math.round((img.data[idx] ?? 255) * (1 - a) + color[0] * a);
  img.data[idx + 1] = Math.round((img.data[idx + 1] ?? 255) * (1 - a) + color[1] * a);
  img.data[idx + 2] = Math.round((img.data[idx + 2] ?? 255) * (1 - a) + color[2] * a);
  img.data[idx + 3] = 255;
}

function drawLineAA(
  img: ImageBuffer,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  color: RGB,
  radius = 1.4
): void {
  const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2));
  const rInt = Math.ceil(radius + 1);
  for (let s = 0; s <= steps; s++) {
    const t = s / steps;
    const cx = x0 + (x1 - x0) * t;
    const cy = y0 + (y1 - y0) * t;
    const ix0 = Math.floor(cx) - rInt;
    const ix1 = Math.ceil(cx) + rInt;
    const iy0 = Math.floor(cy) - rInt;
    const iy1 = Math.ceil(cy) + rInt;
    for (let py = iy0; py <= iy1; py++) {
      for (let px = ix0; px <= ix1; px++) {
        const d = Math.hypot(px - cx, py - cy);
        if (d < radius + 0.8) {
          const cov = d <= radius - 0.2 ? 1 : Math.max(0, 1 - (d - (radius - 0.2)));
          blendPixel(img, px, py, color, cov);
        }
      }
    }
  }
}

function drawRect(img: ImageBuffer, x: number, y: number, w: number, h: number, color: RGB): void {
  for (let py = Math.max(0, Math.floor(y)); py < Math.min(img.height, Math.ceil(y + h)); py++) {
    for (let px = Math.max(0, Math.floor(x)); px < Math.min(img.width, Math.ceil(x + w)); px++) {
      blendPixel(img, px, py, color, 1);
    }
  }
}

describe('curveExtractor end-to-end synthetic ground-truth accuracy', () => {
  it('extracts a semi-log Buck converter efficiency curve with NRMSE < 1% despite dense log gridlines & multi-curve clutter', () => {
    const img = createBlankImage(1000, 680);
    const plotLeft = 120;
    const plotRight = 900;
    const plotTop = 70;
    const plotBottom = 570;

    const config: CalibrationConfig = {
      x1: { pixel: { x: plotLeft, y: plotBottom }, value: 0.01 },
      x2: { pixel: { x: plotRight, y: plotBottom }, value: 10 },
      y1: { pixel: { x: plotLeft, y: plotBottom }, value: 60 },
      y2: { pixel: { x: plotLeft, y: plotTop }, value: 100 },
      xScale: 'log10',
      yScale: 'linear',
      xLabel: 'Load Current (A)',
      yLabel: 'Efficiency (%)',
      title: 'Synthetic Semi-Log Buck',
    };
    const model = buildCalibrationModel(config);
    expect(model.valid).toBe(true);
    if (!model.valid) return;

    // Draw dense logarithmic minor + major vertical gridlines & horizontal gridlines
    const minorGray: RGB = [208, 214, 224];
    const majorGray: RGB = [165, 174, 188];
    for (const dec of [0.01, 0.1, 1]) {
      for (let m = 1; m <= 9; m++) {
        const px = model.dataToPixel({ x: dec * m, y: 60 })!;
        drawLineAA(img, px.x, plotTop, px.x, plotBottom, m === 1 ? majorGray : minorGray, 0.6);
      }
    }
    for (let y = 60; y <= 100; y += 5) {
      const py = model.dataToPixel({ x: 0.01, y })!.y;
      drawLineAA(img, plotLeft, py, plotRight, py, y % 10 === 0 ? majorGray : minorGray, 0.6);
    }

    // Analytical ground-truth Buck efficiency model: Pout / (Pout + Pq + k*I + I^2*Ron)
    const vOut = 3.3;
    const effTrue = (iLoad: number, pq: number, kSw: number, rOn: number) => {
      const pOut = vOut * iLoad;
      const pLoss = pq + kSw * iLoad + rOn * iLoad * iLoad;
      return (pOut / (pOut + pLoss)) * 100;
    };

    const blueCurve = (i: number) => effTrue(i, 0.012, 0.065, 0.032);
    const redCurve = (i: number) => effTrue(i, 0.022, 0.155, 0.038);
    const blueRgb: RGB = [29, 78, 216];
    const redRgb: RGB = [220, 38, 38];

    // Rasterize both curves at high resolution
    const steps = 400;
    let prevBlue: { x: number; y: number } | null = null;
    let prevRed: { x: number; y: number } | null = null;
    for (let s = 0; s <= steps; s++) {
      const xVal = Math.pow(10, -2 + (3 * s) / steps);
      const pB = model.dataToPixel({ x: xVal, y: blueCurve(xVal) })!;
      const pR = model.dataToPixel({ x: xVal, y: redCurve(xVal) })!;
      if (prevBlue) drawLineAA(img, prevBlue.x, prevBlue.y, pB.x, pB.y, blueRgb, 1.5);
      if (prevRed) drawLineAA(img, prevRed.x, prevRed.y, pR.x, pR.y, redRgb, 1.5);
      prevBlue = pB;
      prevRed = pR;
    }

    // Add a legend swatch of the exact same blue color inside lower-right corner
    drawRect(img, 760, 505, 45, 5, blueRgb);

    const seedPx = model.dataToPixel({ x: 0.5, y: blueCurve(0.5) })!;
    const result = extractCurveFromImage({
      image: img,
      targetRgb: blueRgb,
      roi: { x: plotLeft, y: plotTop, width: plotRight - plotLeft, height: plotBottom - plotTop },
      seedPixel: seedPx,
      calibration: model,
      params: {
        ...DEFAULT_EXTRACTION_PARAMS,
        deltaETolerance: 18,
        resampleMode: 'log10',
        resampleCount: 80,
      },
    });

    expect(result.points.length).toBe(80);

    // Verify log10 uniform spacing
    const logStep0 = Math.log10(result.points[1]!.x) - Math.log10(result.points[0]!.x);
    const logStepEnd =
      Math.log10(result.points[result.points.length - 1]!.x) -
      Math.log10(result.points[result.points.length - 2]!.x);
    expect(Math.abs(logStep0 - logStepEnd)).toBeLessThan(1e-6);

    // Compute Normalized RMSE against analytical ground truth
    let sqErr = 0;
    for (const pt of result.points) {
      const expectedY = blueCurve(pt.x);
      const err = pt.y - expectedY;
      sqErr += err * err;
    }
    const rmse = Math.sqrt(sqErr / result.points.length);
    const nrmse = rmse / (100 - 60); // normalize by Y axis span (40%)
    expect(nrmse).toBeLessThan(0.01); // strictly < 1%
  });

  it('extracts intersecting linear curves and tilted (3 deg) plots with NRMSE < 1%', () => {
    const img = createBlankImage(900, 620);
    const theta = (3 * Math.PI) / 180;
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);

    const originX = 120;
    const originY = 520;
    const toPx = (x: number, y: number) => {
      const lx = x * 6.5; // x in [0, 100] -> 650px
      const ly = -y * 360; // y in [0, 1.2] -> 432px
      return {
        x: originX + lx * cosT - ly * sinT,
        y: originY + lx * sinT + ly * cosT,
      };
    };

    const config: CalibrationConfig = {
      x1: { pixel: toPx(0, 0), value: 0 },
      x2: { pixel: toPx(100, 0), value: 100 },
      y1: { pixel: toPx(0, 0), value: 0 },
      y2: { pixel: toPx(0, 1.2), value: 1.2 },
      xScale: 'linear',
      yScale: 'linear',
      xLabel: 'Time (min)',
      yLabel: 'Normalized Signal',
      title: 'Tilted Intersecting Curves',
    };
    const model = buildCalibrationModel(config);
    expect(model.valid).toBe(true);
    if (!model.valid) return;

    const f1 = (x: number) => 0.15 + 0.9 * Math.exp(-Math.pow((x - 42) / 24, 2));
    const f2 = (x: number) => 0.25 + 0.008 * x + 0.14 * Math.sin(x / 12);
    const color1: RGB = [37, 99, 235]; // royal blue
    const color2: RGB = [234, 88, 12]; // orange (crosses blue twice!)

    let p1Prev: { x: number; y: number } | null = null;
    let p2Prev: { x: number; y: number } | null = null;
    for (let x = 0; x <= 100; x += 0.4) {
      const p1 = toPx(x, f1(x));
      const p2 = toPx(x, f2(x));
      if (p1Prev) drawLineAA(img, p1Prev.x, p1Prev.y, p1.x, p1.y, color1, 1.5);
      if (p2Prev) drawLineAA(img, p2Prev.x, p2Prev.y, p2.x, p2.y, color2, 1.5);
      p1Prev = p1;
      p2Prev = p2;
    }

    const bounds = model.getPlotBoundsPixels();
    const res = extractCurveFromImage({
      image: img,
      targetRgb: color1,
      roi: {
        x: bounds.minX - 5,
        y: bounds.minY - 5,
        width: bounds.maxX - bounds.minX + 10,
        height: bounds.maxY - bounds.minY + 10,
      },
      calibration: model,
      params: {
        ...DEFAULT_EXTRACTION_PARAMS,
        deltaETolerance: 18,
        resampleMode: 'linear',
        resampleCount: 60,
      },
    });

    expect(res.points.length).toBe(60);
    let sqErr = 0;
    for (const pt of res.points) {
      const err = pt.y - f1(pt.x);
      sqErr += err * err;
    }
    const nrmse = Math.sqrt(sqErr / res.points.length) / 1.2;
    expect(nrmse).toBeLessThan(0.01);
  });

  it('honors the exclusion mask to suppress unwanted same-color decoy artifacts', () => {
    const img = createBlankImage(400, 300);
    const color: RGB = [5, 150, 105];
    // True curve at y = 180
    drawLineAA(img, 40, 180, 360, 180, color, 1.6);
    // Decoy thick block of the exact same color at y = 70
    drawRect(img, 120, 68, 160, 5, color);

    const mask = new Uint8Array(img.width * img.height);
    for (let y = 55; y <= 90; y++) {
      for (let x = 100; x <= 300; x++) {
        mask[y * img.width + x] = 1;
      }
    }

    const res = extractCurveFromImage({
      image: img,
      targetRgb: color,
      exclusionMask: mask,
      params: {
        ...DEFAULT_EXTRACTION_PARAMS,
        resampleMode: 'none',
      },
    });

    expect(res.points.length).toBeGreaterThan(250);
    for (const p of res.points) {
      expect(Math.abs(p.py - 180)).toBeLessThan(1.5);
    }
  });
});
