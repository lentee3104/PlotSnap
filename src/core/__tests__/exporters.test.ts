import { describe, expect, it } from 'vitest';
import { buildCalibrationModel } from '../calibration';
import {
  exportToCLut,
  exportToCsv,
  exportToJson,
  exportToMatlab,
  exportToPython,
  getMatlabPlotCommand,
} from '../exporters';
import type { CalibrationConfig, DataSeries } from '../types';

const sampleCalibration: CalibrationConfig = {
  x1: { pixel: { x: 100, y: 600 }, value: 0.01 },
  x2: { pixel: { x: 900, y: 600 }, value: 10 },
  y1: { pixel: { x: 100, y: 600 }, value: 60 },
  y2: { pixel: { x: 100, y: 100 }, value: 100 },
  xScale: 'log10',
  yScale: 'linear',
  xLabel: 'Load Current (A)',
  yLabel: 'Efficiency (%)',
  title: 'Buck Efficiency',
};

const sampleSeries: DataSeries[] = [
  {
    id: 's1',
    name: 'VIN = 12V',
    color: '#dc2626',
    targetRgb: [220, 38, 38],
    seedPixel: { x: 400, y: 200 },
    visible: true,
    points: [
      { id: 'p2', px: 500, py: 200, x: 1.0, y: 93.5 },
      { id: 'p1', px: 200, py: 350, x: 0.01, y: 78.2 },
      { id: 'p3', px: 800, py: 240, x: 10.0, y: 88.4 },
    ],
  },
  {
    id: 's2',
    name: '曲线 2 (24V)',
    color: '#059669',
    targetRgb: [5, 150, 105],
    seedPixel: { x: 400, y: 260 },
    visible: true,
    points: [
      { id: 'q1', px: 250, py: 400, x: 0.1, y: 82.1 },
      { id: 'q2', px: 800, py: 290, x: 10.0, y: 84.9 },
    ],
  },
  {
    id: 's3',
    name: 'Hidden Series',
    color: '#000000',
    targetRgb: null,
    seedPixel: null,
    visible: false,
    points: [{ id: 'h1', px: 300, py: 300, x: 0.5, y: 70 }],
  },
];

