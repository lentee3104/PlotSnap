<div align="center">

# PlotSnap

**Local-First Scientific & Engineering Plot Digitizer & Publication-Grade Code Generator**

*Reverse-engineer datasheet curves and research plots into sub-pixel data, reproducible Python/MATLAB scripts, and ready-to-compile embedded C lookup tables — 100% in your browser with zero uploads.*

[Live Demo](https://lentee3104.github.io/PlotSnap/) · [简体中文文档](./README.zh-CN.md) · [Report Issue](https://github.com/lentee3104/PlotSnap/issues)

[![Deploy to GitHub Pages](https://github.com/lentee3104/PlotSnap/actions/workflows/deploy.yml/badge.svg)](https://github.com/lentee3104/PlotSnap/actions/workflows/deploy.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-38bdf8.svg)](./LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178c6.svg)](https://www.typescriptlang.org/)
[![Privacy](https://img.shields.io/badge/Privacy-100%25%20Local%20Zero%20Upload-10b981.svg)](#why-plotsnap)

</div>

---

## Why PlotSnap?

Hardware engineers frequently need to pull efficiency, I-V, thermal derating, or Bode plots out of silicon datasheets, while researchers routinely digitize reference figures from PDFs to benchmark new results. Existing tools often struggle with **logarithmic axes**, get fooled by **gray/black gridlines**, require **cloud uploads** of proprietary plots, or stop at a raw CSV.

**PlotSnap** is built from the ground up as a precision scientific workbench running completely client-side:

- **Zero-Friction Built-in HD Samples**: Launch and test immediately with two procedurally rendered high-resolution plots (zero broken image links):
  - **Hardware Datasheet Sample**: Synchronous Buck converter Efficiency vs. Load Current (Semi-Log X `0.01 A – 10 A` with minor log gridlines, Linear Y `60% – 100%`, 3 `VIN` curves).
  - **Scientific Paper Sample**: Multi-series intersecting experimental kinetics curves on linear axes with dashed grids.
- **2D Affine & Log10 Calibration Engine**:
  - 4-point calibration (`X1`, `X2`, `Y1`, `Y2`) with a floating **10× live pixel crosshair loupe** and `±0.5 px` arrow-key micro-nudging (`Shift + Arrow` for `±5 px`).
  - Independent **Linear** and **Log10** scaling on X and Y with strict `> 0` validation.
  - **Generalized 2D affine basis transform** compensates rotated or sheared scans and reports real-time tilt angle and axis orthogonality error (`Δ⊥`).
- **CIELAB Perceptual Curve Tracking (Anti-Gridline & Anti-Crossing)**:
  - Click any curve to sample its core pigment and segment it in **CIE L\*a\*b\* (`CIEDE2000 ΔE`)** space — naturally separating colored traces from gray/black gridlines and anti-aliasing fringes.
  - **ROI Box** selection + **Exclusion Mask Brush/Eraser** to mask out legends, text callouts, and annotations.
  - Sub-pixel column weighted centroids + seed-guided / DP ridge tracking + detrended jump-outlier filtering + optional Gaussian smoothing + configurable **Linear / Log10 uniform resampling**.
  - Interactive manual node add/drag/delete (click or marquee box) with live translucent overlay and real-time reconstructed SVG comparison chart.
- **Publication-Grade & Firmware-Ready One-Click Export**:
  - **CSV**: Paired columns or aligned shared-X grid, configurable decimal precision & Fixed/Scientific/Auto notation.
  - **JSON**: Structured schema including calibration anchors, 2D affine diagnostics, and sorted series points.
  - **Python (`matplotlib`)**: Self-contained runnable script matching `xscale('log')` / `yscale('log')`, with 3 publication templates (**IEEE Single-Column**, **Nature Minimalist**, **Hardware Datasheet Engineering**) and 300 DPI PDF/SVG/PNG save statements.
  - **MATLAB**: Automatically picks `plot`, `semilogx`, `semilogy`, or `loglog` with vector PDF `exportgraphics()`.
  - **Embedded C LUT (`const float[]` / `const double[]`)**: Generates strictly ascending C99 lookup arrays plus a zero-malloc, clamped `O(log N)` binary-search linear interpolation function ready to paste directly into MCU firmware.
- **Instant Bilingual UI**: Switch seamlessly between **English** and **简体中文**.

---

## Quick Workflow

1. **Load a Plot**: Use one of the built-in HD sample plots, click **Open Image**, drag & drop a PNG/JPG/WebP, or press `Ctrl+V` to paste a screenshot directly from your clipboard.
2. **4-Point Calibration (`C`)**: Select Linear or Log10 per axis, enter tick values, and place `X1`, `X2`, `Y1`, `Y2` with the 10× pixel loupe (use Arrow keys for `±0.5 px` alignment).
3. **Select ROI (`R`) & Mask Legends (`B` / `E`)**: Drag around the plot data frame (or click *Fit ROI to Axes*) and brush over legends or labels if needed.
4. **Auto-Track Curves (`I`)**: Click directly on each curve to sample its CIELAB color and extract it. Adjust `ΔE` tolerance, smoothing, or Linear/Log10 resampling count in real time. Fine-tune individual nodes with `A` (Add/Drag) or `D` (Delete).
5. **Export**: Switch to the **Export** tab to copy or download CSV, JSON, Python (`matplotlib`), MATLAB, or Embedded C LUT code.

### Keyboard Shortcuts

| Key | Action |
| :--- | :--- |
| `V` / `Space + Drag` | Pan & inspect canvas |
| `C` | 4-Point Axis Calibration |
| `R` | ROI box selection |
| `I` | CIELAB Color Track (auto-extract) |
| `B` / `E` | Exclusion Mask Brush / Eraser |
| `A` / `D` | Add & Drag points / Delete points |
| `Arrow Keys` | Sub-pixel nudge selected anchor or node `±0.5 px` (`Shift`: `±5 px`) |
| `Wheel` / `F` / `1` | Cursor-centered zoom / Fit to view / 100% zoom |
| `Ctrl + V` | Paste image directly from clipboard |

---

## Architecture & Numerical Accuracy

The computational kernel is strictly decoupled from the React UI layer and verified by headless Vitest unit and synthetic end-to-end benchmarks:

| Module | Responsibility |
| :--- | :--- |
| `src/core/calibration.ts` | Generalized 2D affine basis calibration, Linear / Log10 exact bidirectional mapping, tilt & orthogonality diagnostics |
| `src/core/colorSpace.ts` | sRGB ↔ CIE XYZ (D65) ↔ CIELAB conversion, exact Sharma-Wu-Dalal CIEDE2000 (`ΔE00`), chroma filtering |
| `src/core/curveExtractor.ts` | ROI & mask segmentation, straight gridline suppression, sub-pixel column centroids, seed/DP ridge tracking, detrended jump filter, Gaussian smoothing, Linear/Log10 resampling |
| `src/core/exporters.ts` | CSV, JSON, Python (`matplotlib` IEEE/Nature/Datasheet), MATLAB, and C99 LUT (`const float[]` + binary-search interpolation) generators |
| `src/data/samplePlots.ts` | Deterministic HTML5 Canvas procedural HD engineering & scientific plot generators |
| `src/i18n/` | Instant English & Simplified Chinese localization |

### Verified Precision Benchmarks (`npm test`)

- **Linear & Log10 round-trip coordinate error**: `< 1e-9` across multi-decade ranges (`1e-4` to `1e5`).
- **Rotated / tilted coordinate frame compensation (`3°` rotation & `2.5°` shear)**: exact recovery within `< 1e-9` relative error with exact tilt & orthogonality diagnostics.
- **CIEDE2000 reference fidelity**: verified against Sharma, Wu & Dalal (2005) benchmark pairs and colored-curve vs. gray-gridline separation.
- **End-to-end synthetic ground-truth extraction**: `< 1%` normalized RMSE on both dense-gridline semi-log Buck converter plots and `3°`-tilted intersecting scientific curves.

---

## Local Development

```bash
# 1. Clone the repository
git clone https://github.com/lentee3104/PlotSnap.git
cd PlotSnap

# 2. Install dependencies
npm install

# 3. Start local development server
npm run dev

# 4. Run unit & accuracy test suite
npm test

# 5. Typecheck & build for production
npx tsc --noEmit
npm run build
```

---

## License

Released under the [MIT License](./LICENSE) © 2026 `lentee3104`.
