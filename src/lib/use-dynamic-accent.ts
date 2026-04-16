import { useEffect } from "react";

/**
 * Extracts the dominant vibrant color from an image and writes it to CSS
 * custom properties (--accent-h/-c/-l). The colorthief module is loaded
 * dynamically so it never runs during SSR.
 */
export function useDynamicAccent(imageUrl: string | null) {
  useEffect(() => {
    if (!imageUrl) return;
    let cancelled = false;

    (async () => {
      // Dynamic import keeps the package out of the SSR bundle
      const mod: any = await import("colorthief");
      const ColorThief = mod.default ?? mod;

      const img = new Image();
      img.crossOrigin = "anonymous";
      img.src = imageUrl;

      img.onload = () => {
        if (cancelled) return;
        try {
          const ct = new ColorThief();
          const palette = ct.getPalette(img, 5) as [number, number, number][];
          if (!palette?.length) return;

          // Pick the most vibrant, mid-lightness color
          const scored = palette.map((rgb) => {
            const [h, s, l] = rgbToHsl(rgb[0], rgb[1], rgb[2]);
            const score = s * (1 - Math.abs(l - 0.55) * 1.5);
            return { rgb, h, s, l, score };
          });
          scored.sort((a, b) => b.score - a.score);
          const winner = scored[0];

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
    })();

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
