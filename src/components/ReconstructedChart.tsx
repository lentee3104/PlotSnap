import React, { useMemo, useState } from 'react';
import { formatNumber } from '../core/exporters';
import type { CalibrationConfig, DataSeries } from '../core/types';
import type { Translations } from '../i18n';

interface ReconstructedChartProps {
  t: Translations;
  seriesList: DataSeries[];
  calibration: CalibrationConfig;
}

export const ReconstructedChart: React.FC<ReconstructedChartProps> = ({
  t,
  seriesList,
  calibration,
}) => {
  const [hoverInfo, setHoverInfo] = useState<{
    sx: number;
    sy: number;
    x: number;
    y: number;
    seriesName: string;
    color: string;
  } | null>(null);

  const visibleSeries = useMemo(
    () =>
      seriesList
        .filter((s) => s.visible && s.points.length > 0)
        .map((s) => ({
          ...s,
          points: [...s.points].sort((a, b) => a.x - b.x),
        })),
    [seriesList]
  );

  const width = 304;
  const height = 196;
  const padL = 44;
  const padR = 14;
  const padT = 14;
  const padB = 30;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const chartData = useMemo(() => {
    const allPts = visibleSeries.flatMap((s) => s.points);
    if (allPts.length === 0) return null;

    const useLogX = calibration.xScale === 'log10' && allPts.every((p) => p.x > 0);
    const useLogY = calibration.yScale === 'log10' && allPts.every((p) => p.y > 0);

    const mapX = (x: number) => (useLogX ? Math.log10(x) : x);
    const mapY = (y: number) => (useLogY ? Math.log10(y) : y);

    let uMin = Infinity;
    let uMax = -Infinity;
    let wMin = Infinity;
    let wMax = -Infinity;

    for (const p of allPts) {
      const u = mapX(p.x);
      const w = mapY(p.y);
      if (u < uMin) uMin = u;
      if (u > uMax) uMax = u;
      if (w < wMin) wMin = w;
      if (w > wMax) wMax = w;
    }

    // Include calibrated bounds softly if finite and compatible
    if (calibration.x1.pixel && calibration.x2.pixel) {
      const cxs = [calibration.x1.value, calibration.x2.value];
      if (!useLogX || cxs.every((v) => v > 0)) {
        const cu = cxs.map(mapX);
        uMin = Math.min(uMin, ...cu);
        uMax = Math.max(uMax, ...cu);
      }
    }
    if (calibration.y1.pixel && calibration.y2.pixel) {
      const cys = [calibration.y1.value, calibration.y2.value];
      if (!useLogY || cys.every((v) => v > 0)) {
        const cw = cys.map(mapY);
        wMin = Math.min(wMin, ...cw);
        wMax = Math.max(wMax, ...cw);
      }
    }

    if (Math.abs(uMax - uMin) < 1e-12) {
      uMin -= 1;
      uMax += 1;
    }
    if (Math.abs(wMax - wMin) < 1e-12) {
      wMin -= 1;
      wMax += 1;
    }

    const toSvgX = (x: number) => padL + ((mapX(x) - uMin) / (uMax - uMin)) * plotW;
    const toSvgY = (y: number) => padT + plotH - ((mapY(y) - wMin) / (wMax - wMin)) * plotH;

    // Build ticks
    const xTicks: { pos: number; label: string }[] = [];
    if (useLogX) {
      const dStart = Math.floor(uMin);
      const dEnd = Math.ceil(uMax);
      for (let d = dStart; d <= dEnd; d++) {
        if (d >= uMin - 0.02 && d <= uMax + 0.02) {
          const val = Math.pow(10, d);
          xTicks.push({ pos: toSvgX(val), label: val >= 1 ? String(val) : val.toPrecision(1) });
        }
      }
    }
    if (xTicks.length < 2) {
      xTicks.length = 0;
      for (let i = 0; i <= 3; i++) {
        const u = uMin + (i / 3) * (uMax - uMin);
        const val = useLogX ? Math.pow(10, u) : u;
        xTicks.push({ pos: padL + (i / 3) * plotW, label: formatNumber(val, 2, 'auto') });
      }
    }

    const yTicks: { pos: number; label: string }[] = [];
    for (let i = 0; i <= 4; i++) {
      const w = wMin + (i / 4) * (wMax - wMin);
      const val = useLogY ? Math.pow(10, w) : w;
      yTicks.push({
        pos: padT + plotH - (i / 4) * plotH,
        label: formatNumber(val, 1, 'auto'),
      });
    }

    return { toSvgX, toSvgY, xTicks, yTicks };
  }, [visibleSeries, calibration, plotW, plotH]);

  if (!chartData) {
    return (
      <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-4 text-center text-[11px] text-slate-500">
        {t.extract.previewEmpty}
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-slate-800 bg-slate-950/90 p-2 relative">
      <div className="flex items-center justify-between mb-1 px-1">
        <span className="text-[11px] font-semibold text-slate-300">{t.extract.previewTitle}</span>
        {hoverInfo && (
          <span className="text-[10px] font-mono tabular-nums text-sky-300">
            ({formatNumber(hoverInfo.x, 3, 'auto')}, {formatNumber(hoverInfo.y, 2, 'auto')})
          </span>
        )}
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto block overflow-visible"
        onMouseLeave={() => setHoverInfo(null)}
      >
        {/* Gridlines */}
        {chartData.xTicks.map((tk, i) => (
          <g key={`xt-${i}`}>
            <line
              x1={tk.pos}
              y1={padT}
              x2={tk.pos}
              y2={padT + plotH}
              stroke="#1e293b"
              strokeWidth={1}
            />
            <text
              x={tk.pos}
              y={padT + plotH + 13}
              textAnchor="middle"
              className="fill-slate-400 text-[9px] font-mono"
            >
              {tk.label}
            </text>
          </g>
        ))}

        {chartData.yTicks.map((tk, i) => (
          <g key={`yt-${i}`}>
            <line
              x1={padL}
              y1={tk.pos}
              x2={padL + plotW}
              y2={tk.pos}
              stroke="#1e293b"
              strokeWidth={1}
            />
            <text
              x={padL - 5}
              y={tk.pos + 3}
              textAnchor="end"
              className="fill-slate-400 text-[9px] font-mono"
            >
              {tk.label}
            </text>
          </g>
        ))}

        {/* Plot Frame */}
        <rect
          x={padL}
          y={padT}
          width={plotW}
          height={plotH}
          fill="none"
          stroke="#334155"
          strokeWidth={1}
        />

        {/* Series Polylines & Interactive Hover Points */}
        {visibleSeries.map((series) => {
          const ptsStr = series.points
            .map((p) => `${chartData.toSvgX(p.x).toFixed(1)},${chartData.toSvgY(p.y).toFixed(1)}`)
            .join(' ');
          return (
            <g key={series.id}>
              <polyline
                fill="none"
                stroke={series.color}
                strokeWidth={1.8}
                strokeLinejoin="round"
                strokeLinecap="round"
                points={ptsStr}
              />
              {series.points.map((p) => {
                const sx = chartData.toSvgX(p.x);
                const sy = chartData.toSvgY(p.y);
                return (
                  <circle
                    key={p.id}
                    cx={sx}
                    cy={sy}
                    r={2.8}
                    fill="transparent"
                    className="cursor-crosshair"
                    onMouseEnter={() =>
                      setHoverInfo({
                        sx,
                        sy,
                        x: p.x,
                        y: p.y,
                        seriesName: series.name,
                        color: series.color,
                      })
                    }
                  />
                );
              })}
            </g>
          );
        })}

        {/* Hover highlight crosshair */}
        {hoverInfo && (
          <g pointerEvents="none">
            <line
              x1={hoverInfo.sx}
              y1={padT}
              x2={hoverInfo.sx}
              y2={padT + plotH}
              stroke="#38bdf8"
              strokeDasharray="2 2"
              strokeWidth={0.8}
              opacity={0.7}
            />
            <line
              x1={padL}
              y1={hoverInfo.sy}
              x2={padL + plotW}
              y2={hoverInfo.sy}
              stroke="#38bdf8"
              strokeDasharray="2 2"
              strokeWidth={0.8}
              opacity={0.7}
            />
            <circle
              cx={hoverInfo.sx}
              cy={hoverInfo.sy}
              r={3.5}
              fill={hoverInfo.color}
              stroke="#f8fafc"
              strokeWidth={1.2}
            />
          </g>
        )}

        {/* Axis labels */}
        <text
          x={padL + plotW / 2}
          y={height - 3}
          textAnchor="middle"
          className="fill-slate-400 text-[9px]"
        >
          {calibration.xLabel || 'X'}
        </text>
      </svg>
    </div>
  );
};
