import { deltaE2000, deltaE76, labChroma, rgbToLab } from './colorSpace';
import type {
  CalibrationModel,
  ExtractedPoint,
  ExtractionParams,
  ImageBuffer,
  PixelPoint,
  RGB,
  ROI,
} from './types';

interface ColumnCluster {
  x: number;
  yCenter: number;
  totalWeight: number;
  yMin: number;
  yMax: number;
  height: number;
}

export interface ExtractCurveOptions {
  image: ImageBuffer;
  targetRgb: RGB;
  roi?: ROI | null;
  exclusionMask?: Uint8Array | null;
  seedPixel?: PixelPoint | null;
  calibration?: CalibrationModel | null;
  params: ExtractionParams;
}

export interface ExtractCurveResult {
  points: ExtractedPoint[];
  rawPixelCount: number;
  matchedPixelCount: number;
  ridgePointCount: number;
}

export const DEFAULT_EXTRACTION_PARAMS: ExtractionParams = {
  deltaETolerance: 18,
  suppressGridlines: true,
  jumpFilterStrength: 1.0,
  smoothingWindow: 3,
  resampleMode: 'linear',
  resampleCount: 60,
  columnStep: 1,
};

function clampRoi(roi: ROI | null | undefined, width: number, height: number): ROI {
  if (!roi) {
    return { x: 0, y: 0, width, height };
  }
  const x0 = Math.max(0, Math.min(width - 1, Math.floor(roi.x)));
  const y0 = Math.max(0, Math.min(height - 1, Math.floor(roi.y)));
  const x1 = Math.max(x0 + 1, Math.min(width, Math.ceil(roi.x + roi.width)));
  const y1 = Math.max(y0 + 1, Math.min(height, Math.ceil(roi.y + roi.height)));
  return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
}

function medianOf(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  if (sorted.length % 2 === 1) {
    return sorted[mid] ?? 0;
  }
  return 0.5 * ((sorted[mid - 1] ?? 0) + (sorted[mid] ?? 0));
}

/**
 * Suppress long thin straight horizontal and vertical lines in the ROI weight grid.
 * Primarily removes neutral/dark gridlines & plot borders when extracting achromatic curves.
 */
function suppressStraightGridlines(
  weights: Float32Array,
  roiW: number,
  roiH: number
): void {
  const minHorizRun = Math.max(36, Math.floor(roiW * 0.35));
  const minVertRun = Math.max(36, Math.floor(roiH * 0.35));
  const maskToClear = new Uint8Array(roiW * roiH);

  // Horizontal scan
  for (let y = 0; y < roiH; y++) {
    let runStart = -1;
    const rowOff = y * roiW;
    for (let x = 0; x <= roiW; x++) {
      const matched = x < roiW && (weights[rowOff + x] ?? 0) > 0;
      if (matched && runStart === -1) {
        runStart = x;
      } else if (!matched && runStart !== -1) {
        const runLen = x - runStart;
        if (runLen >= minHorizRun) {
          // Only mark pixels that are vertically thin (<= 2px neighborhood thickness)
          for (let rx = runStart; rx < x; rx++) {
            let thick = 0;
            for (let dy = -2; dy <= 2; dy++) {
              const ny = y + dy;
              if (ny >= 0 && ny < roiH && (weights[ny * roiW + rx] ?? 0) > 0) {
                thick++;
              }
            }
            if (thick <= 2) {
              maskToClear[rowOff + rx] = 1;
            }
          }
        }
        runStart = -1;
      }
    }
  }

  // Vertical scan
  for (let x = 0; x < roiW; x++) {
    let runStart = -1;
    for (let y = 0; y <= roiH; y++) {
      const matched = y < roiH && (weights[y * roiW + x] ?? 0) > 0;
      if (matched && runStart === -1) {
        runStart = y;
      } else if (!matched && runStart !== -1) {
        const runLen = y - runStart;
        if (runLen >= minVertRun) {
          for (let ry = runStart; ry < y; ry++) {
            let thick = 0;
            for (let dx = -2; dx <= 2; dx++) {
              const nx = x + dx;
              if (nx >= 0 && nx < roiW && (weights[ry * roiW + nx] ?? 0) > 0) {
                thick++;
              }
            }
            if (thick <= 2) {
              maskToClear[ry * roiW + x] = 1;
            }
          }
        }
        runStart = -1;
      }
    }
  }

  for (let i = 0; i < weights.length; i++) {
    if (maskToClear[i] === 1) {
      weights[i] = 0;
    }
  }
}

