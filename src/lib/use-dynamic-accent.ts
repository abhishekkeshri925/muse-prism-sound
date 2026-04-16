import { useEffect } from "react";
// @ts-ignore - colorthief ships no types
import * as ColorThiefMod from "colorthief";

const ColorThief: new () => {
  getPalette: (img: HTMLImageElement, count: number) => [number, number, number][];
  getColor: (img: HTMLImageElement) => [number, number, number];
} =
  // colorthief ships both a default and a named export depending on bundler
  (ColorThiefMod as any).default ?? (ColorThiefMod as any);

/**
 * Extracts the dominant color from an image and writes it to CSS custom
 * properties (--accent-h, --accent-c, --accent-l). The transition is handled
 * by CSS in styles.css, giving a smooth color shift.
 */
export function useDynamicAccent(imageUrl: string | null) {
  useEffect(() => {
    if (!imageUrl) return;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = imageUrl;
    let cancelled = false;

    img.onload = () => {
      if (cancelled) return;
      try {
        const ct = new ColorThief();
        const palette = ct.getPalette(img, 5) as [number, number, number][];
        if (!palette?.length) return;

        // Pick the most vibrant color (highest saturation × reasonable lightness)
        const scored = palette.map((rgb) => {
          const [h, s, l] = rgbToHsl(rgb[0], rgb[1], rgb[2]);
          // Reject too dark / too light / too desaturated
          const score = s * (1 - Math.abs(l - 0.55) * 1.5);
          return { rgb, h, s, l, score };
        });
        scored.sort((a, b) => b.score - a.score);
        const winner = scored[0];

        // Convert HSL → OKLCH approximation by remapping ranges
        const accentH = winner.h * 360;
        const accentC = Math.min(0.22, 0.08 + winner.s * 0.18);
        const accentL = Math.max(0.55, Math.min(0.72, winner.l + 0.05));

        const root = document.documentElement;
        root.style.setProperty("--accent-h", accentH.toFixed(2));
        root.style.setProperty("--accent-c", accentC.toFixed(3));
        root.style.setProperty("--accent-l", accentL.toFixed(3));
      } catch (e) {
        console.warn("Color extraction failed", e);
      }
    };

    return () => {
      cancelled = true;
    };
  }, [imageUrl]);
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      case b:
        h = (r - g) / d + 4;
        break;
    }
    h /= 6;
  }
  return [h, s, l];
}
