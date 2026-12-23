<div align="center">

# PlotSnap

**Stop squinting at semi-log datasheet curves with a ruler — and stop hand-clicking 200 dots to re-plot a paper figure.**

*A 100% client-side, zero-upload scientific & engineering plot digitizer with 2D affine Log10 calibration, CIELAB anti-gridline tracking, publication-grade Python/MATLAB scripts, and embedded C99 LUT export.*

**English** | [简体中文](./README.zh-CN.md)

[![Try Live Demo](https://img.shields.io/badge/▶_Open_Live_Demo-PlotSnap_Workbench-22d3ee?style=for-the-badge&logo=githubpages&logoColor=white)](https://lentee3104.github.io/PlotSnap/)

[![Deploy Status](https://img.shields.io/github/actions/workflow/status/lentee3104/PlotSnap/deploy.yml?branch=main&style=flat-square&label=Pages%20Deploy)](https://github.com/lentee3104/PlotSnap/actions/workflows/deploy.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-34d399?style=flat-square)](./LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178c6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Local Only](https://img.shields.io/badge/Privacy-100%25_Client--Side_Zero_Upload-f59e0b?style=flat-square)](#5-air-gapped--nda-datasheets--unpublished-lab-figures--100-client-side)

</div>

<p align="center">
  <img src="./docs/screenshots/hero-extraction.png" alt="PlotSnap workbench digitizing a semi-log DC-DC Buck converter efficiency datasheet curve with 3 auto-tracked series and live reconstructed preview" width="100%" />
  <br />
  <em>Paste any datasheet screenshot (like a <code>0.01 A – 10 A</code> semi-log Buck efficiency plot) → calibrate 4 anchors and click each trace: CIELAB perceptual tracking cuts straight through dense log gridlines to extract <code>VIN = 5 V / 12 V / 24 V</code> in seconds, with live reconstructed preview on the right.</em>
</p>

<p align="center">
  <img src="./docs/screenshots/export-clut.png" alt="PlotSnap exporting extracted datasheet curves directly into ready-to-compile embedded C99 lookup tables" width="100%" />
  <br />
  <em>Go far beyond raw CSV → switch to <strong>Export → C LUT</strong> for strictly ascending <code>const float[]</code> arrays with clamped <code>O(log N)</code> binary-search interpolation (<code>plotsnap_export.h</code>), or grab IEEE Single-Column / Nature <code>matplotlib</code> and MATLAB reproduction scripts in one click.</em>
</p>

---

## Where Will You Actually Use PlotSnap Tomorrow?

Hardware engineers and researchers waste hours stuck in the same loop: **PDF graph → eyeballing ticks → clicking 200 dots by hand → rewriting plotting or interpolation code from scratch**. **PlotSnap compresses that entire pipeline into a 1-second local browser workbench** for 5 real-world workflows:

### 1. Power & Analog Part Selection — Digitizing Semi-Log Datasheet Curves in 10 Seconds
> **Real pain:** You're comparing thermal loss budgets across TI / ADI / Infineon / MPS Buck converters from `0.01 A` to `10 A`, and the PDF only gives a semi-log efficiency graph covered in dense minor gridlines — being off by 1 mm on a log axis skews current by 15%, and naive RGB trackers constantly jump onto gray gridlines.
>
> **In PlotSnap:** Hit `Ctrl+V` to paste the PDF crop → place 4 Log10 anchors with the **10× live pixel loupe** and `±0.5 px` arrow-key nudging → press `I` and click each colored trace. **CIELAB (`CIEDE2000 ΔE`)** tracking rejects neutral gridlines automatically and outputs 60 log-uniform samples in seconds.

### 2. Shipping Datasheet Curves Straight Into MCU Firmware (`lut.h`)
> **Real pain:** You need an **NTC thermistor `R–T` curve**, **Li-ion battery discharge curve**, **MOSFET `RDS(on)` vs. `Tj`**, or **sensor nonlinearity lookup table** inside STM32 / ESP32 / nRF firmware — hand-typing 50 floats into a C array invites typos, and you still have to write safe clamped binary-search interpolation.
>
> **In PlotSnap:** Track the curve and open **Export → C LUT** → copy a ready-to-compile C99 header containing strictly ascending `static const float xxx_x_lut[] / xxx_y_lut[]` arrays plus a zero-malloc, clamped `O(log N)` linear interpolator.

### 3. Re-Plotting Paper Baselines for IEEE / Nature / Science Submissions
> **Real pain:** Reviewers ask you to plot your new experimental curve against 3 prior IEEE / Nature / arXiv papers that never released raw CSV data — and then you still have to wrestle with `matplotlib` column widths, serif fonts, inward ticks, log scales, and 300 DPI vector exports.
>
> **In PlotSnap:** Digitize every baseline into an **Aligned Shared-X CSV**, or copy a self-contained runnable **Python (`matplotlib`)** script pre-styled in **IEEE Single-Column** (`3.5"`), **Nature Minimalist**, or **Datasheet Engineering** templates — complete with `xscale("log")` and 300 DPI `.pdf` / `.svg` output.

### 4. Tilted PDF Scans, Intersecting Curves & Legend Boxes Over Data
> **Real pain:** Older scanned papers or handbook pages are often tilted `2°–3°`, multiple traces cross each other repeatedly, and colored lines inside the legend box hijack naive auto-tracers.
>
> **In PlotSnap:** Generalized **2D affine basis calibration** compensates rotation and shear automatically (showing real-time tilt angle & orthogonality error `Δ⊥`); drag an **ROI box (`R`)**, paint over legends/callouts with the **Exclusion Mask Brush (`B`)**, and let the detrended jump-outlier filter stay locked onto the true curve across crossings.

### 5. Air-Gapped / NDA Datasheets & Unpublished Lab Figures — 100% Client-Side
> **Real pain:** Pre-silicon vendor datasheets, proprietary bench captures, and unpublished manuscript plots cannot be uploaded to cloud plot-digitizer sites.
>
> **In PlotSnap:** Everything executes purely inside your browser's local Canvas/JS memory — **zero backend, zero analytics, zero image upload, zero signup**. Works completely offline once loaded.

---

## Try It in 30 Seconds (Zero Install, No Image Required)

Open the **[Live Demo](https://lentee3104.github.io/PlotSnap/)** and run these 3 quick steps right now:

1. **Digitize a 3-curve semi-log Buck datasheet across dense log gridlines:**
   - The built-in procedurally rendered **Semi-Log Buck Efficiency (`0.01 A – 10 A`)** sample loads automatically.
   - Click **Auto-Snap Sample Anchors** (or press `C` to place `X1/X2/Y1/Y2` yourself with the **10× pixel loupe** and `±0.5 px` arrow nudging) → watch the top pill turn green: **`LogX/LinY · Δ⊥ 0.00°`**.
   - Press `I` (**Track**) and click once on the **blue (`5 V`)**, **red (`12 V`)**, and **green (`24 V`)** curves → all 3 series populate with `60 pts` each, overlaid dead-center on the plot and echoed in the **Live Reconstructed Curve Preview**.
2. **Generate publication-grade Python / MATLAB & embedded C LUT code:**
   - Open the **Export** tab → toggle **IEEE Single-Col / Nature Minimal / Datasheet Eng** under **Python** (with `ax.set_xscale("log")` and 300 DPI `.pdf`/`.svg` save lines).
   - Switch to **MATLAB** (`semilogx()` auto-selected) and **C LUT** (`plotsnap_lut_interp()` + `const float[]` ready to paste into firmware).
3. **Test crossing curves & paste your own screenshot:**
   - Click **Paper Linear** in the top bar to load Sample 2 (3 intersecting experimental curves) and try `R` (ROI) + `B` (mask out the legend).
   - Ready for your own figure? Take a screenshot and press **`Ctrl+V`** anywhere in the page.

---

## Real Output Preview

<details open>
<summary><strong>Exported Embedded C99 LUT Header (ready for STM32 / ESP32 firmware — from Buck <code>VIN = 12 V</code>)</strong></summary>

```c
/* Generated by PlotSnap — Embedded C Lookup Table (LUT) */
/* X-Axis: Load Current (A) (log10) | Y-Axis: Efficiency (%) (linear) */
#ifndef BUCK_EFF_LUT_H
#define BUCK_EFF_LUT_H

#include <stddef.h>

/**
 * Piecewise linear interpolation over a strictly ascending lookup table.
 * Out-of-range inputs are safely clamped to endpoints.
 */
static inline float buck_eff_lut_interp(
    const float *x_lut, const float *y_lut, size_t len, float x
) {
    if (len == 0U || x_lut == NULL || y_lut == NULL) return 0.0f;
    if (len == 1U || x <= x_lut[0]) return y_lut[0];
    if (x >= x_lut[len - 1U]) return y_lut[len - 1U];
    size_t lo = 0U, hi = len - 1U;
    while ((hi - lo) > 1U) {
        size_t mid = lo + ((hi - lo) >> 1U);
        if (x_lut[mid] <= x) lo = mid; else hi = mid;
    }
    const float dx = x_lut[hi] - x_lut[lo];
    return (dx <= 0.0f) ? y_lut[lo] : y_lut[lo] + ((x - x_lut[lo]) / dx) * (y_lut[hi] - y_lut[lo]);
}

/* Series: VIN = 12 V (60 samples) */
#define BUCK_EFF_VIN_12V_LEN (60U)
static const float buck_eff_vin_12v_x_lut[BUCK_EFF_VIN_12V_LEN] = {
    0.0101f, 0.0114f, 0.0128f, /* ... */ 10.0000f
};
static const float buck_eff_vin_12v_y_lut[BUCK_EFF_VIN_12V_LEN] = {
    62.1420f, 64.0815f, 65.9102f, /* ... */ 86.7912f
};

static inline float buck_eff_vin_12v_eval(float x) {
    return buck_eff_lut_interp(buck_eff_vin_12v_x_lut, buck_eff_vin_12v_y_lut, BUCK_EFF_VIN_12V_LEN, x);
}

#endif /* BUCK_EFF_LUT_H */
```

</details>

<details>
<summary><strong>Exported IEEE Single-Column Python (<code>matplotlib</code>) Reproduction Script</strong></summary>

```python
# Generated by PlotSnap — IEEE Single-Column Publication Style
import numpy as np
import matplotlib.pyplot as plt

plt.rcParams.update({
    "font.family": "serif",
    "font.serif": ["Times New Roman", "DejaVu Serif"],
    "font.size": 8.5,
    "xtick.direction": "in",
    "ytick.direction": "in",
    "axes.linewidth": 0.8,
    "lines.linewidth": 1.35,
})

fig, ax = plt.subplots(figsize=(3.5, 2.45), dpi=300)
ax.plot(vin_5_v_x, vin_5_v_y, color="#1d4ed8", label="VIN = 5 V")
ax.plot(vin_12_v_x, vin_12_v_y, color="#dc2626", label="VIN = 12 V")
ax.plot(vin_24_v_x, vin_24_v_y, color="#059669", label="VIN = 24 V")
ax.set_xscale("log")
ax.set_xlabel("Load Current (A)")
ax.set_ylabel("Efficiency (%)")
ax.minorticks_on()
ax.grid(True, which="major", linestyle="--", linewidth=0.5, alpha=0.55)
ax.legend(frameon=True, framealpha=0.92, edgecolor="#cbd5e1", loc="best")
fig.tight_layout()
fig.savefig("plotsnap_figure.pdf", dpi=300, bbox_inches="tight")
fig.savefig("plotsnap_figure.svg", dpi=300, bbox_inches="tight")
plt.show()
```

</details>

<details>
<summary><strong>Auto-Matched MATLAB Reproduction Script (<code>plot</code> / <code>semilogx</code> / <code>semilogy</code> / <code>loglog</code>)</strong></summary>

```matlab
% Generated by PlotSnap — MATLAB Reproduction Script
% Axes: X=log10, Y=linear (using semilogx)
figure('Color', 'w', 'Position', [100, 100, 760, 500]);
hold on;
semilogx(vin_5_v_x, vin_5_v_y, 'LineWidth', 1.8, 'Color', [0.114, 0.306, 0.847], 'DisplayName', 'VIN = 5 V');
semilogx(vin_12_v_x, vin_12_v_y, 'LineWidth', 1.8, 'Color', [0.863, 0.149, 0.149], 'DisplayName', 'VIN = 12 V');
semilogx(vin_24_v_x, vin_24_v_y, 'LineWidth', 1.8, 'Color', [0.020, 0.588, 0.412], 'DisplayName', 'VIN = 24 V');
hold off; grid on; grid minor; box on;
xlabel('Load Current (A)', 'FontSize', 11);
ylabel('Efficiency (%)', 'FontSize', 11);
legend('Location', 'best');
exportgraphics(gcf, 'plotsnap_figure.pdf', 'ContentType', 'vector');
```

</details>

---

## How PlotSnap Complements Your Toolchain

| Workflow Need | Ruler / Hand-Clicking | Legacy Online Digitizers | **PlotSnap** |
| :--- | :---: | :---: | :---: |
| Startup & image import | Tedious & slow | File upload / ads / login | **< 1s browser + instant `Ctrl+V` paste** |
| Confidential / NDA plots | Local | Often cloud-hosted | **100% client-side, zero upload** |
| Semi-Log & Log-Log axes | Highly error-prone | Awkward setup | **Native Log10 `> 0` check + Log10 resampling** |
| Tilted / sheared PDF scans | Cannot compensate | Usually axis-aligned only | **2D generalized affine + live `Δ⊥` diagnostics** |
| Dense gray/black gridlines | Manual eyes only | Fragile RGB threshold | **CIELAB (`CIEDE2000 ΔE`) + chroma filter + mask brush** |
| Publication & MCU code output | None | Raw CSV only | **CSV / JSON / IEEE·Nature Python / MATLAB / C99 LUT** |

---

## Built-in HD Samples & Verified Numerical Accuracy

### 1. Built-in Procedural Samples (Zero External Asset Dependencies)

| Built-in Sample | Axes | Realistic Engineering / Research Challenge |
| :--- | :--- | :--- |
| **Hardware Datasheet (Buck Semi-Log)** | `Log10 X (0.01–10 A)` × `Linear Y (60–100%)` | 3 colored efficiency curves + dense minor log gridlines + same-color legend box |
| **Paper Kinetics (Linear Multi-Curve)** | `Linear X (0–100 min)` × `Linear Y (0–1.2 a.u.)` | 3 intersecting experimental kinetics curves + dashed grid + legend clutter |

### 2. Vitest Automated Precision Benchmarks (`npm test` — 16/16 Passing)

| Verification Suite | Target Metric | Coverage |
| :--- | :---: | :--- |
| Linear / Log10 Round-Trip Mapping | **`< 1e-9`** | Multi-decade forward/inverse accuracy (`1e-4` to `1e5`) |
| 2D Tilt & Shear Affine Compensation | **`< 1e-9`** | `3°`-rotated semi-log frame & `2.5°`-sheared scan recovery + exact `Δ⊥` |
| CIELAB `CIEDE2000` Perceptual Metric | **Exact Ref Match** | Verified vs. Sharma–Wu–Dalal (2005) reference pairs & gray gridline rejection |
| Synthetic End-to-End Curve Extraction | **NRMSE `< 1%`** | Dense log-grid Buck plot & `3°`-tilted intersecting curves |

> Includes instant **`中文 / EN`** bilingual switching and an in-app **Quick-Start Guide** dialog in the top bar.

---

## Keyboard Shortcuts

| Key | Action |
| :---: | :--- |
| `V` / `Space + Drag` | Pan & inspect canvas |
| `C` | 4-Point Axis Calibration (`X1`, `X2`, `Y1`, `Y2`) |
| `R` | Drag ROI data region |
| `I` | CIELAB Color Track (auto-extract active series) |
| `B` / `E` | Exclusion Mask Brush / Eraser (mask out legends & labels) |
| `A` / `D` | Add & drag nodes / Click or marquee-box delete |
| `Arrow Keys` | Micro-nudge selected anchor or node `±0.5 px` (`Shift`: `±5 px`) |
| `Wheel` / `F` / `1` | Cursor-centered zoom / Fit to view / 100% zoom |
| `Ctrl + V` | Paste plot screenshot directly from clipboard |

---

## Architecture & Local Development

Pure, framework-free TypeScript math and CV engines live under `src/core/` with full Vitest coverage:

```text
src/
├── core/
│   ├── calibration.ts      # Generalized 2D affine + Linear/Log10 bidirectional engine & tilt diagnostics
│   ├── colorSpace.ts       # sRGB <-> CIELAB (D65) & exact Sharma-Wu-Dalal CIEDE2000 ΔE
│   ├── curveExtractor.ts   # ROI/mask, grid suppression, sub-pixel centroids, ridge tracking, resampling
│   ├── exporters.ts        # CSV / JSON / Python (IEEE·Nature·Datasheet) / MATLAB / Embedded C99 LUT
│   └── __tests__/          # 16 Vitest mathematical precision & synthetic NRMSE < 1% benchmarks
├── data/samplePlots.ts     # Procedural HD HTML5 Canvas engineering & scientific sample generators
├── components/             # Dark-mode scientific workbench (Canvas + 10× Loupe + Live SVG Preview)
└── i18n/                   # Complete EN / ZH bilingual dictionary
```

```bash
git clone https://github.com/lentee3104/PlotSnap.git
cd PlotSnap
npm install
npm run dev          # Start local dev server
npx tsc --noEmit     # Strict TypeScript check
npm test             # Run all 16 Vitest precision & extraction benchmarks
npm run build        # Production build (GitHub Pages /PlotSnap/ ready)
```

---

## Contributing & Star

- Want additional publication presets (e.g. **Science / Elsevier double-column**, **Julia / R ggplot2 export**) or polar / bar-chart digitization? Open an Issue or PR!
- If **PlotSnap** saved you from squinting at a datasheet curve or hand-clicking 150 dots out of a paper PDF, consider giving it a **⭐ Star** so more hardware engineers and researchers can discover it.

## License

Released under the [MIT License](./LICENSE) © 2026 `lentee3104`.