/**
 * Predict y at targetX using damped local linear slope from recent accepted points.
 */
function predictNextY(history: PixelPoint[], targetX: number): { yPred: number; slope: number } {
  const n = history.length;
  const last = history[n - 1]!;
  if (n < 2) {
    return { yPred: last.y, slope: 0 };
  }
  const window = history.slice(Math.max(0, n - 5));
  let sumX = 0;
  let sumY = 0;
  for (const p of window) {
    sumX += p.x;
    sumY += p.y;
  }
  const meanX = sumX / window.length;
  const meanY = sumY / window.length;
  let num = 0;
  let den = 0;
  for (const p of window) {
    const dx = p.x - meanX;
    num += dx * (p.y - meanY);
    den += dx * dx;
  }
  let slope = den > 1e-6 ? num / den : 0;
  // Clamp extreme slopes to stay robust against micro-jitter
  slope = Math.max(-5, Math.min(5, slope));
  const stepDx = targetX - last.x;
  // Gently damp extrapolation across larger gaps so predictions don't drift away
  const damp = Math.abs(stepDx) > 8 ? 8 / Math.abs(stepDx) : 1;
  return {
    yPred: last.y + slope * stepDx * damp,
    slope,
  };
}

/**
 * Seed-guided bidirectional ridge tracker starting from the user's clicked point.
 */
function trackFromSeed(
  columns: ColumnCluster[][],
  roiX: number,
  roiW: number,
  roiH: number,
  colStep: number,
  seedPixel: PixelPoint,
  jumpFilterStrength: number
): PixelPoint[] | null {
  const numCols = columns.length;
  if (numCols === 0) return null;

  const targetColIdx = Math.max(
    0,
    Math.min(numCols - 1, Math.round((seedPixel.x - roiX) / colStep))
  );

  // Locate closest cluster to seed within +/- 15px horizontally
  let bestStartCol = -1;
  let bestStartCluster: ColumnCluster | null = null;
  let bestStartDist = Infinity;
  const searchRadiusCols = Math.ceil(16 / colStep);

  for (
    let c = Math.max(0, targetColIdx - searchRadiusCols);
    c <= Math.min(numCols - 1, targetColIdx + searchRadiusCols);
    c++
  ) {
    const clusters = columns[c];
    if (!clusters || clusters.length === 0) continue;
    for (const cl of clusters) {
      const dist = Math.hypot(cl.x - seedPixel.x, cl.yCenter - seedPixel.y);
      if (dist < bestStartDist) {
        bestStartDist = dist;
        bestStartCluster = cl;
        bestStartCol = c;
      }
    }
  }

  if (bestStartCol === -1 || !bestStartCluster || bestStartDist > Math.max(24, roiH * 0.08)) {
    return null;
  }

  const maxGapPx = Math.max(48, Math.round(roiW * 0.14));
  const baseJump = Math.max(12, roiH * 0.04) * (jumpFilterStrength > 0 ? 1 / Math.pow(jumpFilterStrength, 0.5) : 2.5);

  const traceDirection = (dir: 1 | -1): PixelPoint[] => {
    const path: PixelPoint[] = [{ x: bestStartCluster!.x, y: bestStartCluster!.yCenter }];
    let lastX = bestStartCluster!.x;

    for (let c = bestStartCol + dir; c >= 0 && c < numCols; c += dir) {
      const clusters = columns[c];
      if (!clusters || clusters.length === 0) continue;
      const curX = clusters[0]!.x;
      const gapPx = Math.abs(curX - lastX);
      if (gapPx > maxGapPx) break;

      const { yPred, slope } = predictNextY(path, curX);
      const allowedJump = baseJump + Math.abs(slope) * gapPx * 1.15 + gapPx * 1.1;

      let chosen: ColumnCluster | null = null;
      let bestCost = Infinity;
      for (const cl of clusters) {
        const dy = Math.abs(cl.yCenter - yPred);
        if (dy > allowedJump) continue;
        // Prefer proximity to predicted trajectory, slightly rewarding stronger line core
        const cost = dy - 0.6 * Math.log1p(cl.totalWeight);
        if (cost < bestCost) {
          bestCost = cost;
          chosen = cl;
        }
      }

      if (chosen) {
        path.push({ x: chosen.x, y: chosen.yCenter });
        lastX = chosen.x;
      }
    }
    return path;
  };

  const leftPath = traceDirection(-1).slice(1).reverse();
  const rightPath = traceDirection(1);
  return [...leftPath, ...rightPath];
}

