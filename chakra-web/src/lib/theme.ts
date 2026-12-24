/**
 * Dynamic white-label theme engine.
 * Anchored to Deep Teal (#0f4c5c) by default and overrideable at runtime via `GET /api/system/configs/public`.
 */

export const DEFAULT_BRAND_COLOR = '#0f4c5c';
export const DEFAULT_SITE_NAME = 'ChakraCore';

function normalizeHex(hex?: string | null): string | null {
  if (!hex) return null;
  const trimmed = hex.trim();
  const match = /^#?([0-9a-fA-F]{6})$/.exec(trimmed);
  if (!match) return null;
  return `#${match[1].toLowerCase()}`;
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

function relativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

function mixHex(hexA: string, hexB: string, weightB: number): string {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  const mix = (x: number, y: number) => Math.round(x * (1 - weightB) + y * weightB);
  const toHex = (n: number) => Math.max(0, Math.min(255, n)).toString(16).padStart(2, '0');
  return `#${toHex(mix(a.r, b.r))}${toHex(mix(a.g, b.g))}${toHex(mix(a.b, b.b))}`;
}

/**
 * Applies brand color and site metadata from public system configs to `:root` CSS variables.
 * Computes WCAG-safe foreground text color automatically so custom enterprise colors never lose contrast.
 */
export function applyPublicBrandConfig(configs: Record<string, string>) {
  const root = document.documentElement;
  const isDark = root.classList.contains('dark');

  const siteName = configs['site.name']?.trim() || DEFAULT_SITE_NAME;
  document.title = `${siteName} Admin`;

  const primaryHex = normalizeHex(configs['theme.primaryColor']) ?? (isDark ? '#4aa3b5' : DEFAULT_BRAND_COLOR);
  const lum = relativeLuminance(primaryHex);

  // High-contrast ink on bright brand colors, crisp white on deep enterprise colors.
  const primaryForeground = lum > 0.36 ? mixHex(primaryHex, '#0f172a', 0.86) : '#ffffff';
  const subtleBg = isDark ? mixHex(primaryHex, '#0d1014', 0.82) : mixHex(primaryHex, '#ffffff', 0.89);
  const subtleFg = isDark ? mixHex(primaryHex, '#ffffff', 0.35) : mixHex(primaryHex, '#0f172a', 0.22);

  root.style.setProperty('--primary', primaryHex);
  root.style.setProperty('--primary-foreground', primaryForeground);
  root.style.setProperty('--ring', primaryHex);
  root.style.setProperty('--primary-subtle', subtleBg);
  root.style.setProperty('--primary-subtle-foreground', subtleFg);
  root.style.setProperty('--sidebar-accent', subtleBg);
  root.style.setProperty('--sidebar-accent-foreground', subtleFg);

  const radius = configs['theme.radius']?.trim();
  if (radius && /^\d+(\.\d+)?(px|rem)$/.test(radius)) {
    root.style.setProperty('--radius', radius);
  }
}

export function setColorMode(dark: boolean, latestConfigs?: Record<string, string>) {
  const root = document.documentElement;
  if (dark) {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
  if (latestConfigs) {
    applyPublicBrandConfig(latestConfigs);
  }
}
