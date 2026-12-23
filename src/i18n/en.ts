export interface Translations {
  appTagline: string;
  localBadge: string;
  guide: { title: string; steps: string[] };
  samples: {
    label: string;
    buck: string;
    buckShort: string;
    paper: string;
    paperShort: string;
  };
  actions: {
    uploadImage: string;
    pasteHint: string;
    fitView: string;
    resetZoom: string;
    shortcuts: string;
    copy: string;
    copied: string;
    download: string;
    reset: string;
    clear: string;
    addSeries: string;
    reExtract: string;
    autoCalibrateSample: string;
    fitRoiToAxes: string;
    clearMask: string;
    clearRoi: string;
    close: string;
  };
  tools: {
    sectionTitle: string;
    pan: string;
    calibrate: string;
    roi: string;
    eyedropper: string;
    maskBrush: string;
    maskEraser: string;
    editPoints: string;
    deletePoints: string;
  };
  layers: {
    sectionTitle: string;
    seriesTitle: string;
    axes: string;
    roi: string;
    mask: string;
    curves: string;
    points: string;
    imageOpacity: string;
    noPoints: string;
    pointsCount: string;
    renamePlaceholder: string;
  };
  tabs: {
    calibrate: string;
    extract: string;
    export: string;
    table: string;
  };
  calibration: {
    statusReady: string;
    statusIncomplete: string;
    statusInvalid: string;
    nextAnchorBanner: string;
    allAnchorsSetBanner: string;
    nudgeHint: string;
    plotTitle: string;
    xAxis: string;
    yAxis: string;
    axisLabel: string;
    scaleLinear: string;
    scaleLog10: string;
    anchorNotSet: string;
    diagnosticsTitle: string;
    tiltAngle: string;
    orthoError: string;
    orthoGood: string;
    orthoWarn: string;
    orthoHigh: string;
    xDensity: string;
    yDensity: string;
    pxPerDecade: string;
    pxPerUnit: string;
    errors: {
      MISSING_ANCHORS: string;
      INVALID_VALUE: string;
      LOG_NON_POSITIVE_X: string;
      LOG_NON_POSITIVE_Y: string;
      IDENTICAL_X_VALUES: string;
      IDENTICAL_Y_VALUES: string;
      DEGENERATE_X_AXIS: string;
      DEGENERATE_Y_AXIS: string;
      COLLINEAR_AXES: string;
    };
  };
  extract: {
    targetColor: string;
    pickCurveCta: string;
    noColorPicked: string;
    chromaLabel: string;
    deltaE: string;
    deltaEHint: string;
    suppressGrid: string;
    suppressGridHint: string;
    jumpFilter: string;
    smoothing: string;
    off: string;
    resampleMode: string;
    resampleNone: string;
    resampleLinear: string;
    resampleLog10: string;
    resampleCount: string;
    roiStatus: string;
    roiFull: string;
    brushSize: string;
    previewTitle: string;
    previewEmpty: string;
    statsMatched: string;
    logResampleNote: string;
  };
  exportPanel: {
    csvLayout: string;
    csvSeparate: string;
    csvAligned: string;
    precision: string;
    notation: string;
    notationAuto: string;
    notationFixed: string;
    notationSci: string;
    pythonTemplate: string;
    tplIeee: string;
    tplNature: string;
    tplDatasheet: string;
    savePdfSvg: string;
    matlabCmd: string;
    exportVectorPdf: string;
    cPrefix: string;
    cType: string;
    cLutHint: string;
    noDataWarning: string;
  };
  table: {
    empty: string;
    index: string;
    sourceManual: string;
    sourceAuto: string;
  };
  canvas: {
    dropPrompt: string;
    emptyTitle: string;
    emptyDesc: string;
    loupeLabel: string;
    cursorPixel: string;
    cursorData: string;
    uncalibrated: string;
    roiInstruction: string;
    eyedropperInstruction: string;
    editInstruction: string;
    deleteInstruction: string;
    maskInstruction: string;
    toastPasted: string;
    toastLoaded: string;
    toastExtracted: string;
    toastNoMatch: string;
  };
  shortcutsModal: {
    title: string;
    items: [string, string][];
  };
}