/**
 * Dynamic programming (Viterbi) global ridge extractor when no seed pixel is given.
 * Finds the longest, smoothest, highest-weight continuous curve across columns.
 */
function trackGlobalDP(
  columns: ColumnCluster[][],
  roiW: number,
  roiH: number,
  colStep: number,
  jumpFilterStrength: number
): PixelPoint[] {
  const activeCols: number[] = [];
  for (let i = 0; i < columns.length; i++) {
    if ((columns[i]?.length ?? 0) > 0) {
      activeCols.push(i);
    }
  }
  if (activeCols.length === 0) return [];

  const maxGapPx = Math.max(40, Math.round(roiW * 0.1));
  const baseJump = Math.max(12, roiH * 0.045) * (jumpFilterStrength > 0 ? 1 / Math.pow(jumpFilterStrength, 0.5) : 2.5);
  const maxLookbackActive = Math.max(12, Math.ceil(maxGapPx / Math.max(1, colStep)));

  const scores: number[][] = [];
  const prevCol: number[][] = [];
  const prevCluster: number[][] = [];

  let globalBestScore = -Infinity;
  let globalBestA = -1;
  let globalBestK = -1;

  for (let a = 0; a < activeCols.length; a++) {
    const colIdx = activeCols[a]!;
    const clusters = columns[colIdx]!;
    const curScores: number[] = [];
    const curPrevA: number[] = [];
    const curPrevK: number[] = [];

    for (let k = 0; k < clusters.length; k++) {
      const cl = clusters[k]!;
      let bestScore = 10 + Math.log1p(cl.totalWeight);
      let bestPA = -1;
      let bestPK = -1;

      const startLook = Math.max(0, a - maxLookbackActive);
      for (let pa = a - 1; pa >= startLook; pa--) {
        const pColIdx = activeCols[pa]!;
        const pClusters = columns[pColIdx]!;
        const dx = cl.x - pClusters[0]!.x;
        if (dx > maxGapPx) break;

        const maxJump = baseJump + dx * 2.2;
        const pScores = scores[pa]!;

        for (let pk = 0; pk < pClusters.length; pk++) {
          const pcl = pClusters[pk]!;
          const dy = Math.abs(cl.yCenter - pcl.yCenter);
          if (dy > maxJump) continue;

          const stepScore =
            (pScores[pk] ?? 0) +
            10 +
            Math.log1p(cl.totalWeight) -
            0.35 * dy -
            0.15 * Math.max(0, dx - colStep);
          if (stepScore > bestScore) {
            bestScore = stepScore;
            bestPA = pa;
            bestPK = pk;
          }
        }
      }

      curScores.push(bestScore);
      curPrevA.push(bestPA);
      curPrevK.push(bestPK);

      if (bestScore > globalBestScore) {
        globalBestScore = bestScore;
        globalBestA = a;
        globalBestK = k;
      }
    }

    scores.push(curScores);
    prevCol.push(curPrevA);
    prevCluster.push(curPrevK);
  }

  const ridge: PixelPoint[] = [];
  let curA = globalBestA;
  let curK = globalBestK;
  while (curA !== -1 && curK !== -1) {
    const colIdx = activeCols[curA]!;
    const cl = columns[colIdx]![curK]!;
    ridge.push({ x: cl.x, y: cl.yCenter });
    const nextA = prevCol[curA]![curK]!;
    const nextK = prevCluster[curA]![curK]!;
    curA = nextA;
    curK = nextK;
  }

  ridge.reverse();
  return ridge;
}

