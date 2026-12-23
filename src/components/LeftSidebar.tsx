import React, { useState } from 'react';
import {
  Hand,
  Crosshair,
  SquareDashed,
  Pipette,
  Brush,
  Eraser,
  PlusCircle,
  Trash2,
  Eye,
  EyeOff,
  Plus,
  RotateCcw,
  Layers,
  Pencil,
  Check,
} from 'lucide-react';
import type { DataSeries } from '../core/types';
import { fmtTemplate, type Translations } from '../i18n';

export type WorkbenchTool =
  | 'pan'
  | 'calibrate'
  | 'roi'
  | 'eyedropper'
  | 'maskBrush'
  | 'maskEraser'
  | 'editPoints'
  | 'deletePoints';

export interface LayerVisibility {
  axes: boolean;
  roi: boolean;
  mask: boolean;
  curves: boolean;
  points: boolean;
  imageOpacity: number;
}

interface LeftSidebarProps {
  t: Translations;
  activeTool: WorkbenchTool;
  onSelectTool: (tool: WorkbenchTool) => void;
  seriesList: DataSeries[];
  activeSeriesId: string;
  onSelectSeries: (id: string) => void;
  onAddSeries: () => void;
  onRenameSeries: (id: string, name: string) => void;
  onChangeSeriesColor: (id: string, color: string) => void;
  onToggleSeriesVisible: (id: string) => void;
  onClearSeriesPoints: (id: string) => void;
  onDeleteSeries: (id: string) => void;
  layers: LayerVisibility;
  onChangeLayers: (next: LayerVisibility) => void;
}