export const en: Translations = {
  appTagline: 'Local Scientific & Engineering Plot Digitizer',
  localBadge: '100% LOCAL · ZERO UPLOAD',
  guide: {
    title: 'Quick Start',
    steps: [
      'Try the default Buck sample with "Auto-Snap Sample Anchors". For your own plot, open an image or paste a screenshot with Ctrl+V.',
      'For a new image, select Linear or Log10 scales. Enter two widely spaced tick values per axis and click their positions as prompted (X1, X2, Y1, Y2). Log ticks must be positive.',
      'Press R and drag around the plot, excluding the legend. Press I and click the solid interior of a curve. Check the overlay.',
      'Raise the ΔE color tolerance for gaps or lower it for false matches. Press B to mask distractions. Switch to or add a series before picking another curve.',
      'Finally press A to add or drag points and D to delete. Verify values in the Data tab, then copy or download CSV / Python / MATLAB / C LUT from Export.',
    ],
  },
  samples: {
    label: 'Samples',
    buck: 'Hardware Datasheet (Buck Semi-Log)',
    buckShort: 'Buck Semi-Log',
    paper: 'Paper Kinetics (Linear Multi-Curve)',
    paperShort: 'Paper Linear',
  },
  actions: {
    uploadImage: 'Open Image',
    pasteHint: 'Ctrl+V Paste',
    fitView: 'Fit View',
    resetZoom: '100%',
    shortcuts: 'Shortcuts',
    copy: 'Copy',
    copied: 'Copied',
    download: 'Download',
    reset: 'Reset',
    clear: 'Clear',
    addSeries: 'New Series',
    reExtract: 'Re-Extract Active',
    autoCalibrateSample: 'Auto-Snap Sample Anchors',
    fitRoiToAxes: 'Fit ROI to Axes',
    clearMask: 'Clear Mask',
    clearRoi: 'Reset ROI',
    close: 'Close',
  },
  tools: {
    sectionTitle: 'Tools',
    pan: 'Pan',
    calibrate: 'Calibrate',
    roi: 'ROI Box',
    eyedropper: 'Track',
    maskBrush: 'Mask',
    maskEraser: 'Unmask',
    editPoints: 'Edit Pts',
    deletePoints: 'Delete',
  },
  layers: {
    sectionTitle: 'Overlays',
    seriesTitle: 'Data Series',
    axes: 'Calibration Axes',
    roi: 'ROI Frame',
    mask: 'Exclusion Mask',
    curves: 'Extracted Lines',
    points: 'Sample Nodes',
    imageOpacity: 'Image Opacity',
    noPoints: '0 pts',
    pointsCount: '{n} pts',
    renamePlaceholder: 'Series name',
  },
  tabs: {
    calibrate: 'Calibrate',
    extract: 'Extract',
    export: 'Export',
    table: 'Data',
  },
  calibration: {
    statusReady: 'Calibrated',
    statusIncomplete: 'Needs 4 Anchors',
    statusInvalid: 'Check Values',
    nextAnchorBanner: 'Click on the plot to place anchor {anchor} (value: {value}). Arrow keys nudge ±0.5px.',
    allAnchorsSetBanner: 'All 4 anchors placed. Click any anchor or use Arrow keys to fine-tune ±0.5px.',
    nudgeHint: 'Select an anchor badge (X1–Y2) and press Arrow keys for ±0.5px sub-pixel nudge (Shift: ±5px).',
    plotTitle: 'Figure Title',
    xAxis: 'X-Axis',
    yAxis: 'Y-Axis',
    axisLabel: 'Axis Label / Unit',
    scaleLinear: 'Linear',
    scaleLog10: 'Log10',
    anchorNotSet: 'Not placed',
    diagnosticsTitle: '2D Affine & Tilt Diagnostics',
    tiltAngle: 'Tilt / Rotation',
    orthoError: 'Orthogonality Δ⊥',
    orthoGood: 'Excellent',
    orthoWarn: 'Mild Skew',
    orthoHigh: 'High Skew — Verify Anchors',
    xDensity: 'X Resolution',
    yDensity: 'Y Resolution',
    pxPerDecade: 'px/dec',
    pxPerUnit: 'px/unit',
    errors: {
      MISSING_ANCHORS: 'Place all 4 axis anchors (X1, X2, Y1, Y2) on the plot.',
      INVALID_VALUE: 'All anchor coordinates must be valid finite numbers.',
      LOG_NON_POSITIVE_X: 'Log10 X-axis requires both X1 and X2 values to be strictly greater than 0.',
      LOG_NON_POSITIVE_Y: 'Log10 Y-axis requires both Y1 and Y2 values to be strictly greater than 0.',
      IDENTICAL_X_VALUES: 'X1 and X2 numeric values must be distinct.',
      IDENTICAL_Y_VALUES: 'Y1 and Y2 numeric values must be distinct.',
      DEGENERATE_X_AXIS: 'X1 and X2 pixel positions are too close together.',
      DEGENERATE_Y_AXIS: 'Y1 and Y2 pixel positions are too close together.',
      COLLINEAR_AXES: 'X and Y calibration vectors are nearly parallel; place them along distinct axes.',
    },
  },
  extract: {
    targetColor: 'Target Curve Color (CIELAB)',
    pickCurveCta: 'Pick Curve Color on Canvas (I)',
    noColorPicked: 'Click any curve with the Color Track tool (I) to sample & auto-extract.',
    chromaLabel: 'Chroma C*',
    deltaE: 'CIELAB ΔE Tolerance',
    deltaEHint: 'CIEDE2000 perceptual threshold — rejects gray/black gridlines automatically.',
    suppressGrid: 'Gridline Suppression',
    suppressGridHint: 'Suppresses long thin horizontal/vertical gridlines & plot borders.',
    jumpFilter: 'Anti-Crossing Jump Filter',
    smoothing: 'Gaussian Smoothing',
    off: 'Off',
    resampleMode: 'Resampling Grid',
    resampleNone: 'Raw',
    resampleLinear: 'Linear',
    resampleLog10: 'Log10',
    resampleCount: 'Sample Count',
    roiStatus: 'Active ROI',
    roiFull: 'Full Image',
    brushSize: 'Mask Brush Radius',
    previewTitle: 'Live Reconstructed Curve Preview',
    previewEmpty: 'Extract or add data points to preview the calibrated curves.',
    statsMatched: 'Matched {matched} px → {count} output pts',
    logResampleNote: 'Log10 resampling requires positive X data values.',
  },
  exportPanel: {
    csvLayout: 'Column Layout',
    csvSeparate: 'Paired (X, Y per series)',
    csvAligned: 'Aligned Shared X Grid',
    precision: 'Decimal Places',
    notation: 'Number Format',
    notationAuto: 'Auto',
    notationFixed: 'Fixed',
    notationSci: 'Scientific',
    pythonTemplate: 'Publication Style Template',
    tplIeee: 'IEEE Single-Col',
    tplNature: 'Nature Minimal',
    tplDatasheet: 'Datasheet Eng',
    savePdfSvg: 'Include 300 DPI PDF/SVG/PNG save lines',
    matlabCmd: 'Auto-Selected Plot Command',
    exportVectorPdf: 'Include vector PDF exportgraphics()',
    cPrefix: 'Symbol Prefix',
    cType: 'Scalar Precision',
    cLutHint: 'Includes strictly ascending const LUT arrays and O(log N) clamped linear interpolation for MCU firmware.',
    noDataWarning: 'No visible series contain extracted points yet.',
  },
  table: {
    empty: 'Select a series and extract or click points to inspect tabular coordinates.',
    index: '#',
    sourceManual: 'Manual',
    sourceAuto: 'Auto',
  },
  canvas: {
    dropPrompt: 'Drop PNG, JPG, or WebP plot image here',
    emptyTitle: 'Load a Plot Image or Start with a Sample',
    emptyDesc: 'Paste directly with Ctrl+V, drag & drop an image, or pick a built-in HD sample plot above.',
    loupeLabel: '10× LOUPE',
    cursorPixel: 'PX',
    cursorData: 'DATA',
    uncalibrated: 'Uncalibrated',
    roiInstruction: 'Drag on canvas to select the plot data ROI (excludes titles/legends).',
    eyedropperInstruction: 'Click directly on a curve to sample its CIELAB color and auto-extract.',
    editInstruction: 'Click canvas to add a point, or drag any existing node to fine-tune.',
    deleteInstruction: 'Click a point or drag a selection box to delete unwanted points.',
    maskInstruction: 'Paint over legends, text, or artifacts to exclude them from tracking.',
    toastPasted: 'Loaded image from clipboard',
    toastLoaded: 'Loaded {name}',
    toastExtracted: 'Extracted {count} points for "{series}"',
    toastNoMatch: 'No curve pixels matched — try widening ΔE tolerance or checking ROI',
  },
  shortcutsModal: {
    title: 'Keyboard Shortcuts',
    items: [
      ['V', 'Pan / Inspect tool'],
      ['C', '4-Point Axis Calibration tool'],
      ['R', 'ROI Box selection tool'],
      ['I', 'CIELAB Color Track (auto-extract)'],
      ['B / E', 'Exclusion Mask Brush / Eraser'],
      ['A / D', 'Add & Drag Points / Delete Points'],
      ['Arrow Keys', 'Nudge selected anchor or point ±0.5 px (Shift: ±5 px)'],
      ['Space + Drag', 'Temporary pan in any tool'],
      ['Mouse Wheel', 'Zoom centered on cursor'],
      ['F / 1', 'Fit plot to viewport / Reset to 100% zoom'],
      ['Ctrl + V', 'Paste screenshot directly from clipboard'],
    ],
  },
};
