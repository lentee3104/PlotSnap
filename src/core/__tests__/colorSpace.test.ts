import { describe, expect, it } from 'vitest';
import { deltaE2000, deltaE76, labChroma, labToRgb, rgbToLab } from '../colorSpace';
import type { LAB, RGB } from '../types';

describe('CIELAB colorSpace engine', () => {
  it('roundtrips sRGB <-> CIELAB within 1 byte channel precision', () => {
    const swatches: RGB[] = [
      [0, 0, 0],
      [255, 255, 255],
      [29, 78, 216], // datasheet blue
      [220, 38, 38], // crimson red
      [5, 150, 105], // emerald green
      [234, 88, 12], // vermilion orange
      [128, 128, 128], // mid gray
      [205, 213, 224], // light grid gray
    ];

    for (const rgb of swatches) {
      const lab = rgbToLab(rgb[0], rgb[1], rgb[2]);
      const back = labToRgb(lab);
      expect(Math.abs(back[0] - rgb[0])).toBeLessThanOrEqual(1);
      expect(Math.abs(back[1] - rgb[1])).toBeLessThanOrEqual(1);
      expect(Math.abs(back[2] - rgb[2])).toBeLessThanOrEqual(1);
    }
  });

  it('matches Sharma, Wu, Dalal (2005) CIEDE2000 reference test pairs', () => {
    // Classic pairs from Table 1 of Sharma, Wu & Dalal (2005)
    const pairs: { lab1: LAB; lab2: LAB; expected: number }[] = [
      { lab1: [50.0, 2.6772, -79.7751], lab2: [50.0, 0.0, -82.7485], expected: 2.0425 },
      { lab1: [50.0, 3.1571, -77.2803], lab2: [50.0, 0.0, -82.7485], expected: 2.8615 },
      { lab1: [50.0, 2.8361, -74.0200], lab2: [50.0, 0.0, -82.7485], expected: 3.4412 },
      { lab1: [50.0, 0.0, 0.0], lab2: [50.0, 0.0, 0.0], expected: 0.0 },
    ];

    for (const { lab1, lab2, expected } of pairs) {
      expect(deltaE2000(lab1, lab2)).toBeCloseTo(expected, 3);
    }
  });

  it('strongly separates colored curves from gray/black gridlines and anti-aliased noise', () => {
    const curveColors: RGB[] = [
      [29, 78, 216], // blue
      [220, 38, 38], // red
      [5, 150, 105], // green
      [234, 88, 12], // orange
    ];

    const gridGrays: RGB[] = [
      [255, 255, 255],
      [228, 230, 234],
      [184, 188, 194],
      [128, 128, 128],
      [64, 64, 64],
      [24, 24, 24],
    ];

    for (const curve of curveColors) {
      const curveLab = rgbToLab(curve[0], curve[1], curve[2]);
      expect(labChroma(curveLab)).toBeGreaterThan(40);

      // Slight anti-aliased blend (80% curve + 20% white) should remain well within ΔE <= 16
      const aaRgb: RGB = [
        Math.round(curve[0] * 0.8 + 255 * 0.2),
        Math.round(curve[1] * 0.8 + 255 * 0.2),
        Math.round(curve[2] * 0.8 + 255 * 0.2),
      ];
      const aaLab = rgbToLab(aaRgb[0], aaRgb[1], aaRgb[2]);
      expect(deltaE2000(curveLab, aaLab)).toBeLessThan(15);

      // Every neutral gray/black gridline must be perceptually far from the colored curve
      for (const gray of gridGrays) {
        const grayLab = rgbToLab(gray[0], gray[1], gray[2]);
        expect(labChroma(grayLab)).toBeLessThan(5);
        expect(deltaE2000(curveLab, grayLab)).toBeGreaterThan(24);
        expect(deltaE76(curveLab, grayLab)).toBeGreaterThan(35);
      }
    }
  });
});
