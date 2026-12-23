import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Compass, Sparkles, Code2, Table2 } from 'lucide-react';
import { buildCalibrationModel, createDefaultCalibrationConfig } from './core/calibration';
import { rgbToHex, sampleCurveColorFromImage } from './core/colorSpace';
import { DEFAULT_EXTRACTION_PARAMS, extractCurveFromImage } from './core/curveExtractor';
import type {
  AnchorId,
  CalibrationConfig,
  CalibrationModel,
  DataSeries,
  ExtractionParams,
  ImageBuffer,
  ImageMetadata,
  PixelPoint,
  ROI,
} from './core/types';
import { generateSamplePlot, SAMPLE_PLOTS, type SamplePlotId } from './data/samplePlots';
import { DICTIONARIES, fmtTemplate, type Locale } from './i18n';
import { TopBar } from './components/TopBar';
import { LeftSidebar, type LayerVisibility, type WorkbenchTool } from './components/LeftSidebar';
import { CanvasWorkspace, type CanvasWorkspaceHandle } from './components/CanvasWorkspace';
import { CalibrationPanel } from './components/CalibrationPanel';
import { ExtractPanel } from './components/ExtractPanel';
import { ExportPanel } from './components/ExportPanel';
import { DataTablePanel } from './components/DataTablePanel';
import { ShortcutsModal } from './components/ShortcutsModal';

type RightTab = 'calibrate' | 'extract' | 'export' | 'table';

const SERIES_PALETTE = [
  '#2563eb',
  '#dc2626',
  '#059669',
  '#ea580c',
  '#7c3aed',
  '#0891b2',
  '#db2777',
  '#ca8a04',
];

const ANCHOR_SEQ: AnchorId[] = ['x1', 'x2', 'y1', 'y2'];

function makeInitialSeries(names?: { name: string; color: string }[]): DataSeries[] {
  if (names && names.length > 0) {
    return names.map((item, i) => ({
      id: `series_${i + 1}`,
      name: item.name,
      color: item.color,
      targetRgb: null,
      seedPixel: null,
      visible: true,
      points: [],
    }));
  }
  return [
    {
      id: 'series_1',
      name: 'Series 1',
      color: SERIES_PALETTE[0]!,
      targetRgb: null,
      seedPixel: null,
      visible: true,
      points: [],
    },
  ];
}