export const LeftSidebar: React.FC<LeftSidebarProps> = ({
  t,
  activeTool,
  onSelectTool,
  seriesList,
  activeSeriesId,
  onSelectSeries,
  onAddSeries,
  onRenameSeries,
  onChangeSeriesColor,
  onToggleSeriesVisible,
  onClearSeriesPoints,
  onDeleteSeries,
  layers,
  onChangeLayers,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');

  const tools: {
    id: WorkbenchTool;
    label: string;
    hotkey: string;
    icon: React.ReactNode;
  }[] = [
    { id: 'pan', label: t.tools.pan, hotkey: 'V', icon: <Hand className="w-3.5 h-3.5" /> },
    { id: 'calibrate', label: t.tools.calibrate, hotkey: 'C', icon: <Crosshair className="w-3.5 h-3.5" /> },
    { id: 'roi', label: t.tools.roi, hotkey: 'R', icon: <SquareDashed className="w-3.5 h-3.5" /> },
    { id: 'eyedropper', label: t.tools.eyedropper, hotkey: 'I', icon: <Pipette className="w-3.5 h-3.5" /> },
    { id: 'maskBrush', label: t.tools.maskBrush, hotkey: 'B', icon: <Brush className="w-3.5 h-3.5" /> },
    { id: 'maskEraser', label: t.tools.maskEraser, hotkey: 'E', icon: <Eraser className="w-3.5 h-3.5" /> },
    { id: 'editPoints', label: t.tools.editPoints, hotkey: 'A', icon: <PlusCircle className="w-3.5 h-3.5" /> },
    { id: 'deletePoints', label: t.tools.deletePoints, hotkey: 'D', icon: <Trash2 className="w-3.5 h-3.5" /> },
  ];

  const commitRename = (id: string) => {
    const trimmed = draftName.trim();
    if (trimmed) {
      onRenameSeries(id, trimmed);
    }
    setEditingId(null);
  };

  return (
    <aside className="w-64 shrink-0 border-r border-slate-800/90 bg-[#0d121d] flex flex-col overflow-hidden select-none">
      {/* Tool Palette */}
      <div className="p-3 border-b border-slate-800/80">
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            {t.tools.sectionTitle}
          </h2>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {tools.map((tool) => {
            const active = activeTool === tool.id;
            return (
              <button
                key={tool.id}
                type="button"
                data-testid={`tool-${tool.id}`}
                onClick={() => onSelectTool(tool.id)}
                className={`group flex items-center justify-between gap-1 px-2 py-1.5 rounded-md text-left text-[11px] font-medium transition-all cursor-pointer border ${
                  active
                    ? 'bg-sky-500/15 text-sky-200 border-sky-400/50 shadow-[0_0_0_1px_rgba(56,189,248,0.18)]'
                    : 'bg-slate-900/60 text-slate-300 border-slate-800 hover:bg-slate-800/80 hover:text-slate-100 hover:border-slate-700'
                }`}
              >
                <span className="flex items-center gap-1.5 min-w-0 truncate">
                  <span className={active ? 'text-sky-400' : 'text-slate-400 group-hover:text-slate-200'}>
                    {tool.icon}
                  </span>
                  <span className="truncate">{tool.label}</span>
                </span>
                <kbd
                  className={`text-[9px] font-mono px-1 py-0.2 rounded shrink-0 ${
                    active
                      ? 'bg-sky-500/25 text-sky-200'
                      : 'bg-slate-800 text-slate-500 group-hover:text-slate-300'
                  }`}
                >
                  {tool.hotkey}
                </kbd>
              </button>
            );
          })}
        </div>
      </div>

      {/* Data Series Manager */}
      <div className="flex-1 min-h-0 flex flex-col border-b border-slate-800/80">
        <div className="px-3 pt-3 pb-2 flex items-center justify-between">
          <h2 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            {t.layers.seriesTitle}
          </h2>
          <button
            type="button"
            data-testid="add-series-btn"
            onClick={onAddSeries}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 border border-sky-500/30 text-[11px] font-medium transition-colors cursor-pointer"
          >
            <Plus className="w-3 h-3" />
            <span>{t.actions.addSeries}</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-2 pb-2 space-y-1">
          {seriesList.map((series) => {
            const isActive = series.id === activeSeriesId;
            const isEditing = editingId === series.id;

            return (
              <div
                key={series.id}
                data-testid={`series-item-${series.id}`}
                onClick={() => onSelectSeries(series.id)}
                className={`group rounded-md px-2 py-1.5 border transition-all cursor-pointer ${
                  isActive
                    ? 'bg-slate-800/90 border-sky-500/45 shadow-sm'
                    : 'bg-slate-900/40 border-slate-800/70 hover:bg-slate-800/50 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center gap-2">
                  {/* Color Swatch Picker */}
                  <label
                    onClick={(e) => e.stopPropagation()}
                    className="relative w-3.5 h-3.5 rounded-sm shrink-0 cursor-pointer ring-1 ring-white/25 overflow-hidden"
                    style={{ backgroundColor: series.color }}
                  >
                    <input
                      type="color"
                      value={series.color}
                      onChange={(e) => onChangeSeriesColor(series.id, e.target.value)}
                      className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
                    />
                  </label>

                  {/* Name or Inline Input */}
                  {isEditing ? (
                    <div
                      className="flex-1 flex items-center gap-1 min-w-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <input
                        autoFocus
                        value={draftName}
                        onChange={(e) => setDraftName(e.target.value)}
                        onBlur={() => commitRename(series.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') commitRename(series.id);
                          if (e.key === 'Escape') setEditingId(null);
                        }}
                        placeholder={t.layers.renamePlaceholder}
                        className="w-full bg-slate-950 border border-sky-400/60 rounded px-1.5 py-0.5 text-xs text-slate-100 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => commitRename(series.id)}
                        className="text-emerald-400 hover:text-emerald-300 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <span
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        setEditingId(series.id);
                        setDraftName(series.name);
                      }}
                      className={`flex-1 text-xs font-medium truncate ${
                        series.visible ? 'text-slate-100' : 'text-slate-500 line-through'
                      }`}
                    >
                      {series.name}
                    </span>
                  )}

                  {/* Point Count Pill */}
                  <span className="text-[10px] font-mono tabular-nums px-1.5 py-0.5 rounded bg-slate-950/70 text-slate-400 border border-slate-800 shrink-0">
                    {series.points.length === 0
                      ? t.layers.noPoints
                      : fmtTemplate(t.layers.pointsCount, { n: series.points.length })}
                  </span>
                </div>

                {/* Action Row */}
                <div className="mt-1.5 flex items-center justify-end gap-1 opacity-75 group-hover:opacity-100 transition-opacity">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setEditingId(series.id);
                      setDraftName(series.name);
                    }}
                    title="Rename"
                    className="p-1 rounded hover:bg-slate-700/70 text-slate-400 hover:text-slate-100 cursor-pointer"
                  >
                    <Pencil className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleSeriesVisible(series.id);
                    }}
                    title="Toggle visibility"
                    className="p-1 rounded hover:bg-slate-700/70 text-slate-400 hover:text-slate-100 cursor-pointer"
                  >
                    {series.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3 text-slate-500" />}
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onClearSeriesPoints(series.id);
                    }}
                    disabled={series.points.length === 0}
                    title={t.actions.clear}
                    className="p-1 rounded hover:bg-slate-700/70 text-slate-400 hover:text-amber-300 disabled:opacity-30 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteSeries(series.id);
                    }}
                    disabled={seriesList.length <= 1}
                    title="Delete series"
                    className="p-1 rounded hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 disabled:opacity-30 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Overlay Layers & Opacity */}
      <div className="p-3 space-y-2.5 bg-[#0b101a]">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          <Layers className="w-3.5 h-3.5 text-slate-500" />
          <span>{t.layers.sectionTitle}</span>
        </div>

        <div className="grid grid-cols-2 gap-x-2 gap-y-1.5 text-[11px]">
          {(
            [
              ['axes', t.layers.axes],
              ['roi', t.layers.roi],
              ['mask', t.layers.mask],
              ['curves', t.layers.curves],
              ['points', t.layers.points],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="flex items-center gap-1.5 text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={layers[key]}
                onChange={(e) => onChangeLayers({ ...layers, [key]: e.target.checked })}
                className="rounded border-slate-600 bg-slate-900 accent-sky-400 cursor-pointer"
              />
              <span className="truncate">{label}</span>
            </label>
          ))}
        </div>

        <div className="pt-1">
          <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
            <span>{t.layers.imageOpacity}</span>
            <span className="font-mono tabular-nums text-slate-300">
              {Math.round(layers.imageOpacity * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0.2}
            max={1}
            step={0.05}
            value={layers.imageOpacity}
            onChange={(e) =>
              onChangeLayers({ ...layers, imageOpacity: Number(e.target.value) })
            }
            className="w-full h-1.5 bg-slate-800 rounded-lg cursor-pointer"
          />
        </div>
      </div>
    </aside>
  );
};
