export type AxisScale = 'linear' | 'log10';

export interface PixelPoint {
  x: number;
  y: number;
}

export interface DataPoint {
  x: number;
  y: number;
}

export type AnchorId = 'x1' | 'x2' | 'y1' | 'y2';

export interface CalibrationAnchor {
  pixel: PixelPoint | null;
  value: number;
}

export interface CalibrationConfig {
  x1: CalibrationAnchor;
  x2: CalibrationAnchor;
  y1: CalibrationAnchor;
  y2: CalibrationAnchor;
  xScale: AxisScale;
  yScale: AxisScale;
  xLabel: string;
  yLabel: string;
  title: string;
}

export type CalibrationErrorCode =
  | 'MISSING_ANCHORS'
  | 'INVALID_VALUE'
  | 'LOG_NON_POSITIVE_X'
  | 'LOG_NON_POSITIVE_Y'
  | 'IDENTICAL_X_VALUES'
  | 'IDENTICAL_Y_VALUES'
  | 'DEGENERATE_X_AXIS'
  | 'DEGENERATE_Y_AXIS'
  | 'COLLINEAR_AXES';

export interface CalibrationDiagnostics {
  tiltXDeg: number;
  tiltYDeg: number;
  tiltAngleDeg: number;
  orthogonalityErrorDeg: number;
  xPixelsPerUnit: number;
  yPixelsPerUnit: number;
  determinant: number;
}

export interface PlotBoundsPixels {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export interface CalibrationModel {
  valid: true;
  config: CalibrationConfig;
  origin: PixelPoint;
  ex: PixelPoint;
  ey: PixelPoint;
  invM: [[number, number], [number, number]];
  diagnostics: CalibrationDiagnostics;
  pixelToData(pt: PixelPoint): DataPoint;
  dataToPixel(pt: DataPoint): PixelPoint | null;
  pixelToMapped(pt: PixelPoint): { u: number; w: number };
  mappedToPixel(u: number, w: number): PixelPoint;
  getPlotBoundsPixels(): PlotBoundsPixels;
}

export interface CalibrationInvalid {
  valid: false;
  errors: CalibrationErrorCode[];
}

export type CalibrationResult = CalibrationModel | CalibrationInvalid;

export type RGB = [number, number, number];
export type LAB = [number, number, number];

export interface ROI {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ImageBuffer {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

export type ResampleMode = 'none' | 'linear' | 'log10';

export interface ExtractionParams {
  deltaETolerance: number;
  suppressGridlines: boolean;
  jumpFilterStrength: number;
  smoothingWindow: number;
  resampleMode: ResampleMode;
  resampleCount: number;
  columnStep: number;
}

export interface ExtractedPoint {
  id: string;
  px: number;
  py: number;
  x: number;
  y: number;
  manual?: boolean;
}

export interface DataSeries {
  id: string;
  name: string;
  color: string;
  targetRgb: RGB | null;
  seedPixel: PixelPoint | null;
  visible: boolean;
  points: ExtractedPoint[];
}

export type CsvLayout = 'separate' | 'aligned';
export type NumberNotation = 'auto' | 'fixed' | 'scientific';

export interface CsvExportOptions {
  layout: CsvLayout;
  decimals: number;
  notation: NumberNotation;
}

export type PythonTemplate = 'ieee' | 'nature' | 'datasheet';

export interface PythonExportOptions {
  template: PythonTemplate;
  savePdfSvg: boolean;
  decimals: number;
}

export interface MatlabExportOptions {
  decimals: number;
  exportVectorPdf: boolean;
}

export interface CLutExportOptions {
  prefix: string;
  useDouble: boolean;
  decimals: number;
}

export interface ImageMetadata {
  name: string;
  width: number;
  height: number;
  source: 'sample' | 'upload' | 'paste';
}
