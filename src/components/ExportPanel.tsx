import React, { useMemo, useState } from 'react';
import { Check, Copy, Download, AlertTriangle, Cpu } from 'lucide-react';
import {
  exportToCLut,
  exportToCsv,
  exportToJson,
  exportToMatlab,
  exportToPython,
  getMatlabPlotCommand,
} from '../core/exporters';
import type {
  CalibrationConfig,
  CalibrationModel,
  CsvLayout,
  DataSeries,
  ImageMetadata,
  NumberNotation,
  PythonTemplate,
} from '../core/types';
import type { Translations } from '../i18n';

export type ExportFormat = 'csv' | 'json' | 'python' | 'matlab' | 'clut';

interface ExportPanelProps {
  t: Translations;
  seriesList: DataSeries[];
  calibrationConfig: CalibrationConfig;
  calibrationModel: CalibrationModel | null;
  imageMeta: ImageMetadata | null;
}

export const ExportPanel: React.FC<ExportPanelProps> = ({
  t,
  seriesList,
  calibrationConfig,
  calibrationModel,
  imageMeta,
}) => {
  const [format, setFormat] = useState<ExportFormat>('python');
  const [decimals, setDecimals] = useState(4);
  const [csvLayout, setCsvLayout] = useState<CsvLayout>('separate');
  const [notation, setNotation] = useState<NumberNotation>('auto');
  const [pyTemplate, setPyTemplate] = useState<PythonTemplate>('ieee');
  const [savePdfSvg, setSavePdfSvg] = useState(true);
  const [matlabPdf, setMatlabPdf] = useState(true);
  const [cPrefix, setCPrefix] = useState('plotsnap');
  const [cUseDouble, setCUseDouble] = useState(false);
  const [copied, setCopied] = useState(false);

  const hasPoints = seriesList.some((s) => s.visible && s.points.length > 0);
  const matlabCmd = getMatlabPlotCommand(calibrationConfig.xScale, calibrationConfig.yScale);

  const output = useMemo(() => {
    switch (format) {
      case 'csv':
        return {
          code: exportToCsv(seriesList, calibrationConfig, {
            layout: csvLayout,
            decimals,
            notation,
          }),
          ext: 'csv',
          mime: 'text/csv;charset=utf-8',
        };
      case 'json':
        return {
          code: exportToJson(seriesList, calibrationConfig, calibrationModel, imageMeta),
          ext: 'json',
          mime: 'application/json;charset=utf-8',
        };
      case 'python':
        return {
          code: exportToPython(seriesList, calibrationConfig, {
            template: pyTemplate,
            savePdfSvg,
            decimals,
          }),
          ext: 'py',
          mime: 'text/x-python;charset=utf-8',
        };
      case 'matlab':
        return {
          code: exportToMatlab(seriesList, calibrationConfig, {
            decimals,
            exportVectorPdf: matlabPdf,
          }),
          ext: 'm',
          mime: 'text/plain;charset=utf-8',
        };
      case 'clut':
        return {
          code: exportToCLut(seriesList, calibrationConfig, {
            prefix: cPrefix,
            useDouble: cUseDouble,
            decimals,
          }),
          ext: 'h',
          mime: 'text/x-c;charset=utf-8',
        };
    }
  }, [
    format,
    seriesList,
    calibrationConfig,
    calibrationModel,
    imageMeta,
    csvLayout,
    decimals,
    notation,
    pyTemplate,
    savePdfSvg,
    matlabPdf,
    cPrefix,
    cUseDouble,
  ]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(output.code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback textarea copy
      const ta = document.createElement('textarea');
      ta.value = output.code;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleDownload = () => {
    const blob = new Blob([output.code], { type: output.mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const baseName = format === 'clut' ? `${cPrefix || 'plotsnap'}_lut` : 'plotsnap_export';
    a.href = url;
    a.download = `${baseName}.${output.ext}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const formats: { id: ExportFormat; label: string }[] = [
    { id: 'csv', label: 'CSV' },
    { id: 'json', label: 'JSON' },
    { id: 'python', label: 'Python' },
    { id: 'matlab', label: 'MATLAB' },
    { id: 'clut', label: 'C LUT' },
  ];

  return (
    <div className="flex flex-col h-full gap-3 text-xs">
      {/* Format Selector Pills */}
      <div className="grid grid-cols-5 gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800 shrink-0">
        {formats.map((f) => (
          <button
            key={f.id}
            type="button"
            data-testid={`export-fmt-${f.id}`}
            onClick={() => setFormat(f.id)}
            className={`py-1.5 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
              format === f.id
                ? 'bg-sky-500/20 text-sky-200 border border-sky-400/40'
                : 'text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Format-Specific Controls */}
      <div className="rounded-lg border border-slate-800/90 bg-slate-900/45 p-2.5 space-y-2.5 shrink-0">
        {format === 'csv' && (
          <>
            <div>
              <span className="block text-[11px] text-slate-400 mb-1">
                {t.exportPanel.csvLayout}
              </span>
              <div className="grid grid-cols-2 gap-1">
                {(
                  [
                    ['separate', t.exportPanel.csvSeparate],
                    ['aligned', t.exportPanel.csvAligned],
                  ] as const
                ).map(([v, lbl]) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setCsvLayout(v)}
                    className={`px-2 py-1 rounded text-[10px] font-medium border cursor-pointer ${
                      csvLayout === v
                        ? 'bg-sky-500/20 text-sky-200 border-sky-400/50'
                        : 'bg-slate-950 text-slate-400 border-slate-800'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <span className="block text-[11px] text-slate-400 mb-1">
                  {t.exportPanel.notation}
                </span>
                <select
                  value={notation}
                  onChange={(e) => setNotation(e.target.value as NumberNotation)}
                  className="w-full px-2 py-1 rounded bg-slate-950 border border-slate-800 text-[11px] text-slate-200"
                >
                  <option value="auto">{t.exportPanel.notationAuto}</option>
                  <option value="fixed">{t.exportPanel.notationFixed}</option>
                  <option value="scientific">{t.exportPanel.notationSci}</option>
                </select>
              </div>
              <div>
                <span className="block text-[11px] text-slate-400 mb-1">
                  {t.exportPanel.precision}: <strong className="font-mono text-sky-300">{decimals}</strong>
                </span>
                <input
                  type="range"
                  min={1}
                  max={8}
                  value={decimals}
                  onChange={(e) => setDecimals(Number(e.target.value))}
                  className="w-full h-1.5 bg-slate-800 rounded-lg cursor-pointer mt-1.5"
                />
              </div>
            </div>
          </>
        )}

        {format === 'python' && (
          <>
            <div>
              <span className="block text-[11px] text-slate-400 mb-1">
                {t.exportPanel.pythonTemplate}
              </span>
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    ['ieee', t.exportPanel.tplIeee],
                    ['nature', t.exportPanel.tplNature],
                    ['datasheet', t.exportPanel.tplDatasheet],
                  ] as const
                ).map(([tpl, lbl]) => (
                  <button
                    key={tpl}
                    type="button"
                    data-testid={`py-template-${tpl}`}
                    onClick={() => setPyTemplate(tpl)}
                    className={`px-1.5 py-1.5 rounded text-[10px] font-medium border transition-colors cursor-pointer ${
                      pyTemplate === tpl
                        ? 'bg-sky-500/20 text-sky-200 border-sky-400/50'
                        : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center gap-2 text-[11px] text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={savePdfSvg}
                onChange={(e) => setSavePdfSvg(e.target.checked)}
                className="rounded border-slate-600 bg-slate-900 accent-sky-400 cursor-pointer"
              />
              <span>{t.exportPanel.savePdfSvg}</span>
            </label>
          </>
        )}

        {format === 'matlab' && (
          <>
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-slate-400">{t.exportPanel.matlabCmd}</span>
              <code className="px-2 py-0.5 rounded bg-sky-500/15 text-sky-300 border border-sky-500/30 font-mono font-semibold">
                {matlabCmd}()
              </code>
            </div>
            <label className="flex items-center gap-2 text-[11px] text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={matlabPdf}
                onChange={(e) => setMatlabPdf(e.target.checked)}
                className="rounded border-slate-600 bg-slate-900 accent-sky-400 cursor-pointer"
              />
              <span>{t.exportPanel.exportVectorPdf}</span>
            </label>
          </>
        )}

        {format === 'clut' && (
          <>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <span className="block text-[11px] text-slate-400 mb-1">
                  {t.exportPanel.cPrefix}
                </span>
                <input
                  type="text"
                  value={cPrefix}
                  onChange={(e) => setCPrefix(e.target.value)}
                  className="w-full px-2 py-1 rounded bg-slate-950 border border-slate-800 text-[11px] font-mono text-slate-100 focus:border-sky-400 focus:outline-none"
                />
              </div>
              <div>
                <span className="block text-[11px] text-slate-400 mb-1">
                  {t.exportPanel.cType}
                </span>
                <div className="grid grid-cols-2 gap-1">
                  <button
                    type="button"
                    onClick={() => setCUseDouble(false)}
                    className={`py-1 rounded text-[10px] font-mono border cursor-pointer ${
                      !cUseDouble
                        ? 'bg-sky-500/20 text-sky-200 border-sky-400/50'
                        : 'bg-slate-950 text-slate-400 border-slate-800'
                    }`}
                  >
                    float
                  </button>
                  <button
                    type="button"
                    onClick={() => setCUseDouble(true)}
                    className={`py-1 rounded text-[10px] font-mono border cursor-pointer ${
                      cUseDouble
                        ? 'bg-sky-500/20 text-sky-200 border-sky-400/50'
                        : 'bg-slate-950 text-slate-400 border-slate-800'
                    }`}
                  >
                    double
                  </button>
                </div>
              </div>
            </div>
            <div className="flex items-start gap-1.5 text-[10px] text-emerald-300/90 bg-emerald-500/10 border border-emerald-500/25 rounded px-2 py-1.5">
              <Cpu className="w-3.5 h-3.5 shrink-0 mt-0.5 text-emerald-400" />
              <span>{t.exportPanel.cLutHint}</span>
            </div>
          </>
        )}

        {format === 'json' && (
          <div className="text-[11px] text-slate-400">
            Schema v1.0 · Calibration anchors, affine diagnostics & series arrays
          </div>
        )}
      </div>

      {!hasPoints && (
        <div className="flex items-center gap-2 rounded-md border border-amber-500/35 bg-amber-500/10 px-2.5 py-2 text-[11px] text-amber-200 shrink-0">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-400" />
          <span>{t.exportPanel.noDataWarning}</span>
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          data-testid="export-copy-btn"
          onClick={handleCopy}
          className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-md bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold transition-colors cursor-pointer"
        >
          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? t.actions.copied : t.actions.copy}</span>
        </button>
        <button
          type="button"
          data-testid="export-download-btn"
          onClick={handleDownload}
          className="inline-flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 font-medium transition-colors cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>.{output.ext}</span>
        </button>
      </div>

      {/* Live Monospace Code Preview */}
      <div className="flex-1 min-h-[240px] rounded-lg border border-slate-800 bg-[#070b12] overflow-hidden flex flex-col">
        <div className="px-2.5 py-1.5 border-b border-slate-800/80 flex items-center justify-between bg-slate-950/90 text-[10px] font-mono text-slate-400">
          <span>
            plotsnap_export.{output.ext}
          </span>
          <span>{output.code.split('\n').length - 1} lines</span>
        </div>
        <pre
          data-testid="export-code-preview"
          className="flex-1 overflow-auto p-2.5 text-[11px] leading-relaxed font-mono text-slate-200 select-text whitespace-pre"
        >
          {output.code}
        </pre>
      </div>
    </div>
  );
};
