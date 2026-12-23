import type {
  AxisScale,
  CalibrationConfig,
  CalibrationDiagnostics,
  CalibrationErrorCode,
  CalibrationResult,
  DataPoint,
  PixelPoint,
  PlotBoundsPixels,
} from './types';

const MIN_AXIS_PIXEL_LEN = 2.0;
const MIN_DET = 1e-12;
const RAD_TO_DEG = 180 / Math.PI;

export function mapAxisValue(value: number, scale: AxisScale): number {
  return scale === 'log10' ? Math.log10(value) : value;
}

export function unmapAxisValue(mapped: number, scale: AxisScale): number {
  return scale === 'log10' ? Math.pow(10, mapped) : mapped;
}

function foldAngleDeg(angleDeg: number): number {
  let a = ((angleDeg + 180) % 360 + 360) % 360 - 180;
  if (a > 90) a -= 180;
  if (a <= -90) a += 180;
  return a;
}

/**
 * Validate calibration inputs and construct a generalized 2D affine coordinate transform
 * supporting independent Linear / Log10 axes and arbitrary 2D rotation / shear compensation.
 */
export function buildCalibrationModel(config: CalibrationConfig): CalibrationResult {
  const errors: CalibrationErrorCode[] = [];
  const { x1, x2, y1, y2, xScale, yScale } = config;

  // 1. Check numeric validity first (so users get immediate feedback on Log <= 0 even before placing all points)
  const valuesFinite =
    Number.isFinite(x1.value) &&
    Number.isFinite(x2.value) &&
    Number.isFinite(y1.value) &&
    Number.isFinite(y2.value);

  if (!valuesFinite) {
    errors.push('INVALID_VALUE');
  } else {
    if (xScale === 'log10' && (x1.value <= 0 || x2.value <= 0)) {
      errors.push('LOG_NON_POSITIVE_X');
    }
    if (yScale === 'log10' && (y1.value <= 0 || y2.value <= 0)) {
      errors.push('LOG_NON_POSITIVE_Y');
    }
    if (x1.value === x2.value) {
      errors.push('IDENTICAL_X_VALUES');
    }
    if (y1.value === y2.value) {
      errors.push('IDENTICAL_Y_VALUES');
    }
  }

  // 2. Check all 4 pixel anchors exist
  if (!x1.pixel || !x2.pixel || !y1.pixel || !y2.pixel) {
    errors.push('MISSING_ANCHORS');
  }

  if (errors.length > 0 || !x1.pixel || !x2.pixel || !y1.pixel || !y2.pixel) {
    return { valid: false, errors };
  }

  const px1 = x1.pixel;
  const px2 = x2.pixel;
  const py1 = y1.pixel;
  const py2 = y2.pixel;

  const dxPx = px2.x - px1.x;
  const dyPx = px2.y - px1.y;
  const xLen = Math.hypot(dxPx, dyPx);
  if (xLen < MIN_AXIS_PIXEL_LEN) {
    errors.push('DEGENERATE_X_AXIS');
  }

  const dYx = py2.x - py1.x;
  const dYy = py2.y - py1.y;
  const yLen = Math.hypot(dYx, dYy);
  if (yLen < MIN_AXIS_PIXEL_LEN) {
    errors.push('DEGENERATE_Y_AXIS');
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  // Mapped linear/log10 axis coordinates
  const u1 = mapAxisValue(x1.value, xScale);
  const u2 = mapAxisValue(x2.value, xScale);
  const w1 = mapAxisValue(y1.value, yScale);
  const w2 = mapAxisValue(y2.value, yScale);

  const du = u2 - u1;
  const dw = w2 - w1;

  // Generalized affine basis vectors (pixels per unit mapped coordinate)
  const ex: PixelPoint = { x: dxPx / du, y: dyPx / du };
  const ey: PixelPoint = { x: dYx / dw, y: dYy / dw };

  // Jacobian matrix M = [ex, ey]
  const det = ex.x * ey.y - ex.y * ey.x;
  const xPixelsPerUnit = Math.hypot(ex.x, ex.y);
  const yPixelsPerUnit = Math.hypot(ey.x, ey.y);
  const normalizedDet = Math.abs(det) / (xPixelsPerUnit * yPixelsPerUnit);

  if (Math.abs(det) < MIN_DET || normalizedDet < 0.05) {
    return { valid: false, errors: ['COLLINEAR_AXES'] };
  }

  const invM: [[number, number], [number, number]] = [
    [ey.y / det, -ey.x / det],
    [-ex.y / det, ex.x / det],
  ];

  // Solve affine origin P0 where (u, w) = (0, 0):
  // P_y1 - P_x1 = (u_Y - u1) * ex + (w1 - w_X) * ey = alpha * ex + beta * ey
  const diffX = py1.x - px1.x;
  const diffY = py1.y - px1.y;
  const beta = invM[1][0] * diffX + invM[1][1] * diffY;
  const wX = w1 - beta;

  const origin: PixelPoint = {
    x: px1.x - u1 * ex.x - wX * ey.x,
    y: px1.y - u1 * ex.y - wX * ey.y,
  };

  // Diagnostics: tilt & orthogonality
  const cosAngle = Math.max(
    -1,
    Math.min(1, (ex.x * ey.x + ex.y * ey.y) / (xPixelsPerUnit * yPixelsPerUnit))
  );
  const axisAngleDeg = Math.acos(Math.abs(cosAngle)) * RAD_TO_DEG;
  const orthogonalityErrorDeg = Math.abs(90 - axisAngleDeg);

  // Positive tilt means clockwise rotation of the plot frame
  const tiltXDeg = foldAngleDeg(Math.atan2(ex.y, ex.x) * RAD_TO_DEG);
  const tiltYDeg = foldAngleDeg(Math.atan2(ey.x, -ey.y) * RAD_TO_DEG);
  const tiltAngleDeg = 0.5 * (tiltXDeg + tiltYDeg);

  const diagnostics: CalibrationDiagnostics = {
    tiltXDeg,
    tiltYDeg,
    tiltAngleDeg,
    orthogonalityErrorDeg,
    xPixelsPerUnit,
    yPixelsPerUnit,
    determinant: det,
  };

  const pixelToMapped = (pt: PixelPoint): { u: number; w: number } => {
    const rx = pt.x - origin.x;
    const ry = pt.y - origin.y;
    return {
      u: invM[0][0] * rx + invM[0][1] * ry,
      w: invM[1][0] * rx + invM[1][1] * ry,
    };
  };

  const mappedToPixel = (u: number, w: number): PixelPoint => ({
    x: origin.x + u * ex.x + w * ey.x,
    y: origin.y + u * ex.y + w * ey.y,
  });

  const pixelToData = (pt: PixelPoint): DataPoint => {
    const { u, w } = pixelToMapped(pt);
    return {
      x: unmapAxisValue(u, xScale),
      y: unmapAxisValue(w, yScale),
    };
  };

  const dataToPixel = (pt: DataPoint): PixelPoint | null => {
    if (!Number.isFinite(pt.x) || !Number.isFinite(pt.y)) return null;
    if (xScale === 'log10' && pt.x <= 0) return null;
    if (yScale === 'log10' && pt.y <= 0) return null;
    const u = mapAxisValue(pt.x, xScale);
    const w = mapAxisValue(pt.y, yScale);
    return mappedToPixel(u, w);
  };

  const getPlotBoundsPixels = (): PlotBoundsPixels => {
    const corners = [
      mappedToPixel(u1, w1),
      mappedToPixel(u2, w1),
      mappedToPixel(u2, w2),
      mappedToPixel(u1, w2),
    ];
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const c of corners) {
      if (c.x < minX) minX = c.x;
      if (c.y < minY) minY = c.y;
      if (c.x > maxX) maxX = c.x;
      if (c.y > maxY) maxY = c.y;
    }
    return { minX, minY, maxX, maxY };
  };

  return {
    valid: true,
    config,
    origin,
    ex,
    ey,
    invM,
    diagnostics,
    pixelToData,
    dataToPixel,
    pixelToMapped,
    mappedToPixel,
    getPlotBoundsPixels,
  };
}

export function createDefaultCalibrationConfig(): CalibrationConfig {
  return {
    x1: { pixel: null, value: 0 },
    x2: { pixel: null, value: 100 },
    y1: { pixel: null, value: 0 },
    y2: { pixel: null, value: 100 },
    xScale: 'linear',
    yScale: 'linear',
    xLabel: 'X',
    yLabel: 'Y',
    title: 'PlotSnap Extracted Data',
  };
}
