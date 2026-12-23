import React, { useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Maximize2, ZoomIn, ZoomOut, UploadCloud } from 'lucide-react';
import { formatNumber } from '../core/exporters';
import { rgbToHex, rgbToLab } from '../core/colorSpace';
import type {
  AnchorId,
  CalibrationConfig,
  CalibrationModel,
  DataSeries,
  ImageBuffer,
  PixelPoint,
  RGB,
  ROI,
} from '../core/types';
import { fmtTemplate, type Translations } from '../i18n';
import type { LayerVisibility, WorkbenchTool } from './LeftSidebar';

export interface CanvasWorkspaceHandle {
  fitView: () => void;
  resetZoom: () => void;
}

interface CanvasWorkspaceProps {
  t: Translations;
  imageBuffer: ImageBuffer | null;
  activeTool: WorkbenchTool;
  layers: LayerVisibility;
  calibrationConfig: CalibrationConfig;
  calibrationModel: CalibrationModel | null;
  selectedAnchor: AnchorId;
  onSelectAnchor: (id: AnchorId) => void;
  onPlaceAnchor: (id: AnchorId, pt: PixelPoint, advance: boolean) => void;
  roi: ROI | null;
  onChangeRoi: (roi: ROI | null) => void;
  exclusionMask: Uint8Array | null;
  maskVersion: number;
  brushRadius: number;
  onMaskStrokeEnd: () => void;
  seriesList: DataSeries[];
  activeSeriesId: string;
  selectedPointId: string | null;
  onSelectPoint: (id: string | null) => void;
  onEyedropperPick: (pt: PixelPoint) => void;
  onAddManualPoint: (pt: PixelPoint) => void;
  onMovePoint: (seriesId: string, pointId: string, pt: PixelPoint) => void;
  onDeletePoints: (seriesId: string, pointIds: string[]) => void;
  onDropFile: (file: File) => void;
  onLoadQuickSample: () => void;
}

interface ViewState {
  scale: number;
  tx: number;
  ty: number;
}

const ANCHOR_ORDER: AnchorId[] = ['x1', 'x2', 'y1', 'y2'];

