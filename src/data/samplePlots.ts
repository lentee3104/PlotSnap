import type { CalibrationConfig, ImageBuffer, ROI } from '../core/types';

export type SamplePlotId = 'buck-efficiency' | 'paper-kinetics';

export interface SampleCurveMeta {
  name: string;
  color: string;
  sampleSeedData: { x: number; y: number };
}

export interface SamplePlotDescriptor {
  id: SamplePlotId;
  width: number;
  height: number;
  fileName: string;
  defaultConfig: CalibrationConfig;
  presetAnchors: {
    x1: { x: number; y: number };
    x2: { x: number; y: number };
    y1: { x: number; y: number };
    y2: { x: number; y: number };
  };
  recommendedRoi: ROI;
  curves: SampleCurveMeta[];
}

export interface GeneratedSamplePlot {
  descriptor: SamplePlotDescriptor;
  dataUrl: string;
  imageBuffer: ImageBuffer;
}

// Analytical Buck efficiency model: eta = Pout / (Pout + Pq + k_sw * I + Ron * I^2)
function buckEfficiency(iLoad: number, pq: number, kSw: number, rOn: number): number {
  const vOut = 3.3;
  const pOut = vOut * iLoad;
  const pLoss = pq + kSw * iLoad + rOn * iLoad * iLoad;
  return (pOut / (pOut + pLoss)) * 100;
}

function paperCurveA(t: number): number {
  return 0.14 + 0.92 * Math.exp(-Math.pow((t - 40) / 23, 2));
}

function paperCurveB(t: number): number {
  return 0.12 + 0.96 / (1 + Math.exp(-(t - 48) / 13));
}

function paperCurveC(t: number): number {
  return 0.18 + 0.88 * Math.exp(-t / 46) + 0.04 * Math.sin(t / 11);
}

export const SAMPLE_PLOTS: Record<SamplePlotId, SamplePlotDescriptor> = {
  'buck-efficiency': {
    id: 'buck-efficiency',
    width: 1200,
    height: 800,
    fileName: 'sample_buck_efficiency_semilog.png',
    defaultConfig: {
      x1: { pixel: null, value: 0.01 },
      x2: { pixel: null, value: 10 },
      y1: { pixel: null, value: 60 },
      y2: { pixel: null, value: 100 },
      xScale: 'log10',
      yScale: 'linear',
      xLabel: 'Load Current (A)',
      yLabel: 'Efficiency (%)',
      title: 'Synchronous Buck Efficiency vs. Load Current (VOUT = 3.3 V)',
    },
    presetAnchors: {
      x1: { x: 135, y: 685 },
      x2: { x: 1110, y: 685 },
      y1: { x: 135, y: 685 },
      y2: { x: 135, y: 115 },
    },
    recommendedRoi: { x: 136, y: 116, width: 973, height: 568 },
    curves: [
      { name: 'VIN = 5 V', color: '#1d4ed8', sampleSeedData: { x: 0.4, y: buckEfficiency(0.4, 0.011, 0.068, 0.028) } },
      { name: 'VIN = 12 V', color: '#dc2626', sampleSeedData: { x: 0.6, y: buckEfficiency(0.6, 0.019, 0.145, 0.036) } },
      { name: 'VIN = 24 V', color: '#059669', sampleSeedData: { x: 0.9, y: buckEfficiency(0.9, 0.032, 0.255, 0.048) } },
    ],
  },
  'paper-kinetics': {
    id: 'paper-kinetics',
    width: 1200,
    height: 800,
    fileName: 'sample_paper_kinetics_linear.png',
    defaultConfig: {
      x1: { pixel: null, value: 0 },
      x2: { pixel: null, value: 100 },
      y1: { pixel: null, value: 0 },
      y2: { pixel: null, value: 1.2 },
      xScale: 'linear',
      yScale: 'linear',
      xLabel: 'Reaction Time (min)',
      yLabel: 'Normalized Absorbance (a.u.)',
      title: 'Multi-Series Photocatalytic Characterization Kinetics',
    },
    presetAnchors: {
      x1: { x: 140, y: 680 },
      x2: { x: 1100, y: 680 },
      y1: { x: 140, y: 680 },
      y2: { x: 140, y: 110 },
    },
    recommendedRoi: { x: 141, y: 111, width: 958, height: 568 },
    curves: [
      { name: 'Catalyst A (Pt/TiO2)', color: '#2563eb', sampleSeedData: { x: 40, y: paperCurveA(40) } },
      { name: 'Catalyst B (Ag/ZnO)', color: '#ea580c', sampleSeedData: { x: 75, y: paperCurveB(75) } },
      { name: 'Control (Bare TiO2)', color: '#7c3aed', sampleSeedData: { x: 15, y: paperCurveC(15) } },
    ],
  },
};