async function decodeImageFileToBuffer(file: Blob): Promise<ImageBuffer> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Failed to decode image'));
      el.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D unavailable');
    ctx.drawImage(img, 0, 0);
    const raw = ctx.getImageData(0, 0, canvas.width, canvas.height);
    return { width: raw.width, height: raw.height, data: raw.data };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export const App: React.FC = () => {
  const [locale, setLocale] = useState<Locale>('zh');
  const t = DICTIONARIES[locale];

  const [activeSampleId, setActiveSampleId] = useState<SamplePlotId | null>(null);
  const [imageBuffer, setImageBuffer] = useState<ImageBuffer | null>(null);
  const [imageMeta, setImageMeta] = useState<ImageMetadata | null>(null);

  const [calibrationConfig, setCalibrationConfig] = useState<CalibrationConfig>(
    createDefaultCalibrationConfig
  );
  const [selectedAnchor, setSelectedAnchor] = useState<AnchorId>('x1');

  const [activeTool, setActiveTool] = useState<WorkbenchTool>('calibrate');
  const [rightTab, setRightTab] = useState<RightTab>('calibrate');
  const [layers, setLayers] = useState<LayerVisibility>({
    axes: true,
    roi: true,
    mask: true,
    curves: true,
    points: true,
    imageOpacity: 1,
  });

  const [seriesList, setSeriesList] = useState<DataSeries[]>(() => makeInitialSeries());
  const [activeSeriesId, setActiveSeriesId] = useState<string>('series_1');
  const [selectedPointId, setSelectedPointId] = useState<string | null>(null);

  const [roi, setRoi] = useState<ROI | null>(null);
  const exclusionMaskRef = useRef<Uint8Array | null>(null);
  const [maskVersion, setMaskVersion] = useState(0);
  const [hasMask, setHasMask] = useState(false);
  const [brushRadius, setBrushRadius] = useState(16);

  const [extractParams, setExtractParams] = useState<ExtractionParams>(DEFAULT_EXTRACTION_PARAMS);
  const [lastMatchedPx, setLastMatchedPx] = useState<number | null>(null);

  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const canvasRef = useRef<CanvasWorkspaceHandle>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  const calibrationResult = useMemo(
    () => buildCalibrationModel(calibrationConfig),
    [calibrationConfig]
  );
  const calibrationModel: CalibrationModel | null = calibrationResult.valid
    ? calibrationResult
    : null;

  // Whenever calibration changes, remap all existing series points from their exact pixel coords!
  useEffect(() => {
    if (!calibrationModel) return;
    setSeriesList((prev) =>
      prev.map((s) => ({
        ...s,
        points: s.points.map((pt) => {
          const mapped = calibrationModel.pixelToData({ x: pt.px, y: pt.py });
          return { ...pt, x: mapped.x, y: mapped.y };
        }),
      }))
    );
  }, [calibrationModel]);

  const activeSeries = useMemo(
    () => seriesList.find((s) => s.id === activeSeriesId) ?? seriesList[0]!,
    [seriesList, activeSeriesId]
  );

  // Run extraction for a specific series using current image, ROI, mask, calibration & params
  const runExtractionForSeries = useCallback(
    (
      seriesId: string,
      targetRgb: [number, number, number],
      seedPixel: PixelPoint | null,
      overrideParams?: ExtractionParams,
      overrideRoi?: ROI | null
    ) => {
      if (!imageBuffer) return;
      const paramsToUse = overrideParams ?? extractParams;
      const roiToUse = overrideRoi !== undefined ? overrideRoi : roi;

      const res = extractCurveFromImage({
        image: imageBuffer,
        targetRgb,
        roi: roiToUse,
        exclusionMask: exclusionMaskRef.current,
        seedPixel,
        calibration: calibrationModel,
        params: paramsToUse,
      });

      setLastMatchedPx(res.matchedPixelCount);
      const pickedHex = rgbToHex(targetRgb);

      setSeriesList((prev) =>
        prev.map((s) =>
          s.id === seriesId
            ? {
                ...s,
                targetRgb,
                seedPixel,
                color: pickedHex,
                points: res.points,
              }
            : s
        )
      );

      const targetName = seriesList.find((s) => s.id === seriesId)?.name ?? seriesId;
      if (res.points.length > 0) {
        showToast(
          fmtTemplate(t.canvas.toastExtracted, { count: res.points.length, series: targetName })
        );
      } else {
        showToast(t.canvas.toastNoMatch);
      }
    },
    [imageBuffer, extractParams, roi, calibrationModel, seriesList, showToast, t.canvas.toastExtracted, t.canvas.toastNoMatch]
  );

  const loadSamplePlot = useCallback(
    (id: SamplePlotId) => {
      const sample = generateSamplePlot(id);
      setActiveSampleId(id);
      setImageBuffer(sample.imageBuffer);
      setImageMeta({
        name: sample.descriptor.fileName,
        width: sample.imageBuffer.width,
        height: sample.imageBuffer.height,
        source: 'sample',
      });
      setCalibrationConfig({
        ...sample.descriptor.defaultConfig,
        x1: { ...sample.descriptor.defaultConfig.x1, pixel: null },
        x2: { ...sample.descriptor.defaultConfig.x2, pixel: null },
        y1: { ...sample.descriptor.defaultConfig.y1, pixel: null },
        y2: { ...sample.descriptor.defaultConfig.y2, pixel: null },
      });
      setSelectedAnchor('x1');
      setRoi(null);
      exclusionMaskRef.current = new Uint8Array(
        sample.imageBuffer.width * sample.imageBuffer.height
      );
      setHasMask(false);
      setMaskVersion((v) => v + 1);
      setLastMatchedPx(null);

      const initialSeries = makeInitialSeries(
        sample.descriptor.curves.map((c) => ({ name: c.name, color: c.color }))
      );
      setSeriesList(initialSeries);
      setActiveSeriesId(initialSeries[0]!.id);
      setSelectedPointId(null);

      setExtractParams({
        ...DEFAULT_EXTRACTION_PARAMS,
        resampleMode: sample.descriptor.defaultConfig.xScale === 'log10' ? 'log10' : 'linear',
        resampleCount: 60,
      });

      setActiveTool('calibrate');
      setRightTab('calibrate');
    },
    []
  );

  // Load Buck Semi-Log sample automatically on initial mount for zero-friction first impression
  useEffect(() => {
    loadSamplePlot('buck-efficiency');
  }, [loadSamplePlot]);

  const loadExternalImage = useCallback(
    async (file: Blob, name: string, source: 'upload' | 'paste') => {
      try {
        const buf = await decodeImageFileToBuffer(file);
        setActiveSampleId(null);
        setImageBuffer(buf);
        setImageMeta({ name, width: buf.width, height: buf.height, source });
        setCalibrationConfig(createDefaultCalibrationConfig());
        setSelectedAnchor('x1');
        setRoi(null);
        exclusionMaskRef.current = new Uint8Array(buf.width * buf.height);
        setHasMask(false);
        setMaskVersion((v) => v + 1);
        setLastMatchedPx(null);
        const fresh = makeInitialSeries();
        setSeriesList(fresh);
        setActiveSeriesId(fresh[0]!.id);
        setSelectedPointId(null);
        setActiveTool('calibrate');
        setRightTab('calibrate');
        showToast(
          source === 'paste'
            ? t.canvas.toastPasted
            : fmtTemplate(t.canvas.toastLoaded, { name })
        );
      } catch {
        // Ignore non-image clipboard/file errors cleanly
      }
    },
    [showToast, t.canvas.toastLoaded, t.canvas.toastPasted]
  );

  // Global Ctrl+V clipboard image paste
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const blob = item.getAsFile();
          if (blob) {
            e.preventDefault();
            void loadExternalImage(blob, `clipboard_${Date.now()}.png`, 'paste');
            break;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [loadExternalImage]);

  // Global keyboard shortcuts & ±0.5px Arrow key micro-nudge
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (document.querySelector('dialog[open]')) {
        return;
      }
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }

      // Arrow key ±0.5px sub-pixel nudge (Shift: ±5px)
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        const step = e.shiftKey ? 5.0 : 0.5;
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;

        if (activeTool === 'calibrate') {
          const anchor = calibrationConfig[selectedAnchor];
          if (anchor.pixel && imageBuffer) {
            e.preventDefault();
            const nx = Math.max(0, Math.min(imageBuffer.width - 1, anchor.pixel.x + dx));
            const ny = Math.max(0, Math.min(imageBuffer.height - 1, anchor.pixel.y + dy));
            setCalibrationConfig((prev) => ({
              ...prev,
              [selectedAnchor]: { ...prev[selectedAnchor], pixel: { x: nx, y: ny } },
            }));
          }
          return;
        }

        if (selectedPointId && imageBuffer) {
          const pt = activeSeries.points.find((p) => p.id === selectedPointId);
          if (pt) {
            e.preventDefault();
            const nx = Math.max(0, Math.min(imageBuffer.width - 1, pt.px + dx));
            const ny = Math.max(0, Math.min(imageBuffer.height - 1, pt.py + dy));
            const mapped = calibrationModel
              ? calibrationModel.pixelToData({ x: nx, y: ny })
              : { x: nx, y: ny };
            setSeriesList((prev) =>
              prev.map((s) =>
                s.id === activeSeries.id
                  ? {
                      ...s,
                      points: s.points.map((p) =>
                        p.id === selectedPointId
                          ? { ...p, px: nx, py: ny, x: mapped.x, y: mapped.y, manual: true }
                          : p
                      ),
                    }
                  : s
              )
            );
          }
          return;
        }
      }

      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const key = e.key.toLowerCase();
      if (key === 'v') setActiveTool('pan');
      else if (key === 'c') {
        setActiveTool('calibrate');
        setRightTab('calibrate');
      } else if (key === 'r') {
        setActiveTool('roi');
        setRightTab('extract');
      } else if (key === 'i') {
        setActiveTool('eyedropper');
        setRightTab('extract');
      } else if (key === 'b') {
        setActiveTool('maskBrush');
        setRightTab('extract');
      } else if (key === 'e') {
        setActiveTool('maskEraser');
        setRightTab('extract');
      } else if (key === 'a') setActiveTool('editPoints');
      else if (key === 'd') setActiveTool('deletePoints');
      else if (key === 'f') canvasRef.current?.fitView();
      else if (key === '1') canvasRef.current?.resetZoom();
      else if (key === '?' || key === '/') setShortcutsOpen((o) => !o);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTool, calibrationConfig, selectedAnchor, imageBuffer, selectedPointId, activeSeries, calibrationModel]);

  const handlePlaceAnchor = useCallback(
    (id: AnchorId, pt: PixelPoint, advance: boolean) => {
      setCalibrationConfig((prev) => {
        const next: CalibrationConfig = {
          ...prev,
          [id]: { ...prev[id], pixel: pt },
        };
        if (advance) {
          const curIdx = ANCHOR_SEQ.indexOf(id);
          const nextUnplaced = ANCHOR_SEQ.slice(curIdx + 1).find((k) => !next[k].pixel);
          if (nextUnplaced) {
            setSelectedAnchor(nextUnplaced);
          } else {
            const anyUnplaced = ANCHOR_SEQ.find((k) => !next[k].pixel);
            if (anyUnplaced) setSelectedAnchor(anyUnplaced);
          }
        }
        return next;
      });
    },
    []
  );

  const handleAutoSnapSample = useCallback(() => {
    if (!activeSampleId) return;
    const desc = SAMPLE_PLOTS[activeSampleId];
    setCalibrationConfig((prev) => ({
      ...prev,
      x1: { ...prev.x1, pixel: { ...desc.presetAnchors.x1 } },
      x2: { ...prev.x2, pixel: { ...desc.presetAnchors.x2 } },
      y1: { ...prev.y1, pixel: { ...desc.presetAnchors.y1 } },
      y2: { ...prev.y2, pixel: { ...desc.presetAnchors.y2 } },
    }));
    setRoi({ ...desc.recommendedRoi });
    setRightTab('extract');
    setActiveTool('eyedropper');
  }, [activeSampleId]);

  const handleResetAnchors = useCallback(() => {
    setCalibrationConfig((prev) => ({
      ...prev,
      x1: { ...prev.x1, pixel: null },
      x2: { ...prev.x2, pixel: null },
      y1: { ...prev.y1, pixel: null },
      y2: { ...prev.y2, pixel: null },
    }));
    setSelectedAnchor('x1');
  }, []);

  const handleEyedropperPick = useCallback(
    (pt: PixelPoint) => {
      if (!imageBuffer) return;
      const sampled = sampleCurveColorFromImage(imageBuffer, pt.x, pt.y, 3);
      runExtractionForSeries(activeSeries.id, sampled.rgb, sampled.bestPixel);
      setRightTab('extract');
    },
    [imageBuffer, activeSeries.id, runExtractionForSeries]
  );

  const handleChangeExtractParams = useCallback(
    (next: ExtractionParams) => {
      setExtractParams(next);
      if (activeSeries.targetRgb) {
        runExtractionForSeries(activeSeries.id, activeSeries.targetRgb, activeSeries.seedPixel, next);
      }
    },
    [activeSeries, runExtractionForSeries]
  );

  const handleChangeRoi = useCallback(
    (nextRoi: ROI | null) => {
      setRoi(nextRoi);
      if (activeSeries.targetRgb) {
        runExtractionForSeries(
          activeSeries.id,
          activeSeries.targetRgb,
          activeSeries.seedPixel,
          undefined,
          nextRoi
        );
      }
    },
    [activeSeries, runExtractionForSeries]
  );

  const handleFitRoiToAxes = useCallback(() => {
    if (!calibrationModel || !imageBuffer) return;
    const b = calibrationModel.getPlotBoundsPixels();
    const x = Math.max(0, Math.floor(b.minX) + 1);
    const y = Math.max(0, Math.floor(b.minY) + 1);
    const x2 = Math.min(imageBuffer.width - 1, Math.ceil(b.maxX) - 1);
    const y2 = Math.min(imageBuffer.height - 1, Math.ceil(b.maxY) - 1);
    if (x2 > x + 10 && y2 > y + 10) {
      handleChangeRoi({ x, y, width: x2 - x, height: y2 - y });
    }
  }, [calibrationModel, imageBuffer, handleChangeRoi]);

  const handleMaskStrokeEnd = useCallback(() => {
    if (exclusionMaskRef.current) {
      let anySet = false;
      for (let i = 0; i < exclusionMaskRef.current.length; i++) {
        if (exclusionMaskRef.current[i] === 1) {
          anySet = true;
          break;
        }
      }
      setHasMask(anySet);
    }
    setMaskVersion((v) => v + 1);
    if (activeSeries.targetRgb) {
      runExtractionForSeries(activeSeries.id, activeSeries.targetRgb, activeSeries.seedPixel);
    }
  }, [activeSeries, runExtractionForSeries]);

  const handleClearMask = useCallback(() => {
    if (exclusionMaskRef.current) {
      exclusionMaskRef.current.fill(0);
    }
    setHasMask(false);
    setMaskVersion((v) => v + 1);
    if (activeSeries.targetRgb) {
      runExtractionForSeries(activeSeries.id, activeSeries.targetRgb, activeSeries.seedPixel);
    }
  }, [activeSeries, runExtractionForSeries]);

  const handleAddManualPoint = useCallback(
    (pt: PixelPoint) => {
      const mapped = calibrationModel ? calibrationModel.pixelToData(pt) : { x: pt.x, y: pt.y };
      const newId = `m_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setSeriesList((prev) =>
        prev.map((s) =>
          s.id === activeSeries.id
            ? {
                ...s,
                points: [
                  ...s.points,
                  { id: newId, px: pt.x, py: pt.y, x: mapped.x, y: mapped.y, manual: true },
                ],
              }
            : s
        )
      );
      setSelectedPointId(newId);
    },
    [calibrationModel, activeSeries.id]
  );

  const handleMovePoint = useCallback(
    (seriesId: string, pointId: string, pt: PixelPoint) => {
      const mapped = calibrationModel ? calibrationModel.pixelToData(pt) : { x: pt.x, y: pt.y };
      setSeriesList((prev) =>
        prev.map((s) =>
          s.id === seriesId
            ? {
                ...s,
                points: s.points.map((p) =>
                  p.id === pointId
                    ? { ...p, px: pt.x, py: pt.y, x: mapped.x, y: mapped.y, manual: true }
                    : p
                ),
              }
            : s
        )
      );
    },
    [calibrationModel]
  );

  const handleDeletePoints = useCallback((seriesId: string, pointIds: string[]) => {
    const removeSet = new Set(pointIds);
    setSeriesList((prev) =>
      prev.map((s) =>
        s.id === seriesId ? { ...s, points: s.points.filter((p) => !removeSet.has(p.id)) } : s
      )
    );
    setSelectedPointId((prev) => (prev && removeSet.has(prev) ? null : prev));
  }, []);

  const handleAddSeries = () => {
    const idx = seriesList.length + 1;
    const newId = `series_${Date.now()}`;
    const color = SERIES_PALETTE[(idx - 1) % SERIES_PALETTE.length]!;
    setSeriesList((prev) => [
      ...prev,
      {
        id: newId,
        name: `Series ${idx}`,
        color,
        targetRgb: null,
        seedPixel: null,
        visible: true,
        points: [],
      },
    ]);
    setActiveSeriesId(newId);
    setSelectedPointId(null);
  };

  const handleDeleteSeries = (id: string) => {
    if (seriesList.length <= 1) return;
    setSeriesList((prev) => {
      const remaining = prev.filter((s) => s.id !== id);
      if (activeSeriesId === id && remaining[0]) {
        setActiveSeriesId(remaining[0].id);
      }
      return remaining;
    });
  };

  const rightTabs: { id: RightTab; label: string; icon: React.ReactNode }[] = [
    { id: 'calibrate', label: t.tabs.calibrate, icon: <Compass className="w-3.5 h-3.5" /> },
    { id: 'extract', label: t.tabs.extract, icon: <Sparkles className="w-3.5 h-3.5" /> },
    { id: 'export', label: t.tabs.export, icon: <Code2 className="w-3.5 h-3.5" /> },
    { id: 'table', label: t.tabs.table, icon: <Table2 className="w-3.5 h-3.5" /> },
  ];

  return (
    <div className="h-screen w-screen flex flex-col bg-[#0a0e17] text-slate-100 overflow-hidden">
      <TopBar
        t={t}
        locale={locale}
        onToggleLocale={() => setLocale((l) => (l === 'zh' ? 'en' : 'zh'))}
        activeSampleId={activeSampleId}
        onLoadSample={loadSamplePlot}
        onUploadFile={(file) => void loadExternalImage(file, file.name, 'upload')}
        calibrationResult={calibrationResult}
        onOpenShortcuts={() => setShortcutsOpen(true)}
      />

      <div className="flex-1 min-h-0 flex overflow-hidden">
        <LeftSidebar
          t={t}
          activeTool={activeTool}
          onSelectTool={(tool) => {
            setActiveTool(tool);
            if (tool === 'calibrate') setRightTab('calibrate');
            if (tool === 'roi' || tool === 'eyedropper' || tool === 'maskBrush' || tool === 'maskEraser') {
              setRightTab('extract');
            }
          }}
          seriesList={seriesList}
          activeSeriesId={activeSeries.id}
          onSelectSeries={(id) => {
            setActiveSeriesId(id);
            setSelectedPointId(null);
          }}
          onAddSeries={handleAddSeries}
          onRenameSeries={(id, name) =>
            setSeriesList((prev) => prev.map((s) => (s.id === id ? { ...s, name } : s)))
          }
          onChangeSeriesColor={(id, color) =>
            setSeriesList((prev) => prev.map((s) => (s.id === id ? { ...s, color } : s)))
          }
          onToggleSeriesVisible={(id) =>
            setSeriesList((prev) =>
              prev.map((s) => (s.id === id ? { ...s, visible: !s.visible } : s))
            )
          }
          onClearSeriesPoints={(id) =>
            setSeriesList((prev) =>
              prev.map((s) => (s.id === id ? { ...s, points: [], targetRgb: null, seedPixel: null } : s))
            )
          }
          onDeleteSeries={handleDeleteSeries}
          layers={layers}
          onChangeLayers={setLayers}
        />

        <CanvasWorkspace
          ref={canvasRef}
          t={t}
          imageBuffer={imageBuffer}
          activeTool={activeTool}
          layers={layers}
          calibrationConfig={calibrationConfig}
          calibrationModel={calibrationModel}
          selectedAnchor={selectedAnchor}
          onSelectAnchor={setSelectedAnchor}
          onPlaceAnchor={handlePlaceAnchor}
          roi={roi}
          onChangeRoi={handleChangeRoi}
          exclusionMask={exclusionMaskRef.current}
          maskVersion={maskVersion}
          brushRadius={brushRadius}
          onMaskStrokeEnd={handleMaskStrokeEnd}
          seriesList={seriesList}
          activeSeriesId={activeSeries.id}
          selectedPointId={selectedPointId}
          onSelectPoint={setSelectedPointId}
          onEyedropperPick={handleEyedropperPick}
          onAddManualPoint={handleAddManualPoint}
          onMovePoint={handleMovePoint}
          onDeletePoints={handleDeletePoints}
          onDropFile={(file) => void loadExternalImage(file, file.name, 'upload')}
          onLoadQuickSample={() => loadSamplePlot('buck-efficiency')}
        />

        {/* Right Inspector Drawer */}
        <aside className="w-[344px] shrink-0 border-l border-slate-800/90 bg-[#0d121d] flex flex-col overflow-hidden">
          <div className="grid grid-cols-4 border-b border-slate-800/90 bg-[#0a0f19] shrink-0">
            {rightTabs.map((tab) => {
              const active = rightTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={`tab-${tab.id}`}
                  onClick={() => setRightTab(tab.id)}
                  className={`flex items-center justify-center gap-1.5 py-2.5 text-xs font-medium transition-colors border-b-2 cursor-pointer ${
                    active
                      ? 'border-sky-400 text-sky-300 bg-[#0d121d]'
                      : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-900/50'
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto p-3">
            {rightTab === 'calibrate' && (
              <CalibrationPanel
                t={t}
                config={calibrationConfig}
                result={calibrationResult}
                selectedAnchor={selectedAnchor}
                onSelectAnchor={(id) => {
                  setSelectedAnchor(id);
                  setActiveTool('calibrate');
                }}
                onChangeConfig={setCalibrationConfig}
                onResetAnchors={handleResetAnchors}
                canAutoSnapSample={activeSampleId !== null}
                onAutoSnapSample={handleAutoSnapSample}
              />
            )}

            {rightTab === 'extract' && (
              <ExtractPanel
                t={t}
                activeSeries={activeSeries}
                seriesList={seriesList}
                calibrationConfig={calibrationConfig}
                isCalibrated={calibrationModel !== null}
                params={extractParams}
                onChangeParams={handleChangeExtractParams}
                roi={roi}
                onFitRoiToAxes={handleFitRoiToAxes}
                onClearRoi={() => handleChangeRoi(null)}
                hasMask={hasMask}
                onClearMask={handleClearMask}
                brushRadius={brushRadius}
                onChangeBrushRadius={setBrushRadius}
                onStartEyedropper={() => setActiveTool('eyedropper')}
                onReExtractActive={() => {
                  if (activeSeries.targetRgb) {
                    runExtractionForSeries(
                      activeSeries.id,
                      activeSeries.targetRgb,
                      activeSeries.seedPixel
                    );
                  }
                }}
                lastMatchedPx={lastMatchedPx}
              />
            )}

            {rightTab === 'export' && (
              <ExportPanel
                t={t}
                seriesList={seriesList}
                calibrationConfig={calibrationConfig}
                calibrationModel={calibrationModel}
                imageMeta={imageMeta}
              />
            )}

            {rightTab === 'table' && (
              <DataTablePanel
                t={t}
                activeSeries={activeSeries}
                calibrationConfig={calibrationConfig}
                selectedPointId={selectedPointId}
                onSelectPoint={setSelectedPointId}
                onDeletePoint={(ptId) => handleDeletePoints(activeSeries.id, [ptId])}
              />
            )}
          </div>
        </aside>
      </div>

      {/* Subtle Floating Toast */}
      {toast && (
        <div
          data-testid="toast-banner"
          className="pointer-events-none fixed bottom-14 left-1/2 -translate-x-1/2 z-50 px-3.5 py-1.5 rounded-full bg-slate-900/95 border border-sky-400/40 text-sky-100 text-xs shadow-xl backdrop-blur-sm"
        >
          {toast}
        </div>
      )}

      <ShortcutsModal
        t={t}
        open={shortcutsOpen}
        onClose={() => setShortcutsOpen(false)}
      />
    </div>
  );
};

export default App;