export const CanvasWorkspace = React.forwardRef<CanvasWorkspaceHandle, CanvasWorkspaceProps>(
  (
    {
      t,
      imageBuffer,
      activeTool,
      layers,
      calibrationConfig,
      calibrationModel,
      selectedAnchor,
      onSelectAnchor,
      onPlaceAnchor,
      roi,
      onChangeRoi,
      exclusionMask,
      maskVersion,
      brushRadius,
      onMaskStrokeEnd,
      seriesList,
      activeSeriesId,
      selectedPointId,
      onSelectPoint,
      onEyedropperPick,
      onAddManualPoint,
      onMovePoint,
      onDeletePoints,
      onDropFile,
      onLoadQuickSample,
    },
    ref
  ) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const imgCanvasRef = useRef<HTMLCanvasElement>(null);
    const maskCanvasRef = useRef<HTMLCanvasElement>(null);
    const loupeCanvasRef = useRef<HTMLCanvasElement>(null);

    const [view, setView] = useState<ViewState>({ scale: 1, tx: 40, ty: 40 });
    const [viewportSize, setViewportSize] = useState({ width: 800, height: 600 });
    const [spacePressed, setSpacePressed] = useState(false);
    const [isDraggingFile, setIsDraggingFile] = useState(false);

    const [cursorImg, setCursorImg] = useState<PixelPoint | null>(null);
    const [cursorScreen, setCursorScreen] = useState<PixelPoint | null>(null);
    const [cursorRgb, setCursorRgb] = useState<RGB | null>(null);

    // Interactive drag states
    const panDragRef = useRef<{ startX: number; startY: number; origTx: number; origTy: number } | null>(null);
    const [isPanning, setIsPanning] = useState(false);
    const draggingAnchorRef = useRef<AnchorId | null>(null);
    const draggingPointRef = useRef<{ seriesId: string; pointId: string } | null>(null);
    const maskDrawingRef = useRef<{ active: boolean; lastPt: PixelPoint | null; erase: boolean }>({
      active: false,
      lastPt: null,
      erase: false,
    });
    const [roiDraft, setRoiDraft] = useState<{ start: PixelPoint; current: PixelPoint } | null>(null);
    const [deleteBox, setDeleteBox] = useState<{ start: PixelPoint; current: PixelPoint } | null>(null);

    const fitView = useCallback(() => {
      if (!imageBuffer || !containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const pad = 44;
      const availW = Math.max(120, rect.width - pad * 2);
      const availH = Math.max(120, rect.height - pad * 2);
      const scale = Math.min(availW / imageBuffer.width, availH / imageBuffer.height, 1.4);
      const tx = (rect.width - imageBuffer.width * scale) / 2;
      const ty = (rect.height - imageBuffer.height * scale) / 2;
      setView({ scale, tx, ty });
    }, [imageBuffer]);

    const resetZoom = useCallback(() => {
      if (!imageBuffer || !containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      setView({
        scale: 1,
        tx: (rect.width - imageBuffer.width) / 2,
        ty: (rect.height - imageBuffer.height) / 2,
      });
    }, [imageBuffer]);

    useImperativeHandle(ref, () => ({ fitView, resetZoom }), [fitView, resetZoom]);

    // Observe viewport resize
    useEffect(() => {
      const el = containerRef.current;
      if (!el) return;
      const ro = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (entry) {
          setViewportSize({
            width: entry.contentRect.width,
            height: entry.contentRect.height,
          });
        }
      });
      ro.observe(el);
      return () => ro.disconnect();
    }, []);

    // Spacebar temporary pan
    useEffect(() => {
      const onKeyDown = (e: KeyboardEvent) => {
        if (document.querySelector('dialog[open]')) return;
        if (e.code === 'Space' && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) {
          e.preventDefault();
          setSpacePressed(true);
        }
      };
      const onKeyUp = (e: KeyboardEvent) => {
        if (e.code === 'Space') setSpacePressed(false);
      };
      window.addEventListener('keydown', onKeyDown);
      window.addEventListener('keyup', onKeyUp);
      return () => {
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
      };
    }, []);

    // Render source imageBuffer into image canvas and fit view on new image
    useEffect(() => {
      const canvas = imgCanvasRef.current;
      if (!canvas || !imageBuffer) return;
      canvas.width = imageBuffer.width;
      canvas.height = imageBuffer.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const imgData = new ImageData(
        new Uint8ClampedArray(imageBuffer.data),
        imageBuffer.width,
        imageBuffer.height
      );
      ctx.putImageData(imgData, 0, 0);
      fitView();
    }, [imageBuffer, fitView]);

    // Render exclusion mask canvas whenever mask changes
    const redrawMaskCanvas = useCallback(() => {
      const canvas = maskCanvasRef.current;
      if (!canvas || !imageBuffer) return;
      if (canvas.width !== imageBuffer.width || canvas.height !== imageBuffer.height) {
        canvas.width = imageBuffer.width;
        canvas.height = imageBuffer.height;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (!exclusionMask) return;

      const out = ctx.createImageData(imageBuffer.width, imageBuffer.height);
      const d = out.data;
      for (let i = 0; i < exclusionMask.length; i++) {
        if (exclusionMask[i] === 1) {
          const o = i * 4;
          d[o] = 244;
          d[o + 1] = 63;
          d[o + 2] = 94;
          d[o + 3] = 105;
        }
      }
      ctx.putImageData(out, 0, 0);
    }, [imageBuffer, exclusionMask]);

    useEffect(() => {
      redrawMaskCanvas();
    }, [redrawMaskCanvas, maskVersion]);

    // Wheel zoom centered on cursor (non-passive)
    useEffect(() => {
      const el = containerRef.current;
      if (!el) return;
      const handleWheel = (e: WheelEvent) => {
        if (!imageBuffer) return;
        e.preventDefault();
        const rect = el.getBoundingClientRect();
        const mx = e.clientX - rect.left;
        const my = e.clientY - rect.top;
        const factor = Math.exp(-e.deltaY * 0.0014);
        setView((prev) => {
          const nextScale = Math.max(0.15, Math.min(16, prev.scale * factor));
          const ratio = nextScale / prev.scale;
          return {
            scale: nextScale,
            tx: mx - (mx - prev.tx) * ratio,
            ty: my - (my - prev.ty) * ratio,
          };
        });
      };
      el.addEventListener('wheel', handleWheel, { passive: false });
      return () => el.removeEventListener('wheel', handleWheel);
    }, [imageBuffer]);

    const screenToImage = useCallback(
      (sx: number, sy: number): PixelPoint => ({
        x: (sx - view.tx) / view.scale,
        y: (sy - view.ty) / view.scale,
      }),
      [view]
    );

    const imageToScreen = useCallback(
      (ix: number, iy: number): PixelPoint => ({
        x: view.tx + ix * view.scale,
        y: view.ty + iy * view.scale,
      }),
      [view]
    );

    const clampImgPt = useCallback(
      (pt: PixelPoint): PixelPoint => {
        if (!imageBuffer) return pt;
        return {
          x: Math.max(0, Math.min(imageBuffer.width - 1, pt.x)),
          y: Math.max(0, Math.min(imageBuffer.height - 1, pt.y)),
        };
      },
      [imageBuffer]
    );

    // Paint circle stroke into Uint8Array exclusion mask & directly onto overlay canvas
    const paintMaskSegment = useCallback(
      (from: PixelPoint, to: PixelPoint, erase: boolean) => {
        if (!exclusionMask || !imageBuffer) return;
        const w = imageBuffer.width;
        const h = imageBuffer.height;
        const r = Math.max(2, Math.round(brushRadius));
        const r2 = r * r;
        const dist = Math.hypot(to.x - from.x, to.y - from.y);
        const steps = Math.max(1, Math.ceil(dist / Math.max(1, r * 0.35)));
        const val = erase ? 0 : 1;

        for (let s = 0; s <= steps; s++) {
          const tFrac = steps === 0 ? 0 : s / steps;
          const cx = Math.round(from.x + (to.x - from.x) * tFrac);
          const cy = Math.round(from.y + (to.y - from.y) * tFrac);
          const y0 = Math.max(0, cy - r);
          const y1 = Math.min(h - 1, cy + r);
          const x0 = Math.max(0, cx - r);
          const x1 = Math.min(w - 1, cx + r);
          for (let y = y0; y <= y1; y++) {
            const dy = y - cy;
            const rowOff = y * w;
            for (let x = x0; x <= x1; x++) {
              const dx = x - cx;
              if (dx * dx + dy * dy <= r2) {
                exclusionMask[rowOff + x] = val;
              }
            }
          }
        }

        // Fast incremental draw to visible mask canvas
        const canvas = maskCanvasRef.current;
        const ctx = canvas?.getContext('2d');
        if (ctx) {
          ctx.save();
          ctx.globalCompositeOperation = erase ? 'destination-out' : 'source-over';
          ctx.strokeStyle = 'rgba(244, 63, 94, 0.42)';
          ctx.fillStyle = 'rgba(244, 63, 94, 0.42)';
          ctx.lineWidth = r * 2;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(from.x, from.y);
          ctx.lineTo(to.x, to.y);
          ctx.stroke();
          ctx.restore();
        }
      },
      [exclusionMask, imageBuffer, brushRadius]
    );

    const showLoupe =
      Boolean(imageBuffer) &&
      cursorImg !== null &&
      cursorScreen !== null &&
      !isPanning &&
      !spacePressed &&
      (activeTool === 'calibrate' ||
        activeTool === 'eyedropper' ||
        activeTool === 'editPoints' ||
        activeTool === 'deletePoints');

    // Render 10x live pixel-level crosshair Loupe
    useEffect(() => {
      if (!showLoupe || !cursorImg || !imgCanvasRef.current || !loupeCanvasRef.current) return;
      const loupeCanvas = loupeCanvasRef.current;
      const ctx = loupeCanvas.getContext('2d');
      if (!ctx) return;

      const size = 150; // 15 x 15 pixels @ 10x zoom
      const zoom = 10;
      const gridCells = 15;
      const half = 7;

      ctx.clearRect(0, 0, size, size);
      ctx.fillStyle = '#090d16';
      ctx.fillRect(0, 0, size, size);

      const srcX = Math.floor(cursorImg.x) - half;
      const srcY = Math.floor(cursorImg.y) - half;

      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(
        imgCanvasRef.current,
        srcX,
        srcY,
        gridCells,
        gridCells,
        0,
        0,
        size,
        size
      );

      // Subtle pixel grid
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
      ctx.lineWidth = 1;
      for (let i = 1; i < gridCells; i++) {
        const p = i * zoom + 0.5;
        ctx.beginPath();
        ctx.moveTo(p, 0);
        ctx.lineTo(p, size);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, p);
        ctx.lineTo(size, p);
        ctx.stroke();
      }

      // Crosshair lines centered on the exact pixel
      const center = half * zoom + zoom / 2;
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(center, 0);
      ctx.lineTo(center, half * zoom - 2);
      ctx.moveTo(center, (half + 1) * zoom + 2);
      ctx.lineTo(center, size);
      ctx.moveTo(0, center);
      ctx.lineTo(half * zoom - 2, center);
      ctx.moveTo((half + 1) * zoom + 2, center);
      ctx.lineTo(size, center);
      ctx.stroke();

      ctx.strokeStyle = activeTool === 'calibrate' ? '#38bdf8' : '#34d399';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(center, 0);
      ctx.lineTo(center, half * zoom - 2);
      ctx.moveTo(center, (half + 1) * zoom + 2);
      ctx.lineTo(center, size);
      ctx.moveTo(0, center);
      ctx.lineTo(half * zoom - 2, center);
      ctx.moveTo((half + 1) * zoom + 2, center);
      ctx.lineTo(size, center);
      ctx.stroke();

      // Highlight center target pixel square
      ctx.strokeStyle = activeTool === 'calibrate' ? '#38bdf8' : '#34d399';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(half * zoom + 0.5, half * zoom + 0.5, zoom - 1, zoom - 1);
    }, [showLoupe, cursorImg, activeTool, imageBuffer]);

    const updateCursorTelemetry = (e: React.PointerEvent<HTMLDivElement>) => {
      if (!containerRef.current || !imageBuffer) return null;
      const rect = containerRef.current.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const imgPt = screenToImage(sx, sy);

      const inside =
        imgPt.x >= 0 &&
        imgPt.y >= 0 &&
        imgPt.x < imageBuffer.width &&
        imgPt.y < imageBuffer.height;

      if (inside) {
        setCursorScreen({ x: sx, y: sy });
        setCursorImg(imgPt);
        const ix = Math.floor(imgPt.x);
        const iy = Math.floor(imgPt.y);
        const off = (iy * imageBuffer.width + ix) * 4;
        setCursorRgb([
          imageBuffer.data[off] ?? 0,
          imageBuffer.data[off + 1] ?? 0,
          imageBuffer.data[off + 2] ?? 0,
        ]);
      } else {
        setCursorImg(null);
        setCursorScreen(null);
        setCursorRgb(null);
      }
      return { sx, sy, imgPt, inside };
    };

    const activeSeries = seriesList.find((s) => s.id === activeSeriesId) ?? seriesList[0];

    const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
      if (!imageBuffer || !containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const imgPt = screenToImage(sx, sy);

      // Middle click or Space+Left click or Pan tool -> pan viewport
      if (e.button === 1 || (e.button === 0 && (spacePressed || activeTool === 'pan'))) {
        e.currentTarget.setPointerCapture(e.pointerId);
        panDragRef.current = { startX: sx, startY: sy, origTx: view.tx, origTy: view.ty };
        setIsPanning(true);
        return;
      }

      if (e.button !== 0) return;

      const clamped = clampImgPt(imgPt);
      const roundedHalf: PixelPoint = {
        x: Math.round(clamped.x * 2) / 2,
        y: Math.round(clamped.y * 2) / 2,
      };

      if (activeTool === 'calibrate') {
        const selectedUnplaced = !calibrationConfig[selectedAnchor].pixel;
        // Only drag existing anchors once the active anchor is already placed (avoids hijacking Y1 at shared X1/Y1 origin!)
        if (!selectedUnplaced) {
          // Prefer grabbing the currently selected anchor if overlapping (e.g. shared origin)
          const searchOrder: AnchorId[] = [
            selectedAnchor,
            ...ANCHOR_ORDER.filter((id) => id !== selectedAnchor),
          ];
          for (const id of searchOrder) {
            const anchorPx = calibrationConfig[id].pixel;
            if (!anchorPx) continue;
            const sc = imageToScreen(anchorPx.x, anchorPx.y);
            if (Math.hypot(sc.x - sx, sc.y - sy) <= 13) {
              e.currentTarget.setPointerCapture(e.pointerId);
              onSelectAnchor(id);
              draggingAnchorRef.current = id;
              return;
            }
          }
        }
        onPlaceAnchor(selectedAnchor, roundedHalf, true);
        return;
      }

      if (activeTool === 'roi') {
        e.currentTarget.setPointerCapture(e.pointerId);
        setRoiDraft({ start: clamped, current: clamped });
        return;
      }

      if (activeTool === 'eyedropper') {
        onEyedropperPick(clamped);
        return;
      }

      if (activeTool === 'maskBrush' || activeTool === 'maskEraser') {
        e.currentTarget.setPointerCapture(e.pointerId);
        const erase = activeTool === 'maskEraser';
        maskDrawingRef.current = { active: true, lastPt: clamped, erase };
        paintMaskSegment(clamped, clamped, erase);
        return;
      }

      if (activeTool === 'editPoints' && activeSeries) {
        // Check if grabbing an existing point in active series
        for (const pt of activeSeries.points) {
          const sc = imageToScreen(pt.px, pt.py);
          if (Math.hypot(sc.x - sx, sc.y - sy) <= 10) {
            e.currentTarget.setPointerCapture(e.pointerId);
            onSelectPoint(pt.id);
            draggingPointRef.current = { seriesId: activeSeries.id, pointId: pt.id };
            return;
          }
        }
        onAddManualPoint(roundedHalf);
        return;
      }

      if (activeTool === 'deletePoints' && activeSeries) {
        // Check direct click on a point first
        for (const pt of activeSeries.points) {
          const sc = imageToScreen(pt.px, pt.py);
          if (Math.hypot(sc.x - sx, sc.y - sy) <= 10) {
            onDeletePoints(activeSeries.id, [pt.id]);
            return;
          }
        }
        // Otherwise start box selection
        e.currentTarget.setPointerCapture(e.pointerId);
        setDeleteBox({ start: clamped, current: clamped });
      }
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
      const info = updateCursorTelemetry(e);
      if (!info || !imageBuffer) return;

      if (panDragRef.current) {
        const dx = info.sx - panDragRef.current.startX;
        const dy = info.sy - panDragRef.current.startY;
        setView((prev) => ({
          ...prev,
          tx: panDragRef.current!.origTx + dx,
          ty: panDragRef.current!.origTy + dy,
        }));
        return;
      }

      const clamped = clampImgPt(info.imgPt);

      if (draggingAnchorRef.current) {
        const snapped: PixelPoint = {
          x: Math.round(clamped.x * 2) / 2,
          y: Math.round(clamped.y * 2) / 2,
        };
        onPlaceAnchor(draggingAnchorRef.current, snapped, false);
        return;
      }

      if (draggingPointRef.current) {
        const snapped: PixelPoint = {
          x: Math.round(clamped.x * 2) / 2,
          y: Math.round(clamped.y * 2) / 2,
        };
        onMovePoint(draggingPointRef.current.seriesId, draggingPointRef.current.pointId, snapped);
        return;
      }

      if (maskDrawingRef.current.active) {
        const prev = maskDrawingRef.current.lastPt ?? clamped;
        paintMaskSegment(prev, clamped, maskDrawingRef.current.erase);
        maskDrawingRef.current.lastPt = clamped;
        return;
      }

      if (roiDraft) {
        setRoiDraft((prev) => (prev ? { ...prev, current: clamped } : null));
        return;
      }

      if (deleteBox) {
        setDeleteBox((prev) => (prev ? { ...prev, current: clamped } : null));
      }
    };

    const handlePointerUp = () => {
      if (panDragRef.current) {
        panDragRef.current = null;
        setIsPanning(false);
      }
      if (draggingAnchorRef.current) {
        draggingAnchorRef.current = null;
      }
      if (draggingPointRef.current) {
        draggingPointRef.current = null;
      }
      if (maskDrawingRef.current.active) {
        maskDrawingRef.current = { active: false, lastPt: null, erase: false };
        onMaskStrokeEnd();
      }
      if (roiDraft) {
        const x0 = Math.min(roiDraft.start.x, roiDraft.current.x);
        const y0 = Math.min(roiDraft.start.y, roiDraft.current.y);
        const w = Math.abs(roiDraft.current.x - roiDraft.start.x);
        const h = Math.abs(roiDraft.current.y - roiDraft.start.y);
        if (w >= 12 && h >= 12) {
          onChangeRoi({ x: x0, y: y0, width: w, height: h });
        }
        setRoiDraft(null);
      }
      if (deleteBox && activeSeries) {
        const x0 = Math.min(deleteBox.start.x, deleteBox.current.x);
        const x1 = Math.max(deleteBox.start.x, deleteBox.current.x);
        const y0 = Math.min(deleteBox.start.y, deleteBox.current.y);
        const y1 = Math.max(deleteBox.start.y, deleteBox.current.y);
        const toRemove = activeSeries.points
          .filter((p) => p.px >= x0 && p.px <= x1 && p.py >= y0 && p.py <= y1)
          .map((p) => p.id);
        if (toRemove.length > 0) {
          onDeletePoints(activeSeries.id, toRemove);
        }
        setDeleteBox(null);
      }
    };

    // Active ROI rectangle to display (draft overrides saved)
    const activeRoi: ROI | null = roiDraft
      ? {
          x: Math.min(roiDraft.start.x, roiDraft.current.x),
          y: Math.min(roiDraft.start.y, roiDraft.current.y),
          width: Math.abs(roiDraft.current.x - roiDraft.start.x),
          height: Math.abs(roiDraft.current.y - roiDraft.start.y),
        }
      : roi;

    // Context instruction banner text
    let bannerText = '';
    if (activeTool === 'calibrate') {
      const allSet =
        calibrationConfig.x1.pixel &&
        calibrationConfig.x2.pixel &&
        calibrationConfig.y1.pixel &&
        calibrationConfig.y2.pixel;
      bannerText = allSet
        ? t.calibration.allAnchorsSetBanner
        : fmtTemplate(t.calibration.nextAnchorBanner, {
            anchor: selectedAnchor.toUpperCase(),
            value: calibrationConfig[selectedAnchor].value,
          });
    } else if (activeTool === 'roi') {
      bannerText = t.canvas.roiInstruction;
    } else if (activeTool === 'eyedropper') {
      bannerText = t.canvas.eyedropperInstruction;
    } else if (activeTool === 'editPoints') {
      bannerText = t.canvas.editInstruction;
    } else if (activeTool === 'deletePoints') {
      bannerText = t.canvas.deleteInstruction;
    } else if (activeTool === 'maskBrush' || activeTool === 'maskEraser') {
      bannerText = t.canvas.maskInstruction;
    }

    const cursorClass =
      isPanning || spacePressed || activeTool === 'pan'
        ? isPanning
          ? 'cursor-grabbing'
          : 'cursor-grab'
        : activeTool === 'maskBrush' || activeTool === 'maskEraser'
          ? 'cursor-none'
          : 'cursor-crosshair';

    // Compute live calibrated cursor data coordinates
    const cursorData = cursorImg && calibrationModel ? calibrationModel.pixelToData(cursorImg) : null;
    const cursorLab = cursorRgb ? rgbToLab(cursorRgb[0], cursorRgb[1], cursorRgb[2]) : null;

    // Smart floating Loupe position (never clips off viewport edge)
    const loupeW = 166;
    const loupeH = 204;
    let loupeLeft = 0;
    let loupeTop = 0;
    if (cursorScreen) {
      loupeLeft =
        cursorScreen.x + 26 + loupeW > viewportSize.width
          ? Math.max(8, cursorScreen.x - loupeW - 22)
          : cursorScreen.x + 26;
      loupeTop = Math.max(
        48,
        Math.min(viewportSize.height - loupeH - 44, cursorScreen.y - loupeH / 2)
      );
    }

    // Calibrated plot parallelogram corners (shows 2D tilt alignment directly on canvas!)
    const affineCorners = calibrationModel
      ? [
          calibrationModel.dataToPixel({
            x: calibrationConfig.x1.value,
            y: calibrationConfig.y1.value,
          }),
          calibrationModel.dataToPixel({
            x: calibrationConfig.x2.value,
            y: calibrationConfig.y1.value,
          }),
          calibrationModel.dataToPixel({
            x: calibrationConfig.x2.value,
            y: calibrationConfig.y2.value,
          }),
          calibrationModel.dataToPixel({
            x: calibrationConfig.x1.value,
            y: calibrationConfig.y2.value,
          }),
        ].filter((c): c is PixelPoint => c !== null)
      : [];

    return (
      <main
        ref={containerRef}
        data-testid="canvas-workspace"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={() => {
          setCursorImg(null);
          setCursorScreen(null);
          setCursorRgb(null);
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDraggingFile(true);
        }}
        onDragLeave={() => setIsDraggingFile(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDraggingFile(false);
          const file = e.dataTransfer.files[0];
          if (file && file.type.startsWith('image/')) {
            onDropFile(file);
          }
        }}
        className={`relative flex-1 min-w-0 h-full overflow-hidden canvas-backdrop select-none ${cursorClass}`}
      >
        {/* Empty state */}
        {!imageBuffer && (
          <div className="absolute inset-0 flex items-center justify-center p-8">
            <div className="max-w-md text-center space-y-3 rounded-2xl border border-slate-800 bg-[#0d121d]/90 p-8 shadow-2xl">
              <UploadCloud className="w-10 h-10 text-sky-400 mx-auto" />
              <h2 className="text-base font-semibold text-slate-100">{t.canvas.emptyTitle}</h2>
              <p className="text-xs text-slate-400 leading-relaxed">{t.canvas.emptyDesc}</p>
              <button
                type="button"
                onClick={onLoadQuickSample}
                className="mt-2 px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs cursor-pointer"
              >
                {t.samples.buck}
              </button>
            </div>
          </div>
        )}

        {/* Transformed Image & Mask Canvases */}
        {imageBuffer && (
          <div
            style={{
              transform: `translate3d(${view.tx}px, ${view.ty}px, 0) scale(${view.scale})`,
              transformOrigin: '0 0',
              width: imageBuffer.width,
              height: imageBuffer.height,
            }}
            className="absolute top-0 left-0 pointer-events-none shadow-[0_18px_50px_rgba(0,0,0,0.65)] ring-1 ring-slate-700/80"
          >
            <canvas
              ref={imgCanvasRef}
              style={{
                opacity: layers.imageOpacity,
                imageRendering: view.scale >= 3 ? 'pixelated' : 'auto',
              }}
              className="block w-full h-full"
            />
            <canvas
              ref={maskCanvasRef}
              style={{
                display: layers.mask ? 'block' : 'none',
                imageRendering: 'pixelated',
              }}
              className="absolute inset-0 w-full h-full"
            />
          </div>
        )}

        {/* Razor-sharp Screen-Space Vector Overlay SVG */}
        {imageBuffer && (
          <svg
            className="absolute inset-0 w-full h-full pointer-events-none"
            width={viewportSize.width}
            height={viewportSize.height}
          >
            {/* Calibrated Affine Parallelogram */}
            {layers.axes && affineCorners.length === 4 && (
              <polygon
                points={affineCorners
                  .map((c) => {
                    const s = imageToScreen(c.x, c.y);
                    return `${s.x},${s.y}`;
                  })
                  .join(' ')}
                fill="rgba(56, 189, 248, 0.03)"
                stroke="rgba(56, 189, 248, 0.35)"
                strokeWidth={1}
                strokeDasharray="4 4"
              />
            )}

            {/* Calibration Axis Lines X1-X2 & Y1-Y2 */}
            {layers.axes && calibrationConfig.x1.pixel && calibrationConfig.x2.pixel && (() => {
              const p1 = imageToScreen(calibrationConfig.x1.pixel.x, calibrationConfig.x1.pixel.y);
              const p2 = imageToScreen(calibrationConfig.x2.pixel.x, calibrationConfig.x2.pixel.y);
              return (
                <line
                  x1={p1.x}
                  y1={p1.y}
                  x2={p2.x}
                  y2={p2.y}
                  stroke="#38bdf8"
                  strokeWidth={1.75}
                  strokeDasharray="6 3"
                />
              );
            })()}
            {layers.axes && calibrationConfig.y1.pixel && calibrationConfig.y2.pixel && (() => {
              const p1 = imageToScreen(calibrationConfig.y1.pixel.x, calibrationConfig.y1.pixel.y);
              const p2 = imageToScreen(calibrationConfig.y2.pixel.x, calibrationConfig.y2.pixel.y);
              return (
                <line
                  x1={p1.x}
                  y1={p1.y}
                  x2={p2.x}
                  y2={p2.y}
                  stroke="#34d399"
                  strokeWidth={1.75}
                  strokeDasharray="6 3"
                />
              );
            })()}

            {/* Active ROI Rectangle */}
            {layers.roi && activeRoi && (() => {
              const tl = imageToScreen(activeRoi.x, activeRoi.y);
              const br = imageToScreen(activeRoi.x + activeRoi.width, activeRoi.y + activeRoi.height);
              return (
                <g>
                  <rect
                    x={tl.x}
                    y={tl.y}
                    width={br.x - tl.x}
                    height={br.y - tl.y}
                    fill="rgba(34, 211, 238, 0.05)"
                    stroke="#22d3ee"
                    strokeWidth={1.75}
                    strokeDasharray="6 4"
                  />
                  <rect
                    x={tl.x}
                    y={tl.y - 18}
                    width={44}
                    height={16}
                    rx={3}
                    fill="#083344"
                    stroke="#22d3ee"
                    strokeWidth={0.8}
                  />
                  <text
                    x={tl.x + 22}
                    y={tl.y - 7}
                    textAnchor="middle"
                    className="fill-cyan-300 text-[9px] font-mono font-bold"
                  >
                    ROI
                  </text>
                </g>
              );
            })()}

            {/* Delete Marquee Selection Box */}
            {deleteBox && (() => {
              const tl = imageToScreen(
                Math.min(deleteBox.start.x, deleteBox.current.x),
                Math.min(deleteBox.start.y, deleteBox.current.y)
              );
              const br = imageToScreen(
                Math.max(deleteBox.start.x, deleteBox.current.x),
                Math.max(deleteBox.start.y, deleteBox.current.y)
              );
              return (
                <rect
                  x={tl.x}
                  y={tl.y}
                  width={br.x - tl.x}
                  height={br.y - tl.y}
                  fill="rgba(244, 63, 94, 0.16)"
                  stroke="#fb7185"
                  strokeWidth={1.5}
                  strokeDasharray="4 3"
                />
              );
            })()}

            {/* Extracted Series Polylines & Sample Points Overlay */}
            {seriesList.map((series) => {
              if (!series.visible || series.points.length === 0) return null;
              const isAct = series.id === activeSeriesId;
              const sorted = [...series.points].sort((a, b) => a.x - b.x);
              const polylinePts = sorted
                .map((pt) => {
                  const s = imageToScreen(pt.px, pt.py);
                  return `${s.x.toFixed(1)},${s.y.toFixed(1)}`;
                })
                .join(' ');

              return (
                <g key={series.id}>
                  {layers.curves && sorted.length >= 2 && (
                    <>
                      {/* Contrast halo */}
                      <polyline
                        fill="none"
                        stroke="rgba(255,255,255,0.72)"
                        strokeWidth={isAct ? 4.4 : 3.2}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        points={polylinePts}
                      />
                      <polyline
                        fill="none"
                        stroke={series.color}
                        strokeWidth={isAct ? 2.4 : 1.7}
                        strokeOpacity={isAct ? 0.95 : 0.72}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        points={polylinePts}
                      />
                    </>
                  )}
                  {layers.points &&
                    sorted.map((pt) => {
                      const s = imageToScreen(pt.px, pt.py);
                      const isSel = isAct && pt.id === selectedPointId;
                      return (
                        <circle
                          key={pt.id}
                          cx={s.x}
                          cy={s.y}
                          r={isSel ? 5.5 : isAct ? 3.5 : 2.5}
                          fill={isSel ? '#38bdf8' : series.color}
                          stroke={isSel ? '#ffffff' : 'rgba(255,255,255,0.92)'}
                          strokeWidth={isSel ? 2 : 1.3}
                          opacity={isAct ? 0.95 : 0.75}
                        />
                      );
                    })}
                </g>
              );
            })}

            {/* Calibration Anchor Crosshairs & Labels */}
            {layers.axes &&
              ANCHOR_ORDER.map((id) => {
                const anchor = calibrationConfig[id];
                if (!anchor.pixel) return null;
                const sc = imageToScreen(anchor.pixel.x, anchor.pixel.y);
                const isX = id === 'x1' || id === 'x2';
                const stroke = isX ? '#38bdf8' : '#34d399';
                const active = selectedAnchor === id && activeTool === 'calibrate';
                const tagDx = isX ? 12 : -36;
                const tagDy = isX ? 16 : -14;

                return (
                  <g key={id}>
                    {active && (
                      <circle
                        cx={sc.x}
                        cy={sc.y}
                        r={12}
                        fill="none"
                        stroke={stroke}
                        strokeWidth={1.5}
                        strokeOpacity={0.55}
                      />
                    )}
                    <line x1={sc.x - 10} y1={sc.y} x2={sc.x + 10} y2={sc.y} stroke="#0f172a" strokeWidth={3} />
                    <line x1={sc.x} y1={sc.y - 10} x2={sc.x} y2={sc.y + 10} stroke="#0f172a" strokeWidth={3} />
                    <line x1={sc.x - 9} y1={sc.y} x2={sc.x + 9} y2={sc.y} stroke={stroke} strokeWidth={1.7} />
                    <line x1={sc.x} y1={sc.y - 9} x2={sc.x} y2={sc.y + 9} stroke={stroke} strokeWidth={1.7} />
                    <circle cx={sc.x} cy={sc.y} r={3} fill="#0f172a" stroke={stroke} strokeWidth={1.8} />

                    <rect
                      x={sc.x + tagDx}
                      y={sc.y + tagDy - 11}
                      width={26}
                      height={15}
                      rx={3}
                      fill="#0f172a"
                      stroke={stroke}
                      strokeWidth={active ? 1.5 : 1}
                    />
                    <text
                      x={sc.x + tagDx + 13}
                      y={sc.y + tagDy}
                      textAnchor="middle"
                      fill={stroke}
                      className="text-[10px] font-mono font-bold"
                    >
                      {id.toUpperCase()}
                    </text>
                  </g>
                );
              })}

            {/* Live Mask Brush / Eraser Cursor Circle */}
            {cursorScreen && (activeTool === 'maskBrush' || activeTool === 'maskEraser') && (
              <circle
                cx={cursorScreen.x}
                cy={cursorScreen.y}
                r={Math.max(4, brushRadius * view.scale)}
                fill={activeTool === 'maskBrush' ? 'rgba(244, 63, 94, 0.14)' : 'rgba(56, 189, 248, 0.14)'}
                stroke={activeTool === 'maskBrush' ? '#fb7185' : '#38bdf8'}
                strokeWidth={1.5}
              />
            )}
          </svg>
        )}

        {/* Top-Center Contextual Guide Banner */}
        {imageBuffer && bannerText && (
          <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-20 max-w-[90%]">
            <div className="px-3 py-1.5 rounded-full bg-[#0b111d]/92 border border-slate-700/80 shadow-lg backdrop-blur-sm text-[11px] text-slate-200 flex items-center gap-2 whitespace-nowrap">
              <span className="w-1.5 h-1.5 rounded-full bg-sky-400 animate-pulse" />
              <span>{bannerText}</span>
            </div>
          </div>
        )}

        {/* Floating 10x Pixel-Level Crosshair Loupe */}
        {showLoupe && cursorImg && (
          <div
            data-testid="pixel-loupe"
            style={{ left: loupeLeft, top: loupeTop }}
            className="pointer-events-none absolute z-30 w-[166px] rounded-xl border border-slate-600/90 bg-[#0b111d]/95 shadow-[0_16px_40px_rgba(0,0,0,0.7)] p-2 backdrop-blur-sm"
          >
            <div className="flex items-center justify-between mb-1 px-0.5 text-[9px] font-mono text-slate-400">
              <span className="text-sky-300 font-semibold">{t.canvas.loupeLabel}</span>
              {cursorRgb && (
                <span className="flex items-center gap-1">
                  <span
                    className="w-2.5 h-2.5 rounded-xs ring-1 ring-white/30"
                    style={{ backgroundColor: rgbToHex(cursorRgb) }}
                  />
                  <span>{rgbToHex(cursorRgb).toUpperCase()}</span>
                </span>
              )}
            </div>
            <canvas
              ref={loupeCanvasRef}
              width={150}
              height={150}
              className="block rounded-md border border-slate-700/80"
            />
            <div className="mt-1.5 px-0.5 font-mono text-[10px] tabular-nums space-y-0.5">
              <div className="text-slate-300 flex justify-between">
                <span className="text-slate-500">{t.canvas.cursorPixel}</span>
                <span>
                  {cursorImg.x.toFixed(1)}, {cursorImg.y.toFixed(1)}
                </span>
              </div>
              <div className="text-emerald-300 flex justify-between">
                <span className="text-slate-500">{t.canvas.cursorData}</span>
                <span>
                  {cursorData
                    ? `${formatNumber(cursorData.x, 3, 'auto')}, ${formatNumber(cursorData.y, 2, 'auto')}`
                    : t.canvas.uncalibrated}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Bottom-Left Telemetry HUD */}
        {imageBuffer && (
          <div className="pointer-events-none absolute bottom-3 left-3 z-20 flex items-center gap-3 px-3 py-1.5 rounded-lg bg-[#0b111d]/90 border border-slate-800 backdrop-blur-sm font-mono text-[11px] tabular-nums text-slate-300 shadow-lg">
            <span>
              <span className="text-slate-500 mr-1">{t.canvas.cursorPixel}</span>
              {cursorImg ? `${cursorImg.x.toFixed(1)}, ${cursorImg.y.toFixed(1)}` : '—'}
            </span>
            <span className="text-slate-700">|</span>
            <span>
              <span className="text-slate-500 mr-1">{t.canvas.cursorData}</span>
              <span className={calibrationModel ? 'text-emerald-300' : 'text-slate-500'}>
                {calibrationModel
                  ? cursorData
                    ? `(${formatNumber(cursorData.x, 4, 'auto')}, ${formatNumber(cursorData.y, 3, 'auto')})`
                    : '—'
                  : t.canvas.uncalibrated}
              </span>
            </span>
            {cursorRgb && cursorLab && (
              <>
                <span className="text-slate-700 hidden lg:inline">|</span>
                <span className="hidden lg:inline-flex items-center gap-1.5 text-[10px] text-slate-400">
                  <span
                    className="w-2.5 h-2.5 rounded-xs ring-1 ring-white/25"
                    style={{ backgroundColor: rgbToHex(cursorRgb) }}
                  />
                  <span>
                    L*{cursorLab[0].toFixed(0)} a*{cursorLab[1].toFixed(0)} b*{cursorLab[2].toFixed(0)}
                  </span>
                </span>
              </>
            )}
          </div>
        )}

        {/* Bottom-Right Zoom Pill Controls */}
        {imageBuffer && (
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="absolute bottom-3 right-3 z-20 flex items-center gap-1 p-1 rounded-lg bg-[#0b111d]/92 border border-slate-800 backdrop-blur-sm shadow-lg text-xs"
          >
            <button
              type="button"
              onClick={() =>
                setView((v) => ({
                  ...v,
                  scale: Math.max(0.15, v.scale / 1.25),
                }))
              }
              className="p-1.5 rounded hover:bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
              title="Zoom out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={resetZoom}
              className="px-2 py-1 rounded hover:bg-slate-800 font-mono text-[11px] tabular-nums text-slate-200 cursor-pointer min-w-[48px]"
              title={t.actions.resetZoom}
            >
              {Math.round(view.scale * 100)}%
            </button>
            <button
              type="button"
              onClick={() =>
                setView((v) => ({
                  ...v,
                  scale: Math.min(16, v.scale * 1.25),
                }))
              }
              className="p-1.5 rounded hover:bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
              title="Zoom in"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <div className="w-px h-4 bg-slate-800 mx-0.5" />
            <button
              type="button"
              onClick={fitView}
              className="inline-flex items-center gap-1 px-2 py-1 rounded hover:bg-slate-800 text-slate-300 hover:text-white text-[11px] cursor-pointer"
              title={`${t.actions.fitView} (F)`}
            >
              <Maximize2 className="w-3 h-3" />
              <span className="hidden sm:inline">{t.actions.fitView}</span>
            </button>
          </div>
        )}

        {/* Drag & Drop File Overlay */}
        {isDraggingFile && (
          <div className="absolute inset-0 z-40 bg-sky-950/75 backdrop-blur-xs border-2 border-dashed border-sky-400 m-3 rounded-xl flex flex-col items-center justify-center gap-2 pointer-events-none">
            <UploadCloud className="w-10 h-10 text-sky-300" />
            <p className="text-sm font-semibold text-sky-100">{t.canvas.dropPrompt}</p>
          </div>
        )}
      </main>
    );
  }
);

CanvasWorkspace.displayName = 'CanvasWorkspace';