/**
 * Detrended local jump-outlier filter: compares each point against linear interpolation
 * between left/right local medians so steep curves are preserved while crossing spikes are removed.
 */
function filterJumpOutliers(points: PixelPoint[], strength: number): PixelPoint[] {
  if (strength <= 0 || points.length < 7) return points;

  const residuals = new Float64Array(points.length);
  const halfWin = 4;

  for (let i = 0; i < points.length; i++) {
    const leftPts: PixelPoint[] = [];
    const rightPts: PixelPoint[] = [];
    for (let j = Math.max(0, i - halfWin); j < i; j++) leftPts.push(points[j]!);
    for (let j = i + 1; j <= Math.min(points.length - 1, i + halfWin); j++) rightPts.push(points[j]!);

    const pt = points[i]!;
    if (leftPts.length === 0) {
      const rMedY = medianOf(rightPts.map((p) => p.y));
      residuals[i] = Math.abs(pt.y - rMedY);
    } else if (rightPts.length === 0) {
      const lMedY = medianOf(leftPts.map((p) => p.y));
      residuals[i] = Math.abs(pt.y - lMedY);
    } else {
      const lX = medianOf(leftPts.map((p) => p.x));
      const lY = medianOf(leftPts.map((p) => p.y));
      const rX = medianOf(rightPts.map((p) => p.x));
      const rY = medianOf(rightPts.map((p) => p.y));
      const span = rX - lX;
      const yInterp = Math.abs(span) > 1e-6 ? lY + ((rY - lY) * (pt.x - lX)) / span : 0.5 * (lY + rY);
      residuals[i] = Math.abs(pt.y - yInterp);
    }
  }

  const allRes = Array.from(residuals);
  const mad = medianOf(allRes);
  const threshold = Math.max(2.8 / Math.sqrt(strength), (Math.max(0.8, mad) * 5.0) / strength);

  return points.filter((_, idx) => (residuals[idx] ?? 0) <= threshold);
}

/**
 * Gaussian-weighted moving average smoothing in pixel Y while preserving endpoints.
 */
function smoothRidgeY(points: PixelPoint[], windowSize: number): PixelPoint[] {
  const w = Math.floor(windowSize);
  if (w < 3 || points.length < 4) return points;

  const radius = Math.floor(w / 2);
  const sigma = Math.max(0.8, radius * 0.65);
  const kernel: number[] = [];
  for (let k = -radius; k <= radius; k++) {
    kernel.push(Math.exp(-(k * k) / (2 * sigma * sigma)));
  }

  return points.map((pt, i) => {
    // Keep exact endpoints untouched to avoid boundary sag
    if (i === 0 || i === points.length - 1) return { ...pt };
    let sumY = 0;
    let sumW = 0;
    for (let k = -radius; k <= radius; k++) {
      const idx = i + k;
      if (idx < 0 || idx >= points.length) continue;
      const kw = kernel[k + radius] ?? 0;
      sumY += points[idx]!.y * kw;
      sumW += kw;
    }
    return { x: pt.x, y: sumW > 0 ? sumY / sumW : pt.y };
  });
}

function interpolatePiecewiseLinear(xs: number[], ys: number[], targetX: number): number {
  const n = xs.length;
  if (n === 0) return 0;
  if (n === 1 || targetX <= xs[0]!) return ys[0]!;
  if (targetX >= xs[n - 1]!) return ys[n - 1]!;

  let lo = 0;
  let hi = n - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (xs[mid]! <= targetX) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  const x0 = xs[lo]!;
  const x1 = xs[hi]!;
  const y0 = ys[lo]!;
  const y1 = ys[hi]!;
  const span = x1 - x0;
  if (Math.abs(span) < 1e-15) return 0.5 * (y0 + y1);
  const t = (targetX - x0) / span;
  return y0 + t * (y1 - y0);
}

/**
 * Resample calibrated curve points uniformly in Linear or Log10 domain.
 */
