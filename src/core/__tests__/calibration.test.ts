import { describe, expect, it } from 'vitest';
import { buildCalibrationModel, createDefaultCalibrationConfig } from '../calibration';
import type { CalibrationConfig } from '../types';

describe('calibration engine', () => {
  it('achieves < 1e-9 roundtrip error for linear/linear axes', () => {
    const config: CalibrationConfig = {
      x1: { pixel: { x: 120, y: 680 }, value: -50 },
      x2: { pixel: { x: 1080, y: 680 }, value: 150 },
      y1: { pixel: { x: 120, y: 680 }, value: 0 },
      y2: { pixel: { x: 120, y: 80 }, value: 1.2 },
      xScale: 'linear',
      yScale: 'linear',
      xLabel: 'Temperature (C)',
      yLabel: 'Response',
      title: 'Linear Test',
    };

    const model = buildCalibrationModel(config);
    expect(model.valid).toBe(true);
    if (!model.valid) return;

    expect(model.diagnostics.tiltAngleDeg).toBeCloseTo(0, 9);
    expect(model.diagnostics.orthogonalityErrorDeg).toBeCloseTo(0, 9);

    const testPoints = [
      { x: -50, y: 0 },
      { x: 0, y: 0.6 },
      { x: 37.5, y: 0.9134 },
      { x: 150, y: 1.2 },
      { x: 12.3456789, y: 0.123456789 },
    ];

    for (const pt of testPoints) {
      const px = model.dataToPixel(pt);
      expect(px).not.toBeNull();
      const recovered = model.pixelToData(px!);
      expect(Math.abs(recovered.x - pt.x)).toBeLessThan(1e-9);
      expect(Math.abs(recovered.y - pt.y)).toBeLessThan(1e-9);
    }
  });

  it('achieves < 1e-9 relative roundtrip error for semi-log and log-log axes', () => {
    const config: CalibrationConfig = {
      x1: { pixel: { x: 110, y: 700 }, value: 0.01 },
      x2: { pixel: { x: 1010, y: 700 }, value: 10 },
      y1: { pixel: { x: 110, y: 700 }, value: 1e-3 },
      y2: { pixel: { x: 110, y: 100 }, value: 1e2 },
      xScale: 'log10',
      yScale: 'log10',
      xLabel: 'Current (A)',
      yLabel: 'Impedance (Ohm)',
      title: 'Log-Log Test',
    };

    const model = buildCalibrationModel(config);
    expect(model.valid).toBe(true);
    if (!model.valid) return;

    const testPoints = [
      { x: 0.01, y: 1e-3 },
      { x: 0.1, y: 0.05 },
      { x: 0.42, y: 1.75 },
      { x: 1.0, y: 10 },
      { x: 3.16227766, y: 42.5 },
      { x: 10, y: 100 },
    ];

    for (const pt of testPoints) {
      const px = model.dataToPixel(pt);
      expect(px).not.toBeNull();
      const recovered = model.pixelToData(px!);
      const relErrX = Math.abs(recovered.x - pt.x) / pt.x;
      const relErrY = Math.abs(recovered.y - pt.y) / pt.y;
      expect(relErrX).toBeLessThan(1e-9);
      expect(relErrY).toBeLessThan(1e-9);
    }

    // Non-positive data values must return null on log axes
    expect(model.dataToPixel({ x: 0, y: 1 })).toBeNull();
    expect(model.dataToPixel({ x: -1, y: 1 })).toBeNull();
    expect(model.dataToPixel({ x: 1, y: 0 })).toBeNull();
  });

  it('accurately compensates a 3-degree rotated semi-log coordinate frame (non-origin anchors)', () => {
    const thetaDeg = 3.0;
    const theta = (thetaDeg * Math.PI) / 180;
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);

    // True rotated affine transform from (u = log10(x), w = y) -> pixel
    const originPx = { x: 180, y: 690 };
    const sx = 300; // px per decade
    const sy = 15; // px per %
    const u0 = Math.log10(0.01); // -2
    const w0 = 60;

    const trueToPixel = (x: number, y: number) => {
      const lx = (Math.log10(x) - u0) * sx;
      const ly = -(y - w0) * sy; // up on screen is -y
      return {
        x: originPx.x + lx * cosT - ly * sinT,
        y: originPx.y + lx * sinT + ly * cosT,
      };
    };

    // Place X1, X2 along y=65 (not at y1!) and Y1, Y2 along x=0.05 (not at x1!)
    const config: CalibrationConfig = {
      x1: { pixel: trueToPixel(0.01, 65), value: 0.01 },
      x2: { pixel: trueToPixel(10, 65), value: 10 },
      y1: { pixel: trueToPixel(0.05, 60), value: 60 },
      y2: { pixel: trueToPixel(0.05, 100), value: 100 },
      xScale: 'log10',
      yScale: 'linear',
      xLabel: 'Load Current (A)',
      yLabel: 'Efficiency (%)',
      title: 'Rotated 3deg Semi-Log',
    };

    const model = buildCalibrationModel(config);
    expect(model.valid).toBe(true);
    if (!model.valid) return;

    expect(model.diagnostics.tiltAngleDeg).toBeCloseTo(3.0, 9);
    expect(model.diagnostics.orthogonalityErrorDeg).toBeCloseTo(0, 9);

    const probes = [
      { x: 0.01, y: 74.2 },
      { x: 0.15, y: 88.5 },
      { x: 1.25, y: 95.8 },
      { x: 8.4, y: 89.1 },
    ];
    for (const p of probes) {
      const px = trueToPixel(p.x, p.y);
      const out = model.pixelToData(px);
      expect(Math.abs(out.x - p.x) / p.x).toBeLessThan(1e-9);
      expect(Math.abs(out.y - p.y)).toBeLessThan(1e-9);
    }
  });

  it('reports exact orthogonality error on skewed/sheared scans', () => {
    const shearDeg = 2.5;
    const shearRad = (shearDeg * Math.PI) / 180;
    const config: CalibrationConfig = {
      x1: { pixel: { x: 100, y: 600 }, value: 0 },
      x2: { pixel: { x: 700, y: 600 }, value: 100 },
      y1: { pixel: { x: 100, y: 600 }, value: 0 },
      y2: {
        pixel: {
          x: 100 + 400 * Math.sin(shearRad),
          y: 600 - 400 * Math.cos(shearRad),
        },
        value: 100,
      },
      xScale: 'linear',
      yScale: 'linear',
      xLabel: 'X',
      yLabel: 'Y',
      title: 'Skewed Scan',
    };

    const model = buildCalibrationModel(config);
    expect(model.valid).toBe(true);
    if (!model.valid) return;
    expect(model.diagnostics.orthogonalityErrorDeg).toBeCloseTo(shearDeg, 6);
  });

  it('rejects non-positive log10 anchor values and degenerate configs cleanly', () => {
    const cfg = createDefaultCalibrationConfig();
    cfg.xScale = 'log10';
    cfg.x1 = { pixel: { x: 100, y: 500 }, value: 0 };
    cfg.x2 = { pixel: { x: 500, y: 500 }, value: 10 };
    cfg.yScale = 'log10';
    cfg.y1 = { pixel: { x: 100, y: 500 }, value: -5 };
    cfg.y2 = { pixel: { x: 100, y: 100 }, value: 100 };

    const res = buildCalibrationModel(cfg);
    expect(res.valid).toBe(false);
    if (res.valid) return;
    expect(res.errors).toContain('LOG_NON_POSITIVE_X');
    expect(res.errors).toContain('LOG_NON_POSITIVE_Y');

    // Collinear axes check
    const collinear: CalibrationConfig = {
      x1: { pixel: { x: 100, y: 500 }, value: 0 },
      x2: { pixel: { x: 500, y: 500 }, value: 10 },
      y1: { pixel: { x: 100, y: 500 }, value: 0 },
      y2: { pixel: { x: 400, y: 500 }, value: 10 },
      xScale: 'linear',
      yScale: 'linear',
      xLabel: 'X',
      yLabel: 'Y',
      title: 'Collinear',
    };
    const resCol = buildCalibrationModel(collinear);
    expect(resCol.valid).toBe(false);
    if (!resCol.valid) {
      expect(resCol.errors).toContain('COLLINEAR_AXES');
    }
  });
});
