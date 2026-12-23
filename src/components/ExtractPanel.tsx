import React from 'react';
import {
  Pipette,
  RefreshCw,
  SquareDashed,
  Eraser,
  Sliders,
} from 'lucide-react';
import { labChroma, rgbToHex, rgbToLab } from '../core/colorSpace';
import type {
  CalibrationConfig,
  DataSeries,
  ExtractionParams,
  ResampleMode,
  ROI,
} from '../core/types';
import { fmtTemplate, type Translations } from '../i18n';
import { ReconstructedChart } from './ReconstructedChart';

interface ExtractPanelProps {
  t: Translations;
  activeSeries: DataSeries;
  seriesList: DataSeries[];
  calibrationConfig: CalibrationConfig;
  isCalibrated: boolean;
  params: ExtractionParams;
  onChangeParams: (next: ExtractionParams) => void;
  roi: ROI | null;
  onFitRoiToAxes: () => void;
  onClearRoi: () => void;
  hasMask: boolean;
  onClearMask: () => void;
  brushRadius: number;
  onChangeBrushRadius: (r: number) => void;
  onStartEyedropper: () => void;
  onReExtractActive: () => void;
  lastMatchedPx: number | null;
}

export const ExtractPanel: React.FC<ExtractPanelProps> = ({
  t,
  activeSeries,
  seriesList,
  calibrationConfig,
  isCalibrated,
  params,
  onChangeParams,
  roi,
  onFitRoiToAxes,
  onClearRoi,
  hasMask,
  onClearMask,
  brushRadius,
  onChangeBrushRadius,
  onStartEyedropper,
  onReExtractActive,
  lastMatchedPx,
}) => {
  const targetRgb = activeSeries.targetRgb;
  const targetLab = targetRgb ? rgbToLab(targetRgb[0], targetRgb[1], targetRgb[2]) : null;
  const targetChroma = targetLab ? labChroma(targetLab) : null;

  return (
    <div className="space-y-3.5 text-xs">
      {/* Target CIELAB Color Card */}
      <div className="rounded-lg border border-slate-800/90 bg-slate-900/50 p-2.5 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold text-slate-300">
            {t.extract.targetColor}
          </span>
          <span className="text-[10px] font-mono text-sky-300 truncate max-w-[115px]">
            {activeSeries.name}
          </span>
        </div>

        {targetRgb && targetLab ? (
          <div className="flex items-center gap-2.5 bg-slate-950/70 rounded-md p-2 border border-slate-800">
            <div
              className="w-8 h-8 rounded-md shrink-0 ring-1 ring-white/25"
              style={{ backgroundColor: rgbToHex(targetRgb) }}
            />
            <div className="min-w-0 flex-1 font-mono text-[10px] space-y-0.5 tabular-nums">
              <div className="flex items-center justify-between text-slate-200">
                <span>{rgbToHex(targetRgb).toUpperCase()}</span>
                <span className="text-slate-400">
                  RGB({targetRgb[0]}, {targetRgb[1]}, {targetRgb[2]})
                </span>
              </div>
              <div className="text-slate-400">
                L*{targetLab[0].toFixed(1)} a*{targetLab[1].toFixed(1)} b*{targetLab[2].toFixed(1)}{' '}
                <span className="text-sky-300">
                  {t.extract.chromaLabel}={targetChroma?.toFixed(1)}
                </span>
              </div>
            </div>
          </div>
        ) : (
          <p className="text-[11px] text-slate-400 leading-relaxed">{t.extract.noColorPicked}</p>
        )}

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            data-testid="pick-color-cta"
            onClick={onStartEyedropper}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md bg-sky-500/20 hover:bg-sky-500/30 text-sky-200 border border-sky-400/45 font-medium transition-colors cursor-pointer"
          >
            <Pipette className="w-3.5 h-3.5 text-sky-400" />
            <span>{t.extract.pickCurveCta}</span>
          </button>
          {targetRgb && (
            <button
              type="button"
              onClick={onReExtractActive}
              title={t.actions.reExtract}
              className="p-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {lastMatchedPx !== null && activeSeries.points.length > 0 && (
          <div className="text-[10px] font-mono tabular-nums text-emerald-300/90">
            {fmtTemplate(t.extract.statsMatched, {
              matched: lastMatchedPx,
              count: activeSeries.points.length,
            })}
          </div>
        )}
      </div>

      {/* Extraction Algorithm Parameters */}
      <div className="rounded-lg border border-slate-800/90 bg-slate-900/40 p-2.5 space-y-3">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-300">
          <Sliders className="w-3.5 h-3.5 text-sky-400" />
          <span>CIELAB & Ridge Tracking</span>
        </div>

        {/* Delta E Tolerance */}
        <div>
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] text-slate-300">{t.extract.deltaE}</span>
            <span className="font-mono tabular-nums text-[11px] text-sky-300 font-semibold">
              ΔE ≤ {params.deltaETolerance}
            </span>
          </div>
          <input
            type="range"
            min={3}
            max={55}
            step={1}
            value={params.deltaETolerance}
            onChange={(e) =>
              onChangeParams({ ...params, deltaETolerance: Number(e.target.value) })
            }
            className="w-full h-1.5 bg-slate-800 rounded-lg cursor-pointer"
          />
          <p className="text-[10px] text-slate-500 mt-0.5">{t.extract.deltaEHint}</p>
        </div>

        {/* Gridline Suppression */}
        <label className="flex items-start justify-between gap-2 cursor-pointer">
          <div>
            <div className="text-[11px] text-slate-200 font-medium">{t.extract.suppressGrid}</div>
            <div className="text-[10px] text-slate-500">{t.extract.suppressGridHint}</div>
          </div>
          <input
            type="checkbox"
            checked={params.suppressGridlines}
            onChange={(e) =>
              onChangeParams({ ...params, suppressGridlines: e.target.checked })
            }
            className="mt-0.5 rounded border-slate-600 bg-slate-900 accent-sky-400 cursor-pointer"
          />
        </label>

        {/* Jump Filter Strength */}
        <div>
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] text-slate-300">{t.extract.jumpFilter}</span>
            <span className="font-mono tabular-nums text-[11px] text-slate-200">
              {params.jumpFilterStrength === 0
                ? t.extract.off
                : `${params.jumpFilterStrength.toFixed(1)}×`}
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={2.5}
            step={0.1}
            value={params.jumpFilterStrength}
            onChange={(e) =>
              onChangeParams({ ...params, jumpFilterStrength: Number(e.target.value) })
            }
            className="w-full h-1.5 bg-slate-800 rounded-lg cursor-pointer"
          />
        </div>

        {/* Gaussian Smoothing */}
        <div>
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] text-slate-300">{t.extract.smoothing}</span>
            <span className="font-mono text-[10px] text-slate-400">
              {params.smoothingWindow === 0 ? t.extract.off : `${params.smoothingWindow} px`}
            </span>
          </div>
          <div className="grid grid-cols-5 gap-1">
            {[0, 3, 5, 7, 9].map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => onChangeParams({ ...params, smoothingWindow: w })}
                className={`py-1 rounded text-[10px] font-mono transition-colors cursor-pointer border ${
                  params.smoothingWindow === w
                    ? 'bg-sky-500/20 text-sky-200 border-sky-400/50'
                    : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
                }`}
              >
                {w === 0 ? t.extract.off : `${w}`}
              </button>
            ))}
          </div>
        </div>

        {/* Resampling Grid Mode & Count */}
        <div className="space-y-2 pt-1 border-t border-slate-800/80">
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-slate-300">{t.extract.resampleMode}</span>
          </div>
          <div className="grid grid-cols-3 gap-1">
            {(
              [
                ['none', t.extract.resampleNone],
                ['linear', t.extract.resampleLinear],
                ['log10', t.extract.resampleLog10],
              ] as [ResampleMode, string][]
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                data-testid={`resample-${mode}`}
                onClick={() => onChangeParams({ ...params, resampleMode: mode })}
                className={`py-1 rounded text-[11px] font-medium transition-colors cursor-pointer border ${
                  params.resampleMode === mode
                    ? 'bg-sky-500/20 text-sky-200 border-sky-400/50'
                    : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {params.resampleMode !== 'none' && (
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-[11px] text-slate-400">{t.extract.resampleCount}</span>
                <span className="font-mono tabular-nums text-[11px] text-sky-300">
                  {params.resampleCount}
                </span>
              </div>
              <input
                type="range"
                min={10}
                max={250}
                step={5}
                value={params.resampleCount}
                onChange={(e) =>
                  onChangeParams({ ...params, resampleCount: Number(e.target.value) })
                }
                className="w-full h-1.5 bg-slate-800 rounded-lg cursor-pointer"
              />
              {params.resampleMode === 'log10' && (
                <p className="text-[10px] text-slate-500 mt-0.5">{t.extract.logResampleNote}</p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ROI & Exclusion Mask Management */}
      <div className="rounded-lg border border-slate-800/90 bg-slate-900/40 p-2.5 space-y-2">
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-slate-300 font-medium flex items-center gap-1.5">
            <SquareDashed className="w-3.5 h-3.5 text-cyan-400" />
            {t.extract.roiStatus}
          </span>
          <span className="font-mono tabular-nums text-[10px] text-slate-400">
            {roi
              ? `${Math.round(roi.width)}×${Math.round(roi.height)} @ (${Math.round(roi.x)},${Math.round(roi.y)})`
              : t.extract.roiFull}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={!isCalibrated}
            onClick={onFitRoiToAxes}
            data-testid="fit-roi-axes-btn"
            className="flex-1 py-1 px-2 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-35 text-slate-200 border border-slate-700 text-[11px] cursor-pointer"
          >
            {t.actions.fitRoiToAxes}
          </button>
          <button
            type="button"
            disabled={!roi}
            onClick={onClearRoi}
            className="py-1 px-2 rounded bg-slate-900 hover:bg-slate-800 disabled:opacity-35 text-slate-300 border border-slate-800 text-[11px] cursor-pointer"
          >
            {t.actions.clearRoi}
          </button>
        </div>

        <div className="pt-1.5 border-t border-slate-800/80 space-y-1.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-slate-400">{t.extract.brushSize}</span>
            <span className="font-mono tabular-nums text-slate-300">{brushRadius} px</span>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="range"
              min={4}
              max={42}
              step={2}
              value={brushRadius}
              onChange={(e) => onChangeBrushRadius(Number(e.target.value))}
              className="flex-1 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
            />
            <button
              type="button"
              disabled={!hasMask}
              onClick={onClearMask}
              className="inline-flex items-center gap-1 py-1 px-2 rounded bg-rose-500/15 hover:bg-rose-500/25 disabled:opacity-35 text-rose-200 border border-rose-500/30 text-[10px] cursor-pointer"
            >
              <Eraser className="w-3 h-3" />
              <span>{t.actions.clearMask}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Live Reconstructed Plot Preview */}
      <ReconstructedChart
        t={t}
        seriesList={seriesList}
        calibration={calibrationConfig}
      />
    </div>
  );
};