function renderBuckEfficiencyPlot(ctx: CanvasRenderingContext2D, desc: SamplePlotDescriptor): void {
  const { width, height } = desc;
  const left = 135;
  const right = 1110;
  const top = 115;
  const bottom = 685;
  const plotW = right - left;
  const plotH = bottom - top;

  const xToPx = (val: number) => left + ((Math.log10(val) - -2) / 3) * plotW;
  const yToPx = (val: number) => bottom - ((val - 60) / 40) * plotH;

  // Paper background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  // Subtle top datasheet header rule
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, width, 74);
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, 74);
  ctx.lineTo(width, 74);
  ctx.stroke();

  // Header typography
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 23px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Efficiency vs. Load Current (Semi-Log Datasheet Curve)', 46, 36);

  ctx.fillStyle = '#475569';
  ctx.font = '14px "Segoe UI", Arial, sans-serif';
  ctx.fillText('VOUT = 3.3 V  |  fSW = 500 kHz  |  L = 4.7 µH (DCR = 18 mΩ)  |  TA = 25 °C  |  Forced PWM Mode', 46, 59);

  ctx.fillStyle = '#64748b';
  ctx.font = '600 13px "Consolas", monospace';
  ctx.textAlign = 'right';
  ctx.fillText('FIG. 14 — TYPICAL CHARACTERISTICS', width - 46, 46);

  // Plot interior white fill
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(left, top, plotW, plotH);

  // Logarithmic minor & major vertical gridlines
  for (const dec of [0.01, 0.1, 1]) {
    for (let m = 2; m <= 9; m++) {
      const px = Math.round(xToPx(dec * m)) + 0.5;
      ctx.strokeStyle = '#dce2ea';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(px, top);
      ctx.lineTo(px, bottom);
      ctx.stroke();
    }
  }
  for (const majorX of [0.01, 0.1, 1, 10]) {
    const px = Math.round(xToPx(majorX)) + 0.5;
    ctx.strokeStyle = '#b4becb';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(px, top);
    ctx.lineTo(px, bottom);
    ctx.stroke();
  }

  // Horizontal minor & major gridlines
  for (let y = 62.5; y < 100; y += 5) {
    const py = Math.round(yToPx(y)) + 0.5;
    ctx.strokeStyle = '#e5eaf1';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(left, py);
    ctx.lineTo(right, py);
    ctx.stroke();
  }
  for (let y = 60; y <= 100; y += 5) {
    const py = Math.round(yToPx(y)) + 0.5;
    ctx.strokeStyle = y % 10 === 0 ? '#aeb8c6' : '#cfd7e2';
    ctx.lineWidth = y % 10 === 0 ? 1.25 : 1;
    ctx.beginPath();
    ctx.moveTo(left, py);
    ctx.lineTo(right, py);
    ctx.stroke();
  }

  // Draw the 3 physical Buck converter efficiency curves
  const curveSpecs = [
    { label: 'VIN = 5 V', color: '#1d4ed8', fn: (i: number) => buckEfficiency(i, 0.011, 0.068, 0.028) },
    { label: 'VIN = 12 V', color: '#dc2626', fn: (i: number) => buckEfficiency(i, 0.019, 0.145, 0.036) },
    { label: 'VIN = 24 V', color: '#059669', fn: (i: number) => buckEfficiency(i, 0.032, 0.255, 0.048) },
  ];

  ctx.save();
  ctx.beginPath();
  ctx.rect(left, top, plotW, plotH);
  ctx.clip();

  for (const spec of curveSpecs) {
    ctx.strokeStyle = spec.color;
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    const nSteps = 450;
    for (let s = 0; s <= nSteps; s++) {
      const iLoad = Math.pow(10, -2 + (3 * s) / nSteps);
      const eff = spec.fn(iLoad);
      const px = xToPx(iLoad);
      const py = yToPx(eff);
      if (s === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  ctx.restore();

  // Crisp outer plot frame & tick marks
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 2;
  ctx.strokeRect(left, top, plotW, plotH);

  // X ticks and labels
  ctx.fillStyle = '#1e293b';
  ctx.font = '600 15px "Consolas", "Segoe UI", monospace';
  ctx.textAlign = 'center';
  for (const majorX of [0.01, 0.1, 1, 10]) {
    const px = xToPx(majorX);
    ctx.beginPath();
    ctx.moveTo(px, bottom);
    ctx.lineTo(px, bottom + 8);
    ctx.stroke();
    ctx.fillText(String(majorX), px, bottom + 27);
  }
  // Minor X ticks along bottom border
  ctx.lineWidth = 1.2;
  for (const dec of [0.01, 0.1, 1]) {
    for (let m = 2; m <= 9; m++) {
      const px = xToPx(dec * m);
      ctx.beginPath();
      ctx.moveTo(px, bottom);
      ctx.lineTo(px, bottom + 4);
      ctx.stroke();
    }
  }

  // Y ticks and labels
  ctx.lineWidth = 2;
  ctx.textAlign = 'right';
  for (let y = 60; y <= 100; y += 5) {
    const py = yToPx(y);
    ctx.beginPath();
    ctx.moveTo(left - 8, py);
    ctx.lineTo(left, py);
    ctx.stroke();
    ctx.fillText(`${y}`, left - 14, py + 5);
  }

  // Axis titles
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 17px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Load Current, IOUT (A) — Log Scale', left + plotW / 2, bottom + 64);

  ctx.save();
  ctx.translate(48, top + plotH / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText('Efficiency, η (%)', 0, 0);
  ctx.restore();

  // Datasheet Legend Box (bottom right)
  const legX = 875;
  const legY = 550;
  const legW = 210;
  const legH = 114;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
  ctx.fillRect(legX, legY, legW, legH);
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(legX, legY, legW, legH);

  ctx.font = '600 15px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'left';
  curveSpecs.forEach((spec, idx) => {
    const cy = legY + 26 + idx * 31;
    ctx.strokeStyle = spec.color;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(legX + 16, cy);
    ctx.lineTo(legX + 54, cy);
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.fillText(spec.label, legX + 66, cy + 5);
  });
}

function renderPaperKineticsPlot(ctx: CanvasRenderingContext2D, desc: SamplePlotDescriptor): void {
  const { width, height } = desc;
  const left = 140;
  const right = 1100;
  const top = 110;
  const bottom = 680;
  const plotW = right - left;
  const plotH = bottom - top;

  const xToPx = (val: number) => left + (val / 100) * plotW;
  const yToPx = (val: number) => bottom - (val / 1.2) * plotH;

  // Clean journal background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  // Title
  ctx.fillStyle = '#111827';
  ctx.font = 'bold 22px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'center';
  ctx.fillText('Multi-Series Photocatalytic Characterization Kinetics', left + plotW / 2, 52);

  ctx.fillStyle = '#4b5563';
  ctx.font = 'italic 15px Georgia, "Times New Roman", serif';
  ctx.fillText('Simulated UV-Vis Absorption Profiles under 365 nm Irradiation (pH = 7.0, 298 K)', left + plotW / 2, 78);

  // Dashed scientific grid
  ctx.save();
  ctx.setLineDash([5, 5]);
  ctx.strokeStyle = '#d1d5db';
  ctx.lineWidth = 1.1;
  for (let x = 20; x <= 80; x += 20) {
    const px = Math.round(xToPx(x)) + 0.5;
    ctx.beginPath();
    ctx.moveTo(px, top);
    ctx.lineTo(px, bottom);
    ctx.stroke();
  }
  for (let i = 1; i <= 5; i++) {
    const py = Math.round(yToPx(i * 0.2)) + 0.5;
    ctx.beginPath();
    ctx.moveTo(left, py);
    ctx.lineTo(right, py);
    ctx.stroke();
  }
  ctx.restore();

  // Intersecting curves
  const curveSpecs = [
    { label: 'Catalyst A (Pt/TiO₂)', color: '#2563eb', fn: paperCurveA },
    { label: 'Catalyst B (Ag/ZnO)', color: '#ea580c', fn: paperCurveB },
    { label: 'Control (Bare TiO₂)', color: '#7c3aed', fn: paperCurveC },
  ];

  ctx.save();
  ctx.beginPath();
  ctx.rect(left, top, plotW, plotH);
  ctx.clip();

  for (const spec of curveSpecs) {
    ctx.strokeStyle = spec.color;
    ctx.lineWidth = 3.2;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let x = 0; x <= 100; x += 0.25) {
      const px = xToPx(x);
      const py = yToPx(spec.fn(x));
      if (x === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  ctx.restore();

  // Axes frame
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 2;
  ctx.strokeRect(left, top, plotW, plotH);

  // Ticks & labels
  ctx.fillStyle = '#111827';
  ctx.font = '15px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'center';
  for (let x = 0; x <= 100; x += 20) {
    const px = xToPx(x);
    ctx.beginPath();
    ctx.moveTo(px, bottom);
    ctx.lineTo(px, bottom + 7);
    ctx.stroke();
    ctx.fillText(String(x), px, bottom + 26);
  }
  ctx.textAlign = 'right';
  for (let i = 0; i <= 6; i++) {
    const val = i * 0.2;
    const py = yToPx(val);
    ctx.beginPath();
    ctx.moveTo(left - 7, py);
    ctx.lineTo(left, py);
    ctx.stroke();
    ctx.fillText(val.toFixed(1), left - 14, py + 5);
  }

  // Axis labels
  ctx.font = 'bold 17px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'center';
  ctx.fillText('Reaction Time (min)', left + plotW / 2, bottom + 64);

  ctx.save();
  ctx.translate(48, top + plotH / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText('Normalized Absorbance (a.u.)', 0, 0);
  ctx.restore();

  // Legend top-right
  const legX = 835;
  const legY = 132;
  const legW = 242;
  const legH = 112;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
  ctx.fillRect(legX, legY, legW, legH);
  ctx.strokeStyle = '#9ca3af';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(legX, legY, legW, legH);

  ctx.font = '15px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'left';
  curveSpecs.forEach((spec, idx) => {
    const cy = legY + 26 + idx * 30;
    ctx.strokeStyle = spec.color;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(legX + 14, cy);
    ctx.lineTo(legX + 48, cy);
    ctx.stroke();

    ctx.fillStyle = '#111827';
    ctx.fillText(spec.label, legX + 58, cy + 5);
  });
}

/**
 * Programmatically render a high-resolution sample plot onto an offscreen canvas.
 * Zero external image URLs, 100% deterministic pixel coordinates.
 */
export function generateSamplePlot(id: SamplePlotId): GeneratedSamplePlot {
  const descriptor = SAMPLE_PLOTS[id];
  const canvas = document.createElement('canvas');
  canvas.width = descriptor.width;
  canvas.height = descriptor.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to initialize 2D canvas context');
  }

  if (id === 'buck-efficiency') {
    renderBuckEfficiencyPlot(ctx, descriptor);
  } else {
    renderPaperKineticsPlot(ctx, descriptor);
  }

  const raw = ctx.getImageData(0, 0, descriptor.width, descriptor.height);
  return {
    descriptor,
    dataUrl: canvas.toDataURL('image/png'),
    imageBuffer: {
      width: raw.width,
      height: raw.height,
      data: raw.data,
    },
  };
}