export function resampleExtractedPoints(
  rawPoints: ExtractedPoint[],
  mode: ExtractionParams['resampleMode'],
  count: number,
  calibration?: CalibrationModel | null
): ExtractedPoint[] {
  if (rawPoints.length < 2) return rawPoints;

  // Deduplicate & sort ascending by data X
  const sorted = [...rawPoints].sort((a, b) => a.x - b.x);
  const xs: number[] = [];
  const ys: number[] = [];
  for (const pt of sorted) {
    if (xs.length > 0 && Math.abs(pt.x - xs[xs.length - 1]!) < 1e-12) {
      ys[ys.length - 1] = 0.5 * (ys[ys.length - 1]! + pt.y);
    } else {
      xs.push(pt.x);
      ys.push(pt.y);
    }
  }

  if (mode === 'none' || xs.length < 2) {
    return sorted;
  }

  const targetCount = Math.max(2, Math.min(1000, Math.round(count)));
  const xMin = xs[0]!;
  const xMax = xs[xs.length - 1]!;
  if (xMax <= xMin) return sorted;

  const useLogX = mode === 'log10' && xMin > 0 && xMax > 0;
  const useLogY = calibration?.config.yScale === 'log10' && ys.every((v) => v > 0);

  // Interpolate in domain-native coordinates (log10 when log-scaled) for best fidelity
  const uSamples = useLogX ? xs.map((v) => Math.log10(v)) : xs;
  const wSamples = useLogY ? ys.map((v) => Math.log10(v)) : ys;
  const uMin = uSamples[0]!;
  const uMax = uSamples[uSamples.length - 1]!;

  const result: ExtractedPoint[] = [];
  for (let i = 0; i < targetCount; i++) {
    const frac = targetCount === 1 ? 0 : i / (targetCount - 1);
    const u = uMin + frac * (uMax - uMin);
    const w = interpolatePiecewiseLinear(uSamples, wSamples, u);
    const x = useLogX ? Math.pow(10, u) : u;
    const y = useLogY ? Math.pow(10, w) : w;

    let px = x;
    let py = y;
    if (calibration) {
      const mappedPx = calibration.dataToPixel({ x, y });
      if (mappedPx) {
        px = mappedPx.x;
        py = mappedPx.y;
      }
    }

    result.push({
      id: `pt_${i}_${Math.round(px * 10)}`,
      px,
      py,
      x,
      y,
      manual: false,
    });
  }

  return result;
}

/**
 * Main curve extraction pipeline:
 * CIELAB perceptual ΔE segmentation -> chroma/gridline suppression ->
 * column weighted centroid extraction -> seed-guided / DP ridge tracking ->
 * detrended jump outlier filter -> optional Gaussian smoothing ->
 * calibration mapping & Linear/Log10 uniform resampling.
 */
