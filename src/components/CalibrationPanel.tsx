import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Compass,
  Crosshair,
  RotateCcw,
  Wand2,
} from 'lucide-react';
import type {
  AnchorId,
  AxisScale,
  CalibrationConfig,
  CalibrationResult,
} from '../core/types';
import type { Translations } from '../i18n';

interface CalibrationPanelProps {
  t: Translations;
  config: CalibrationConfig;
  result: CalibrationResult;
  selectedAnchor: AnchorId;
  onSelectAnchor: (id: AnchorId) => void;
  onChangeConfig: (next: CalibrationConfig) => void;
  onResetAnchors: () => void;
  canAutoSnapSample: boolean;
  onAutoSnapSample: () => void;
}

const AnchorValueInput: React.FC<{
  value: number;
  isInvalid: boolean;
  testId: string;
  onCommit: (val: number) => void;
}> = ({ value, isInvalid, testId, onCommit }) => {
  const [text, setText] = useState(String(value));

  useEffect(() => {
    const parsed = Number(text);
    if (Number.isNaN(parsed) || parsed !== value) {
      setText(String(value));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return (
    <input
      type="text"
      inputMode="decimal"
      data-testid={testId}
      value={text}
      onChange={(e) => {
        const nextStr = e.target.value;
        setText(nextStr);
        const trimmed = nextStr.trim();
        if (trimmed !== '' && trimmed !== '-' && trimmed !== '.' && trimmed !== '-.') {
          const parsed = Number(trimmed);
          if (Number.isFinite(parsed)) {
            onCommit(parsed);
          }
        }
      }}
      onBlur={() => {
        const parsed = Number(text.trim());
        if (Number.isFinite(parsed)) {
          onCommit(parsed);
          setText(String(parsed));
        } else {
          setText(String(value));
        }
      }}
      className={`w-20 px-2 py-1 rounded text-xs font-mono tabular-nums bg-slate-950 border focus:outline-none ${
        isInvalid
          ? 'border-rose-500 text-rose-200 focus:border-rose-400'
          : 'border-slate-700/80 text-slate-100 focus:border-sky-400'
      }`}
    />
  );
};

export const CalibrationPanel: React.FC<CalibrationPanelProps> = ({
  t,
  config,
  result,
  selectedAnchor,
  onSelectAnchor,
  onChangeConfig,
  onResetAnchors,
  canAutoSnapSample,
  onAutoSnapSample,
}) => {
  const setAxisScale = (axis: 'xScale' | 'yScale', scale: AxisScale) => {
    onChangeConfig({ ...config, [axis]: scale });
  };

  const setAnchorValue = (id: AnchorId, val: number) => {
    onChangeConfig({
      ...config,
      [id]: { ...config[id], value: val },
    });
  };

  const renderAnchorRow = (id: AnchorId, label: string, accent: 'sky' | 'emerald', isLog: boolean) => {
    const anchor = config[id];
    const active = selectedAnchor === id;
    const valueInvalid = !Number.isFinite(anchor.value) || (isLog && anchor.value <= 0);

    return (
      <div
        key={id}
        onClick={() => onSelectAnchor(id)}
        className={`flex items-center justify-between gap-2 px-2 py-1.5 rounded-md border transition-all cursor-pointer ${
          active
            ? accent === 'sky'
              ? 'bg-sky-500/12 border-sky-400/60'
              : 'bg-emerald-500/12 border-emerald-400/60'
            : 'bg-slate-900/50 border-slate-800 hover:border-slate-700'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`px-1.5 py-0.5 rounded font-mono text-[11px] font-bold ${
              accent === 'sky'
                ? 'bg-sky-500/20 text-sky-300 border border-sky-400/30'
                : 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
            }`}
          >
            {label}
          </span>
          <span className="text-[10px] font-mono tabular-nums text-slate-400 truncate">
            {anchor.pixel
              ? `(${anchor.pixel.x.toFixed(1)}, ${anchor.pixel.y.toFixed(1)})`
              : t.calibration.anchorNotSet}
          </span>
        </div>

        <div onClick={(e) => e.stopPropagation()}>
          <AnchorValueInput
            value={anchor.value}
            isInvalid={valueInvalid}
            testId={`anchor-val-${id}`}
            onCommit={(val) => setAnchorValue(id, val)}
          />
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-3.5 text-xs">
      {/* Quick Actions */}
      <div className="flex items-center gap-1.5">
        {canAutoSnapSample && (
          <button
            type="button"
            data-testid="auto-snap-anchors-btn"
            onClick={onAutoSnapSample}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md bg-sky-500/15 hover:bg-sky-500/25 text-sky-200 border border-sky-400/40 font-medium transition-colors cursor-pointer"
          >
            <Wand2 className="w-3.5 h-3.5 text-sky-400" />
            <span>{t.actions.autoCalibrateSample}</span>
          </button>
        )}
        <button
          type="button"
          onClick={onResetAnchors}
          className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-md bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700/80 transition-colors cursor-pointer"
          title={t.actions.reset}
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>{t.actions.reset}</span>
        </button>
      </div>

      {/* Figure Title */}
      <div>
        <label className="block text-[11px] font-medium text-slate-400 mb-1">
          {t.calibration.plotTitle}
        </label>
        <input
          type="text"
          value={config.title}
          onChange={(e) => onChangeConfig({ ...config, title: e.target.value })}
          className="w-full px-2.5 py-1.5 rounded-md bg-slate-950 border border-slate-800 focus:border-sky-400 focus:outline-none text-xs text-slate-100"
        />
      </div>

      {/* X-Axis Section */}
      <div className="rounded-lg border border-slate-800/90 bg-slate-900/40 p-2.5 space-y-2">
        <div className="flex items-center justify-between">
          <span className="font-semibold text-sky-300 flex items-center gap-1.5">
            <Crosshair className="w-3.5 h-3.5" />
            {t.calibration.xAxis}
          </span>
          <div className="inline-flex rounded-md bg-slate-950 p-0.5 border border-slate-800">
            {(['linear', 'log10'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                data-testid={`x-scale-${mode}`}
                onClick={() => setAxisScale('xScale', mode)}
                className={`px-2 py-0.5 rounded text-[10px] font-semibold transition-colors cursor-pointer ${
                  config.xScale === mode
                    ? 'bg-sky-500/25 text-sky-200'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {mode === 'linear' ? t.calibration.scaleLinear : t.calibration.scaleLog10}
              </button>
            ))}
          </div>
        </div>

        <input
          type="text"
          value={config.xLabel}
          onChange={(e) => onChangeConfig({ ...config, xLabel: e.target.value })}
          placeholder={t.calibration.axisLabel}
          className="w-full px-2 py-1 rounded bg-slate-950 border border-slate-800 focus:border-sky-400 focus:outline-none text-[11px] text-slate-200"
        />

        <div className="space-y-1.5">
          {renderAnchorRow('x1', 'X1', 'sky', config.xScale === 'log10')}
          {renderAnchorRow('x2', 'X2', 'sky', config.xScale === 'log10')}
        </div>
      </div>

      {/* Y-Axis Section */}
      <div className="rounded-lg border border-slate-800/90 bg-slate-900/40 p-2.5 space-y-2">
        <div className="flex items-center justify-between">
          <span className="font-semibold text-emerald-300 flex items-center gap-1.5">
            <Crosshair className="w-3.5 h-3.5" />
            {t.calibration.yAxis}
          </span>
          <div className="inline-flex rounded-md bg-slate-950 p-0.5 border border-slate-800">
            {(['linear', 'log10'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                data-testid={`y-scale-${mode}`}
                onClick={() => setAxisScale('yScale', mode)}
                className={`px-2 py-0.5 rounded text-[10px] font-semibold transition-colors cursor-pointer ${
                  config.yScale === mode
                    ? 'bg-emerald-500/25 text-emerald-200'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {mode === 'linear' ? t.calibration.scaleLinear : t.calibration.scaleLog10}
              </button>
            ))}
          </div>
        </div>

        <input
          type="text"
          value={config.yLabel}
          onChange={(e) => onChangeConfig({ ...config, yLabel: e.target.value })}
          placeholder={t.calibration.axisLabel}
          className="w-full px-2 py-1 rounded bg-slate-950 border border-slate-800 focus:border-emerald-400 focus:outline-none text-[11px] text-slate-200"
        />

        <div className="space-y-1.5">
          {renderAnchorRow('y1', 'Y1', 'emerald', config.yScale === 'log10')}
          {renderAnchorRow('y2', 'Y2', 'emerald', config.yScale === 'log10')}
        </div>
      </div>

      {/* Sub-pixel nudge tip */}
      <p className="text-[11px] leading-relaxed text-slate-400 px-0.5">
        {t.calibration.nudgeHint}
      </p>

      {/* Validation Errors */}
      {!result.valid && (
        <div
          data-testid="calibration-errors"
          className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-2.5 space-y-1.5"
        >
          {result.errors.map((err) => (
            <div key={err} className="flex items-start gap-2 text-[11px] text-rose-200">
              <AlertCircle className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
              <span>{t.calibration.errors[err]}</span>
            </div>
          ))}
        </div>
      )}

      {/* 2D Affine Diagnostics Card */}
      {result.valid && (
        <div
          data-testid="calibration-diagnostics"
          className="rounded-lg border border-emerald-500/30 bg-emerald-950/20 p-2.5 space-y-2"
        >
          <div className="flex items-center justify-between">
            <span className="font-semibold text-emerald-300 flex items-center gap-1.5 text-[11px]">
              <Compass className="w-3.5 h-3.5" />
              {t.calibration.diagnosticsTitle}
            </span>
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
          </div>

          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <div className="rounded bg-slate-950/70 border border-slate-800/80 px-2 py-1.5">
              <div className="text-[10px] text-slate-400">{t.calibration.tiltAngle}</div>
              <div className="font-mono tabular-nums font-semibold text-slate-100 mt-0.5">
                {result.diagnostics.tiltAngleDeg >= 0 ? '+' : ''}
                {result.diagnostics.tiltAngleDeg.toFixed(2)}°
              </div>
            </div>

            <div className="rounded bg-slate-950/70 border border-slate-800/80 px-2 py-1.5">
              <div className="text-[10px] text-slate-400">{t.calibration.orthoError}</div>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="font-mono tabular-nums font-semibold text-slate-100">
                  {result.diagnostics.orthogonalityErrorDeg.toFixed(2)}°
                </span>
                <span
                  className={`text-[9px] px-1 py-0.2 rounded font-medium ${
                    result.diagnostics.orthogonalityErrorDeg < 0.5
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : result.diagnostics.orthogonalityErrorDeg < 2.0
                        ? 'bg-amber-500/20 text-amber-300'
                        : 'bg-rose-500/20 text-rose-300'
                  }`}
                >
                  {result.diagnostics.orthogonalityErrorDeg < 0.5
                    ? t.calibration.orthoGood
                    : result.diagnostics.orthogonalityErrorDeg < 2.0
                      ? t.calibration.orthoWarn
                      : t.calibration.orthoHigh}
                </span>
              </div>
            </div>

            <div className="rounded bg-slate-950/70 border border-slate-800/80 px-2 py-1.5">
              <div className="text-[10px] text-slate-400">{t.calibration.xDensity}</div>
              <div className="font-mono tabular-nums text-slate-200 mt-0.5">
                {result.diagnostics.xPixelsPerUnit.toFixed(1)}{' '}
                <span className="text-slate-500 text-[10px]">
                  {config.xScale === 'log10' ? t.calibration.pxPerDecade : t.calibration.pxPerUnit}
                </span>
              </div>
            </div>

            <div className="rounded bg-slate-950/70 border border-slate-800/80 px-2 py-1.5">
              <div className="text-[10px] text-slate-400">{t.calibration.yDensity}</div>
              <div className="font-mono tabular-nums text-slate-200 mt-0.5">
                {result.diagnostics.yPixelsPerUnit.toFixed(1)}{' '}
                <span className="text-slate-500 text-[10px]">
                  {config.yScale === 'log10' ? t.calibration.pxPerDecade : t.calibration.pxPerUnit}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
