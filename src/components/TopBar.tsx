import React, { useRef } from 'react';
import {
  Activity,
  CheckCircle2,
  AlertTriangle,
  Upload,
  Keyboard,
  BookOpen,
  X,
  Languages,
  Sparkles,
  LineChart,
  Github,
  ShieldCheck,
} from 'lucide-react';
import type { CalibrationResult } from '../core/types';
import type { SamplePlotId } from '../data/samplePlots';
import type { Locale, Translations } from '../i18n';

interface TopBarProps {
  t: Translations;
  locale: Locale;
  onToggleLocale: () => void;
  activeSampleId: SamplePlotId | null;
  onLoadSample: (id: SamplePlotId) => void;
  onUploadFile: (file: File) => void;
  calibrationResult: CalibrationResult;
  onOpenShortcuts: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  t,
  locale,
  onToggleLocale,
  activeSampleId,
  onLoadSample,
  onUploadFile,
  calibrationResult,
  onOpenShortcuts,
}) => {
  const guide = useRef<HTMLDialogElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onUploadFile(file);
      e.target.value = '';
    }
  };

  const hasErrors = !calibrationResult.valid && calibrationResult.errors.some((e) => e !== 'MISSING_ANCHORS');

  return (
    <header className="h-12 shrink-0 border-b border-slate-800/90 bg-[#0d121d] px-3 flex items-center justify-between gap-3 select-none">
      {/* Left: Brand & Local Privacy Badge */}
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="w-7 h-7 rounded-lg bg-sky-500/15 border border-sky-400/30 flex items-center justify-center shrink-0">
          <Activity className="w-4 h-4 text-sky-400" />
        </div>
        <div className="flex items-baseline gap-2 min-w-0">
          <span className="font-semibold tracking-tight text-slate-100 text-[15px]">PlotSnap</span>
          <span className="hidden xl:inline-flex items-center gap-1 text-[10px] font-mono font-medium px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-300 border border-emerald-500/25">
            <ShieldCheck className="w-3 h-3" />
            {t.localBadge}
          </span>
        </div>

        <div className="h-4 w-px bg-slate-800 mx-1 hidden sm:block" />

        {/* Sample quick-launch buttons */}
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] text-slate-400 hidden lg:inline">{t.samples.label}:</span>
          <button
            type="button"
            onClick={() => onLoadSample('buck-efficiency')}
            title={t.samples.buck}
            data-testid="load-sample-buck"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer border ${
              activeSampleId === 'buck-efficiency'
                ? 'bg-sky-500/15 text-sky-300 border-sky-400/40'
                : 'bg-slate-900/70 text-slate-300 border-slate-700/70 hover:bg-slate-800 hover:text-slate-100'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-sky-400" />
            <span>{t.samples.buckShort}</span>
          </button>
          <button
            type="button"
            onClick={() => onLoadSample('paper-kinetics')}
            title={t.samples.paper}
            data-testid="load-sample-paper"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer border ${
              activeSampleId === 'paper-kinetics'
                ? 'bg-sky-500/15 text-sky-300 border-sky-400/40'
                : 'bg-slate-900/70 text-slate-300 border-slate-700/70 hover:bg-slate-800 hover:text-slate-100'
            }`}
          >
            <LineChart className="w-3.5 h-3.5 text-violet-400" />
            <span>{t.samples.paperShort}</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-slate-800/90 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5 text-slate-300" />
            <span>{t.actions.uploadImage}</span>
          </button>
          <span className="hidden 2xl:inline text-[11px] font-mono text-slate-500 ml-1">
            {t.actions.pasteHint}
          </span>
        </div>
      </div>

      {/* Right: Calibration Telemetry Pill + Language + Shortcuts + GitHub */}
      <div className="flex items-center gap-2 shrink-0">
        {calibrationResult.valid ? (
          <div
            data-testid="calibration-status-pill"
            className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-mono tabular-nums"
          >
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
            <span>
              {calibrationResult.config.xScale === 'log10' ? 'LogX' : 'LinX'}/
              {calibrationResult.config.yScale === 'log10' ? 'LogY' : 'LinY'}
            </span>
            <span className="text-emerald-500/60">·</span>
            <span>Δ⊥ {calibrationResult.diagnostics.orthogonalityErrorDeg.toFixed(2)}°</span>
          </div>
        ) : (
          <div
            data-testid="calibration-status-pill"
            className={`hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border ${
              hasErrors
                ? 'bg-rose-500/10 border-rose-500/35 text-rose-300'
                : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>{hasErrors ? t.calibration.statusInvalid : t.calibration.statusIncomplete}</span>
          </div>
        )}

        <button
          type="button"
          onClick={onToggleLocale}
          data-testid="locale-toggle"
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700/80 transition-colors cursor-pointer"
          title="Switch Language / 切换语言"
        >
          <Languages className="w-3.5 h-3.5 text-sky-400" />
          <span className="font-mono">{locale === 'zh' ? 'EN' : '中文'}</span>
        </button>

        <button
          type="button"
          data-testid="guide-open-btn"
          onClick={() => guide.current?.showModal()}
          title={t.guide.title}
          aria-label={t.guide.title}
          className="inline-flex items-center gap-1.5 p-1.5 xl:px-2.5 xl:py-1 rounded-md text-xs font-medium bg-slate-900 hover:bg-slate-800 text-slate-200 hover:text-white border border-slate-700/80 transition-colors cursor-pointer"
        >
          <BookOpen className="w-3.5 h-3.5 text-sky-400" />
          <span className="hidden xl:inline">{t.guide.title}</span>
        </button>
        <dialog
          ref={guide}
          tabIndex={-1}
          aria-labelledby="guide-title"
          onKeyDown={(event) => event.stopPropagation()}
          onClick={(event) => {
            if (event.target === guide.current) {
              guide.current?.close();
            }
          }}
          className="m-auto w-[92vw] max-w-md max-h-[85vh] p-0 rounded-xl border border-slate-700/80 bg-[#0f1624] text-slate-100 shadow-2xl overflow-hidden backdrop:bg-black/65 backdrop:backdrop-blur-xs select-text"
        >
          <div className="flex flex-col max-h-[85vh]">
            <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                <BookOpen className="w-4 h-4 text-sky-400" />
                <h2 id="guide-title">{t.guide.title}</h2>
              </div>
              <button
                type="button"
                onClick={() => guide.current?.close()}
                aria-label={t.actions.close}
                className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ol className="list-decimal pl-9 pr-5 py-4 space-y-3 text-xs leading-relaxed text-slate-300 marker:text-sky-400 marker:font-mono overflow-y-auto">
              {t.guide.steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
            <form method="dialog" className="px-4 py-2.5 border-t border-slate-800 flex justify-end bg-[#0b101a] shrink-0">
              <button className="px-3 py-1 rounded-md text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors cursor-pointer">
                {t.actions.close}
              </button>
            </form>
          </div>
        </dialog>

        <button
          type="button"
          onClick={onOpenShortcuts}
          className="p-1.5 rounded-md bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-700/80 transition-colors cursor-pointer"
          title={t.actions.shortcuts}
        >
          <Keyboard className="w-3.5 h-3.5" />
        </button>

        <a
          href="https://github.com/lentee3104/PlotSnap"
          target="_blank"
          rel="noreferrer"
          className="p-1.5 rounded-md bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-700/80 transition-colors"
          title="GitHub Repository"
        >
          <Github className="w-3.5 h-3.5" />
        </a>
      </div>
    </header>
  );
};
