import React from 'react';
import { X, Keyboard } from 'lucide-react';
import type { Translations } from '../i18n';

interface ShortcutsModalProps {
  t: Translations;
  open: boolean;
  onClose: () => void;
}

export const ShortcutsModal: React.FC<ShortcutsModalProps> = ({ t, open, onClose }) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-xl border border-slate-700/80 bg-[#0f1624] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
            <Keyboard className="w-4 h-4 text-sky-400" />
            <span>{t.shortcutsModal.title}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-2 max-h-[70vh] overflow-y-auto">
          {t.shortcutsModal.items.map(([keyCombo, desc], i) => (
            <div
              key={i}
              className="flex items-center justify-between gap-3 py-1.5 border-b border-slate-800/60 last:border-0 text-xs"
            >
              <span className="text-slate-300">{desc}</span>
              <kbd className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 font-mono text-[11px] text-sky-300 shrink-0">
                {keyCombo}
              </kbd>
            </div>
          ))}
        </div>

        <div className="px-4 py-2.5 border-t border-slate-800 flex justify-end bg-[#0b101a]">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1 rounded-md text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
          >
            {t.actions.close}
          </button>
        </div>
      </div>
    </div>
  );
};
