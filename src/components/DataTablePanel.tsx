import React from 'react';
import { Trash2 } from 'lucide-react';
import { formatNumber } from '../core/exporters';
import type { CalibrationConfig, DataSeries } from '../core/types';
import type { Translations } from '../i18n';

interface DataTablePanelProps {
  t: Translations;
  activeSeries: DataSeries;
  calibrationConfig: CalibrationConfig;
  selectedPointId: string | null;
  onSelectPoint: (id: string) => void;
  onDeletePoint: (id: string) => void;
}

export const DataTablePanel: React.FC<DataTablePanelProps> = ({
  t,
  activeSeries,
  calibrationConfig,
  selectedPointId,
  onSelectPoint,
  onDeletePoint,
}) => {
  const sortedPoints = [...activeSeries.points].sort((a, b) => a.x - b.x);

  if (sortedPoints.length === 0) {
    return (
      <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-6 text-center text-xs text-slate-500">
        {t.table.empty}
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full gap-2 text-xs">
      <div className="flex items-center justify-between text-[11px] text-slate-400 px-0.5">
        <span className="flex items-center gap-1.5 font-medium text-slate-200">
          <span
            className="w-2.5 h-2.5 rounded-xs inline-block"
            style={{ backgroundColor: activeSeries.color }}
          />
          {activeSeries.name}
        </span>
        <span className="font-mono tabular-nums">{sortedPoints.length} rows</span>
      </div>

      <div className="flex-1 overflow-auto rounded-lg border border-slate-800 bg-slate-950/80">
        <table className="w-full text-left border-collapse font-mono text-[11px] tabular-nums">
          <thead className="sticky top-0 bg-[#0f1624] text-slate-400 border-b border-slate-800 text-[10px]">
            <tr>
              <th className="py-1.5 px-2 font-medium">{t.table.index}</th>
              <th className="py-1.5 px-2 font-medium truncate max-w-[90px]">
                {calibrationConfig.xLabel || 'X'}
              </th>
              <th className="py-1.5 px-2 font-medium truncate max-w-[90px]">
                {calibrationConfig.yLabel || 'Y'}
              </th>
              <th className="py-1.5 px-1.5 font-medium text-right" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {sortedPoints.map((pt, idx) => {
              const selected = pt.id === selectedPointId;
              return (
                <tr
                  key={pt.id}
                  onClick={() => onSelectPoint(pt.id)}
                  className={`cursor-pointer transition-colors ${
                    selected ? 'bg-sky-500/15 text-sky-100' : 'hover:bg-slate-900/80 text-slate-200'
                  }`}
                >
                  <td className="py-1 px-2 text-slate-500">{idx + 1}</td>
                  <td className="py-1 px-2">{formatNumber(pt.x, 4, 'auto')}</td>
                  <td className="py-1 px-2">{formatNumber(pt.y, 4, 'auto')}</td>
                  <td className="py-1 px-1.5 text-right">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeletePoint(pt.id);
                      }}
                      className="p-0.5 rounded hover:bg-rose-500/20 text-slate-500 hover:text-rose-300 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
