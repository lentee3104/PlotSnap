import { hexToRgb } from './colorSpace';
import type {
  CalibrationConfig,
  CalibrationModel,
  CLutExportOptions,
  CsvExportOptions,
  DataSeries,
  ImageMetadata,
  MatlabExportOptions,
  NumberNotation,
  PythonExportOptions,
} from './types';

export function formatNumber(
  value: number,
  decimals: number,
  notation: NumberNotation = 'auto'
): string {
  if (!Number.isFinite(value)) return 'NaN';
  const d = Math.max(0, Math.min(12, Math.round(decimals)));
  if (notation === 'scientific') {
    return value.toExponential(d);
  }
  if (notation === 'fixed') {
    return value.toFixed(d);
  }
  const abs = Math.abs(value);
  if (abs !== 0 && (abs < 1e-3 || abs >= 1e6)) {
    return value.toExponential(d);
  }
  return value.toFixed(d);
}

function escapeCsvCell(text: string): string {
  if (/[",\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

function sanitizeIdentifier(name: string, fallback: string): string {
  const ascii = name
    .normalize('NFKD')
    .replace(/[^\x20-\x7E]/g, '_')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .toLowerCase();
  if (!ascii) return fallback;
  return /^[0-9]/.test(ascii) ? `s_${ascii}` : ascii;
}

function interpolateY(points: { x: number; y: number }[], targetX: number, useLogX: boolean): number | null {
  if (points.length === 0) return null;
  const first = points[0]!;
  const last = points[points.length - 1]!;
  if (targetX < first.x - 1e-12 || targetX > last.x + 1e-12) return null;
  if (points.length === 1) return first.y;
  if (targetX <= first.x) return first.y;
  if (targetX >= last.x) return last.y;

  let lo = 0;
  let hi = points.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (points[mid]!.x <= targetX) lo = mid;
    else hi = mid;
  }
  const p0 = points[lo]!;
  const p1 = points[hi]!;
  if (useLogX && p0.x > 0 && p1.x > 0 && targetX > 0) {
    const u0 = Math.log10(p0.x);
    const u1 = Math.log10(p1.x);
    const span = u1 - u0;
    if (Math.abs(span) < 1e-15) return 0.5 * (p0.y + p1.y);
    const t = (Math.log10(targetX) - u0) / span;
    return p0.y + t * (p1.y - p0.y);
  }
  const span = p1.x - p0.x;
  if (Math.abs(span) < 1e-15) return 0.5 * (p0.y + p1.y);
  const t = (targetX - p0.x) / span;
  return p0.y + t * (p1.y - p0.y);
}

function getSortedVisibleSeries(seriesList: DataSeries[]): DataSeries[] {
  return seriesList
    .filter((s) => s.visible && s.points.length > 0)
    .map((s) => ({
      ...s,
      points: [...s.points].sort((a, b) => a.x - b.x),
    }));
}

/**
 * Export visible series to CSV (supports separate paired columns or aligned shared X grid).
 */
export function exportToCsv(
  seriesList: DataSeries[],
  calibration: CalibrationConfig,
  options: CsvExportOptions
): string {
  const active = getSortedVisibleSeries(seriesList);
  if (active.length === 0) {
    return `${escapeCsvCell(calibration.xLabel || 'X')},${escapeCsvCell(calibration.yLabel || 'Y')}\n`;
  }

  const fmt = (v: number) => formatNumber(v, options.decimals, options.notation);

  if (options.layout === 'separate') {
    const headers: string[] = [];
    for (const s of active) {
      headers.push(escapeCsvCell(`${s.name} (${calibration.xLabel || 'X'})`));
      headers.push(escapeCsvCell(`${s.name} (${calibration.yLabel || 'Y'})`));
    }
    const maxLen = Math.max(...active.map((s) => s.points.length));
    const lines: string[] = [headers.join(',')];
    for (let i = 0; i < maxLen; i++) {
      const row: string[] = [];
      for (const s of active) {
        const pt = s.points[i];
        if (pt) {
          row.push(fmt(pt.x), fmt(pt.y));
        } else {
          row.push('', '');
        }
      }
      lines.push(row.join(','));
    }
    return lines.join('\n') + '\n';
  }

  // Aligned shared X grid across all visible series
  const allX: number[] = [];
  for (const s of active) {
    for (const p of s.points) allX.push(p.x);
  }
  allX.sort((a, b) => a - b);

  const uniqueX: number[] = [];
  for (const x of allX) {
    const prev = uniqueX[uniqueX.length - 1];
    if (prev === undefined || Math.abs(x - prev) > Math.max(1e-12, Math.abs(prev) * 1e-7)) {
      uniqueX.push(x);
    }
  }

  const useLogX = calibration.xScale === 'log10';
  const headers = [
    escapeCsvCell(calibration.xLabel || 'X'),
    ...active.map((s) => escapeCsvCell(`${s.name} (${calibration.yLabel || 'Y'})`)),
  ];
  const lines = [headers.join(',')];

  for (const x of uniqueX) {
    const row = [fmt(x)];
    for (const s of active) {
      const y = interpolateY(s.points, x, useLogX);
      row.push(y === null ? '' : fmt(y));
    }
    lines.push(row.join(','));
  }

  return lines.join('\n') + '\n';
}

/**
 * Export complete structured JSON including calibration anchors, diagnostics, and series.
 */
export function exportToJson(
  seriesList: DataSeries[],
  calibrationConfig: CalibrationConfig,
  calibrationModel: CalibrationModel | null,
  imageMeta: ImageMetadata | null
): string {
  const payload = {
    schemaVersion: '1.0',
    generator: 'PlotSnap',
    exportedAt: new Date().toISOString(),
    image: imageMeta,
    calibration: {
      title: calibrationConfig.title,
      xLabel: calibrationConfig.xLabel,
      yLabel: calibrationConfig.yLabel,
      xScale: calibrationConfig.xScale,
      yScale: calibrationConfig.yScale,
      anchors: {
        x1: calibrationConfig.x1,
        x2: calibrationConfig.x2,
        y1: calibrationConfig.y1,
        y2: calibrationConfig.y2,
      },
      diagnostics: calibrationModel?.diagnostics ?? null,
    },
    series: seriesList
      .filter((s) => s.visible)
      .map((s) => ({
        id: s.id,
        name: s.name,
        color: s.color,
        pointCount: s.points.length,
        points: [...s.points]
          .sort((a, b) => a.x - b.x)
          .map((p) => ({
            x: p.x,
            y: p.y,
            px: Number(p.px.toFixed(2)),
            py: Number(p.py.toFixed(2)),
          })),
      })),
  };
  return JSON.stringify(payload, null, 2) + '\n';
}

function formatPyArray(values: number[], decimals: number): string {
  const formatted = values.map((v) => formatNumber(v, decimals, 'auto'));
  const chunks: string[] = [];
  for (let i = 0; i < formatted.length; i += 8) {
    chunks.push('    ' + formatted.slice(i, i + 8).join(', '));
  }
  return `np.array([\n${chunks.join(',\n')}\n], dtype=float)`;
}

function escapePyStr(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

/**
 * Generate a self-contained publication-grade Python (matplotlib) re-plotting script.
 */
export function exportToPython(
  seriesList: DataSeries[],
  calibration: CalibrationConfig,
  options: PythonExportOptions
): string {
  const active = getSortedVisibleSeries(seriesList);
  const templateHeader =
    options.template === 'ieee'
      ? 'IEEE Single-Column Publication Style'
      : options.template === 'nature'
        ? 'Nature Minimalist Publication Style'
        : 'Hardware Datasheet Engineering Style';

  const lines: string[] = [
    `# Generated by PlotSnap — ${templateHeader}`,
    `# Local-first scientific & engineering plot digitization`,
    `import numpy as np`,
    `import matplotlib.pyplot as plt`,
    ``,
  ];

  if (options.template === 'ieee') {
    lines.push(
      `plt.rcParams.update({`,
      `    "font.family": "serif",`,
      `    "font.serif": ["Times New Roman", "DejaVu Serif"],`,
      `    "font.size": 8.5,`,
      `    "axes.labelsize": 9,`,
      `    "axes.titlesize": 9.5,`,
      `    "legend.fontsize": 7.5,`,
      `    "xtick.labelsize": 8,`,
      `    "ytick.labelsize": 8,`,
      `    "xtick.direction": "in",`,
      `    "ytick.direction": "in",`,
      `    "axes.linewidth": 0.8,`,
      `    "lines.linewidth": 1.35,`,
      `})`,
      ``,
      `fig, ax = plt.subplots(figsize=(3.5, 2.45), dpi=300)`
    );
  } else if (options.template === 'nature') {
    lines.push(
      `plt.rcParams.update({`,
      `    "font.family": "sans-serif",`,
      `    "font.sans-serif": ["Arial", "Helvetica", "DejaVu Sans"],`,
      `    "font.size": 8,`,
      `    "axes.labelsize": 8.5,`,
      `    "axes.titlesize": 9,`,
      `    "legend.fontsize": 7.5,`,
      `    "xtick.labelsize": 7.5,`,
      `    "ytick.labelsize": 7.5,`,
      `    "axes.spines.top": False,`,
      `    "axes.spines.right": False,`,
      `    "axes.linewidth": 0.75,`,
      `    "lines.linewidth": 1.5,`,
      `})`,
      ``,
      `fig, ax = plt.subplots(figsize=(3.6, 2.55), dpi=300)`
    );
  } else {
    lines.push(
      `plt.rcParams.update({`,
      `    "font.family": "sans-serif",`,
      `    "font.sans-serif": ["Inter", "Arial", "DejaVu Sans"],`,
      `    "font.size": 9.5,`,
      `    "axes.labelsize": 10.5,`,
      `    "axes.titlesize": 11.5,`,
      `    "legend.fontsize": 9,`,
      `    "axes.linewidth": 1.1,`,
      `    "lines.linewidth": 2.0,`,
      `})`,
      ``,
      `fig, ax = plt.subplots(figsize=(6.4, 4.2), dpi=300)`
    );
  }

  lines.push('');

  if (active.length === 0) {
    lines.push(`# No extracted points yet — digitize at least one series in PlotSnap.`);
  } else {
    const usedIds = new Set<string>();
    active.forEach((series, idx) => {
      let varName = sanitizeIdentifier(series.name, `series_${idx + 1}`);
      while (usedIds.has(varName)) {
        varName = `${varName}_${idx + 1}`;
      }
      usedIds.add(varName);

      lines.push(
        `${varName}_x = ${formatPyArray(series.points.map((p) => p.x), options.decimals)}`,
        `${varName}_y = ${formatPyArray(series.points.map((p) => p.y), options.decimals)}`,
        `ax.plot(${varName}_x, ${varName}_y, color="${series.color}", label="${escapePyStr(series.name)}")`,
        ``
      );
    });
  }

  if (calibration.xScale === 'log10') {
    lines.push(`ax.set_xscale("log")`);
  }
  if (calibration.yScale === 'log10') {
    lines.push(`ax.set_yscale("log")`);
  }

  lines.push(
    `ax.set_xlabel("${escapePyStr(calibration.xLabel || 'X')}")`,
    `ax.set_ylabel("${escapePyStr(calibration.yLabel || 'Y')}")`
  );
  if (calibration.title.trim()) {
    lines.push(`ax.set_title("${escapePyStr(calibration.title.trim())}")`);
  }

  if (options.template === 'ieee') {
    lines.push(
      `ax.minorticks_on()`,
      `ax.grid(True, which="major", linestyle="--", linewidth=0.5, alpha=0.55)`,
      `ax.grid(True, which="minor", linestyle=":", linewidth=0.35, alpha=0.35)`
    );
  } else if (options.template === 'nature') {
    lines.push(`ax.grid(True, which="major", axis="y", linestyle="-", linewidth=0.4, alpha=0.3)`);
  } else {
    lines.push(
      `ax.minorticks_on()`,
      `ax.grid(True, which="major", color="#94a3b8", linestyle="-", linewidth=0.75, alpha=0.65)`,
      `ax.grid(True, which="minor", color="#cbd5e1", linestyle="-", linewidth=0.45, alpha=0.55)`
    );
  }

  if (active.length > 0) {
    const legendOpts =
      options.template === 'nature'
        ? 'frameon=False, loc="best"'
        : 'frameon=True, framealpha=0.92, edgecolor="#cbd5e1", loc="best"';
    lines.push(`ax.legend(${legendOpts})`);
  }

  lines.push(`fig.tight_layout()`);
  if (options.savePdfSvg) {
    lines.push(
      `fig.savefig("plotsnap_figure.pdf", dpi=300, bbox_inches="tight")`,
      `fig.savefig("plotsnap_figure.svg", dpi=300, bbox_inches="tight")`,
      `fig.savefig("plotsnap_figure.png", dpi=300, bbox_inches="tight")`
    );
  }
  lines.push(`plt.show()`);

  return lines.join('\n') + '\n';
}

export function getMatlabPlotCommand(xScale: CalibrationConfig['xScale'], yScale: CalibrationConfig['yScale']): 'plot' | 'semilogx' | 'semilogy' | 'loglog' {
  if (xScale === 'log10' && yScale === 'log10') return 'loglog';
  if (xScale === 'log10') return 'semilogx';
  if (yScale === 'log10') return 'semilogy';
  return 'plot';
}

function escapeMatlabStr(s: string): string {
  return s.replace(/'/g, "''");
}

/**
 * Generate a clean MATLAB reproduction script with automatic plot/semilogx/semilogy/loglog selection.
 */
export function exportToMatlab(
  seriesList: DataSeries[],
  calibration: CalibrationConfig,
  options: MatlabExportOptions
): string {
  const active = getSortedVisibleSeries(seriesList);
  const plotCmd = getMatlabPlotCommand(calibration.xScale, calibration.yScale);

  const lines: string[] = [
    `% Generated by PlotSnap — MATLAB Reproduction Script`,
    `% Axes: X=${calibration.xScale}, Y=${calibration.yScale} (using ${plotCmd})`,
    `clear; clc;`,
    ``,
    `figure('Color', 'w', 'Position', [100, 100, 760, 500]);`,
    `hold on;`,
    ``,
  ];

  if (active.length === 0) {
    lines.push(`% No extracted points yet — digitize at least one series in PlotSnap.`);
  } else {
    const usedIds = new Set<string>();
    active.forEach((series, idx) => {
      let varName = sanitizeIdentifier(series.name, `series_${idx + 1}`);
      while (usedIds.has(varName)) varName = `${varName}_${idx + 1}`;
      usedIds.add(varName);

      const xStr = series.points.map((p) => formatNumber(p.x, options.decimals, 'auto')).join(', ');
      const yStr = series.points.map((p) => formatNumber(p.y, options.decimals, 'auto')).join(', ');
      const [r, g, b] = hexToRgb(series.color);
      const rgbNorm = `[${(r / 255).toFixed(3)}, ${(g / 255).toFixed(3)}, ${(b / 255).toFixed(3)}]`;

      lines.push(
        `% Series ${idx + 1}: ${series.name}`,
        `${varName}_x = [${xStr}];`,
        `${varName}_y = [${yStr}];`,
        `${plotCmd}(${varName}_x, ${varName}_y, 'LineWidth', 1.8, 'Color', ${rgbNorm}, 'DisplayName', '${escapeMatlabStr(series.name)}');`,
        ``
      );
    });
  }

  lines.push(
    `hold off;`,
    `grid on;`,
    `grid minor;`,
    `box on;`,
    `xlabel('${escapeMatlabStr(calibration.xLabel || 'X')}', 'FontSize', 11);`,
    `ylabel('${escapeMatlabStr(calibration.yLabel || 'Y')}', 'FontSize', 11);`
  );
  if (calibration.title.trim()) {
    lines.push(`title('${escapeMatlabStr(calibration.title.trim())}', 'FontSize', 12);`);
  }
  if (active.length > 0) {
    lines.push(`legend('Location', 'best');`);
  }
  lines.push(`set(gca, 'FontSize', 10, 'LineWidth', 0.9);`);
  if (options.exportVectorPdf) {
    lines.push(`exportgraphics(gcf, 'plotsnap_figure.pdf', 'ContentType', 'vector');`);
  }

  return lines.join('\n') + '\n';
}

function formatCValues(values: number[], decimals: number, useDouble: boolean): string {
  const suffix = useDouble ? '' : 'f';
  const items = values.map((v) => {
    let str = formatNumber(v, decimals, 'auto');
    if (!str.includes('.') && !str.includes('e') && !str.includes('E')) {
      str += '.0';
    }
    return `${str}${suffix}`;
  });
  const rows: string[] = [];
  for (let i = 0; i < items.length; i += 6) {
    rows.push('    ' + items.slice(i, i + 6).join(', '));
  }
  return rows.join(',\n');
}

function sanitizeCComment(s: string): string {
  return s.replace(/\*\//g, '* /').replace(/[\r\n]+/g, ' ');
}

/**
 * Generate embedded C99 lookup tables (const float[] + clamped binary-search linear interpolation).
 */
export function exportToCLut(
  seriesList: DataSeries[],
  calibration: CalibrationConfig,
  options: CLutExportOptions
): string {
  const active = getSortedVisibleSeries(seriesList);
  const cType = options.useDouble ? 'double' : 'float';
  const prefixRaw = sanitizeIdentifier(options.prefix || 'plotsnap', 'plotsnap');
  const guardMacro = `${prefixRaw.toUpperCase()}_LUT_H`;

  const lines: string[] = [
    `/*`,
    ` * Generated by PlotSnap — Embedded C Lookup Table (LUT)`,
    ` * X-Axis: ${sanitizeCComment(calibration.xLabel || 'X')} (${calibration.xScale})`,
    ` * Y-Axis: ${sanitizeCComment(calibration.yLabel || 'Y')} (${calibration.yScale})`,
    ` * Note: Arrays are sorted strictly ascending in X for O(log N) binary-search interpolation.`,
    ` */`,
    `#ifndef ${guardMacro}`,
    `#define ${guardMacro}`,
    ``,
    `#include <stddef.h>`,
    ``,
    `/**`,
    ` * Piecewise linear interpolation over a monotonically increasing lookup table.`,
    ` * Out-of-range inputs are safely clamped to the table endpoints.`,
    ` */`,
    `static inline ${cType} ${prefixRaw}_lut_interp(`,
    `    const ${cType} *x_lut,`,
    `    const ${cType} *y_lut,`,
    `    size_t len,`,
    `    ${cType} x`,
    `) {`,
    `    if (len == 0U || x_lut == NULL || y_lut == NULL) {`,
    `        return (${cType})0.0;`,
    `    }`,
    `    if (len == 1U || x <= x_lut[0]) {`,
    `        return y_lut[0];`,
    `    }`,
    `    if (x >= x_lut[len - 1U]) {`,
    `        return y_lut[len - 1U];`,
    `    }`,
    `    size_t lo = 0U;`,
    `    size_t hi = len - 1U;`,
    `    while ((hi - lo) > 1U) {`,
    `        size_t mid = lo + ((hi - lo) >> 1U);`,
    `        if (x_lut[mid] <= x) {`,
    `            lo = mid;`,
    `        } else {`,
    `            hi = mid;`,
    `        }`,
    `    }`,
    `    const ${cType} dx = x_lut[hi] - x_lut[lo];`,
    `    if (dx <= (${cType})0.0) {`,
    `        return y_lut[lo];`,
    `    }`,
    `    const ${cType} t = (x - x_lut[lo]) / dx;`,
    `    return y_lut[lo] + t * (y_lut[hi] - y_lut[lo]);`,
    `}`,
    ``,
  ];

  if (active.length === 0) {
    lines.push(`/* No visible extracted series available yet. */`, ``);
  } else {
    const usedIds = new Set<string>();
    active.forEach((series, idx) => {
      let sym = sanitizeIdentifier(series.name, `series_${idx + 1}`);
      while (usedIds.has(sym)) sym = `${sym}_${idx + 1}`;
      usedIds.add(sym);

      // Deduplicate identical X values so x_lut is strictly ascending
      const deduped: { x: number; y: number }[] = [];
      for (const p of series.points) {
        const last = deduped[deduped.length - 1];
        if (last && Math.abs(p.x - last.x) < 1e-12) {
          last.y = 0.5 * (last.y + p.y);
        } else {
          deduped.push({ x: p.x, y: p.y });
        }
      }

      const fullSym = `${prefixRaw}_${sym}`;
      const lenMacro = `${fullSym.toUpperCase()}_LEN`;

      lines.push(
        `/* Series: ${sanitizeCComment(series.name)} (${deduped.length} samples) */`,
        `#define ${lenMacro} (${deduped.length}U)`,
        ``,
        `static const ${cType} ${fullSym}_x_lut[${lenMacro}] = {`,
        formatCValues(deduped.map((p) => p.x), options.decimals, options.useDouble),
        `};`,
        ``,
        `static const ${cType} ${fullSym}_y_lut[${lenMacro}] = {`,
        formatCValues(deduped.map((p) => p.y), options.decimals, options.useDouble),
        `};`,
        ``,
        `static inline ${cType} ${fullSym}_eval(${cType} x) {`,
        `    return ${prefixRaw}_lut_interp(${fullSym}_x_lut, ${fullSym}_y_lut, ${lenMacro}, x);`,
        `}`,
        ``
      );
    });
  }

  lines.push(`#endif /* ${guardMacro} */`);
  return lines.join('\n') + '\n';
}