describe('exporters (CSV, JSON, Python, MATLAB, C LUT)', () => {
  it('exports CSV in separate and aligned modes with scientific/fixed precision', () => {
    const csvSep = exportToCsv(sampleSeries, sampleCalibration, {
      layout: 'separate',
      decimals: 3,
      notation: 'fixed',
    });
    const linesSep = csvSep.trim().split('\n');
    expect(linesSep[0]).toContain('VIN = 12V (Load Current (A))');
    expect(linesSep[0]).not.toContain('Hidden Series');
    // Points must be sorted ascending by X (0.01 first!)
    expect(linesSep[1]).toMatch(/^0\.010,78\.200,0\.100,82\.100$/);

    const csvAligned = exportToCsv(sampleSeries, sampleCalibration, {
      layout: 'aligned',
      decimals: 2,
      notation: 'scientific',
    });
    const linesAligned = csvAligned.trim().split('\n');
    expect(linesAligned[0]).toBe('Load Current (A),VIN = 12V (Efficiency (%)),曲线 2 (24V) (Efficiency (%))');
    // At x = 0.01, series 2 is out of range (starts at 0.1) so its cell is blank
    expect(linesAligned[1]).toBe('1.00e-2,7.82e+1,');
    // At x = 1.0, both series have values (series 2 interpolated on log10 X!)
    expect(linesAligned[3]).toMatch(/^1\.00e\+0,9\.35e\+1,8\.35e\+1$/);
  });

  it('exports structured JSON with full calibration metadata and diagnostics', () => {
    const model = buildCalibrationModel(sampleCalibration);
    expect(model.valid).toBe(true);
    const raw = exportToJson(sampleSeries, sampleCalibration, model.valid ? model : null, {
      name: 'demo.png',
      width: 1200,
      height: 800,
      source: 'sample',
    });
    const parsed = JSON.parse(raw);
    expect(parsed.generator).toBe('PlotSnap');
    expect(parsed.calibration.xScale).toBe('log10');
    expect(parsed.calibration.diagnostics.orthogonalityErrorDeg).toBeCloseTo(0, 6);
    expect(parsed.series).toHaveLength(2);
    expect(parsed.series[0].points[0].x).toBe(0.01);
  });

  it('generates runnable Python matplotlib scripts for all 3 publication templates with log axes', () => {
    const ieee = exportToPython(sampleSeries, sampleCalibration, {
      template: 'ieee',
      savePdfSvg: true,
      decimals: 4,
    });
    expect(ieee).toContain('IEEE Single-Column');
    expect(ieee).toContain('figsize=(3.5, 2.45)');
    expect(ieee).toContain('ax.set_xscale("log")');
    expect(ieee).not.toContain('ax.set_yscale("log")');
    expect(ieee).toContain('plotsnap_figure.pdf');
    expect(ieee).toContain('plotsnap_figure.svg');

    const nature = exportToPython(sampleSeries, sampleCalibration, {
      template: 'nature',
      savePdfSvg: false,
      decimals: 4,
    });
    expect(nature).toContain('Nature Minimalist');
    expect(nature).toContain('"axes.spines.top": False');
    expect(nature).not.toContain('savefig');

    const datasheet = exportToPython(sampleSeries, sampleCalibration, {
      template: 'datasheet',
      savePdfSvg: true,
      decimals: 4,
    });
    expect(datasheet).toContain('Hardware Datasheet');
    expect(datasheet).toContain('ax.minorticks_on()');
  });

  it('selects the exact MATLAB plotting command for all 4 axis scale combinations', () => {
    expect(getMatlabPlotCommand('linear', 'linear')).toBe('plot');
    expect(getMatlabPlotCommand('log10', 'linear')).toBe('semilogx');
    expect(getMatlabPlotCommand('linear', 'log10')).toBe('semilogy');
    expect(getMatlabPlotCommand('log10', 'log10')).toBe('loglog');

    const mat = exportToMatlab(sampleSeries, sampleCalibration, {
      decimals: 4,
      exportVectorPdf: true,
    });
    expect(mat).toContain('semilogx(');
    expect(mat).toContain('grid minor;');
    expect(mat).toContain("exportgraphics(gcf, 'plotsnap_figure.pdf'");
  });

  it('generates valid C99 LUT arrays, clamped interpolation helper, and handles edge cases', () => {
    const cCode = exportToCLut(sampleSeries, sampleCalibration, {
      prefix: 'buck_eff',
      useDouble: false,
      decimals: 4,
    });

    expect(cCode).toContain('#ifndef BUCK_EFF_LUT_H');
    expect(cCode).toContain('static inline float buck_eff_lut_interp(');
    expect(cCode).toContain('static const float buck_eff_vin_12v_x_lut[BUCK_EFF_VIN_12V_LEN]');
    expect(cCode).toContain('0.0100f, 1.0000f, 10.0000f');
    // Non-ASCII series name ("曲线 2 (24V)") must be sanitized to valid ASCII C identifiers
    expect(cCode).toMatch(/static const float buck_eff_s_2_24v_x_lut/);
    expect(cCode).toContain('#define BUCK_EFF_S_2_24V_LEN (2U)');
    const nonCommentCode = cCode.replace(/\/\*[\s\S]*?\*\//g, '');
    expect(nonCommentCode).not.toContain('曲线');

    // Boundary case: empty series list should still generate valid compilable C header
    const emptyC = exportToCLut([], sampleCalibration, {
      prefix: '123-bad!',
      useDouble: true,
      decimals: 3,
    });
    expect(emptyC).toContain('#ifndef S_123_BAD_LUT_H');
    expect(emptyC).toContain('static inline double s_123_bad_lut_interp(');
  });
});