export function extractCurveFromImage(options: ExtractCurveOptions): ExtractCurveResult {
  const { image, targetRgb, exclusionMask, seedPixel, calibration, params } = options;
  const roi = clampRoi(options.roi, image.width, image.height);

  const targetLab = rgbToLab(targetRgb[0], targetRgb[1], targetRgb[2]);
  const targetChroma = labChroma(targetLab);
  const isChromaticTarget = targetChroma > 12;
  const minChroma = isChromaticTarget ? Math.max(5.5, targetChroma * 0.2) : 0;

  const tol = Math.max(1, params.deltaETolerance);
  const quickPreFilter76 = tol * 2.4 + 14;

  const weights = new Float32Array(roi.width * roi.height);
  let matchedPixelCount = 0;

  // Step 1: CIELAB perceptual segmentation in ROI
  for (let ry = 0; ry < roi.height; ry++) {
    const y = roi.y + ry;
    const imgRowOff = y * image.width;
    const roiRowOff = ry * roi.width;

    for (let rx = 0; rx < roi.width; rx++) {
      const x = roi.x + rx;
      const flatIdx = imgRowOff + x;

      if (exclusionMask && exclusionMask[flatIdx] === 1) {
        continue;
      }

      const off = flatIdx * 4;
      const r = image.data[off] ?? 0;
      const g = image.data[off + 1] ?? 0;
      const b = image.data[off + 2] ?? 0;
      const a = image.data[off + 3] ?? 255;
      if (a < 32) continue;

      const lab = rgbToLab(r, g, b);

      // Neutral gray / black gridline & text rejection for chromatic curves
      if (isChromaticTarget && labChroma(lab) < minChroma) {
        continue;
      }

      // Fast CIE76 pre-filter before exact CIEDE2000
      const dE76 = deltaE76(targetLab, lab);
      if (dE76 > quickPreFilter76) continue;

      const dE = deltaE2000(targetLab, lab);
      if (dE <= tol) {
        const ratio = dE / tol;
        // Steep Gaussian weight concentrates centroid squarely on the curve core
        weights[roiRowOff + rx] = Math.exp(-2.5 * ratio * ratio);
        matchedPixelCount++;
      }
    }
  }

  // Step 2: Optional thin horizontal/vertical straight gridline suppression
  if (params.suppressGridlines && matchedPixelCount > 0) {
    suppressStraightGridlines(weights, roi.width, roi.height);
  }

  // Step 3: Column vertical cluster detection & weighted sub-pixel centroids
  const colStep = Math.max(1, Math.round(params.columnStep));
  const maxClusterHeight = Math.max(36, Math.round(roi.height * 0.2));
  const columns: ColumnCluster[][] = [];

  for (let rx = 0; rx < roi.width; rx += colStep) {
    const clusters: ColumnCluster[] = [];
    let ry = 0;

    while (ry < roi.height) {
      if ((weights[ry * roi.width + rx] ?? 0) <= 0) {
        ry++;
        continue;
      }

      let sumW = 0;
      let sumWY = 0;
      const yMin = ry;
      let yMax = ry;
      let gap = 0;

      while (ry < roi.height) {
        const w = weights[ry * roi.width + rx] ?? 0;
        if (w > 0) {
          sumW += w;
          sumWY += (roi.y + ry) * w;
          yMax = ry;
          gap = 0;
        } else {
          gap++;
          if (gap > 1) break;
        }
        ry++;
      }

      const height = yMax - yMin + 1;
      if (sumW > 0.05 && height <= maxClusterHeight) {
        clusters.push({
          x: roi.x + rx,
          yCenter: sumWY / sumW,
          totalWeight: sumW,
          yMin: roi.y + yMin,
          yMax: roi.y + yMax,
          height,
        });
      }
    }

    columns.push(clusters);
  }

  // Step 4: Ridge tracking (seed-guided if user clicked a curve, else global DP)
  let ridge: PixelPoint[] | null = null;
  if (seedPixel) {
    ridge = trackFromSeed(
      columns,
      roi.x,
      roi.width,
      roi.height,
      colStep,
      seedPixel,
      params.jumpFilterStrength
    );
  }
  if (!ridge || ridge.length < 3) {
    ridge = trackGlobalDP(columns, roi.width, roi.height, colStep, params.jumpFilterStrength);
  }

  const rawPixelCount = ridge.length;
  if (ridge.length === 0) {
    return {
      points: [],
      rawPixelCount: 0,
      matchedPixelCount,
      ridgePointCount: 0,
    };
  }

  // Step 5: Anti-crossing / jump outlier removal
  const filtered = filterJumpOutliers(ridge, params.jumpFilterStrength);

  // Step 6: Optional smoothing
  const smoothed = smoothRidgeY(filtered, params.smoothingWindow);

  // Step 7: Convert to calibrated data coordinates
  const calibratedPoints: ExtractedPoint[] = smoothed.map((pt, idx) => {
    const data = calibration ? calibration.pixelToData(pt) : { x: pt.x, y: pt.y };
    return {
      id: `raw_${idx}_${Math.round(pt.x)}`,
      px: pt.x,
      py: pt.y,
      x: data.x,
      y: data.y,
      manual: false,
    };
  });

  // Step 8: Uniform resampling (none / linear / log10)
  const finalPoints = resampleExtractedPoints(
    calibratedPoints,
    params.resampleMode,
    params.resampleCount,
    calibration
  );

  return {
    points: finalPoints,
    rawPixelCount,
    matchedPixelCount,
    ridgePointCount: smoothed.length,
  };
}
