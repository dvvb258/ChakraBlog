/**
 * Reference theme tokens mirroring globals.css (light matches naruto.webp #f6f4f0,
 * dark matches sasuke.webp #181b21).
 */

export interface ThemeTokenSet {
  name: string
  primary: string
  primaryRgb: string
  primaryHover: string
  primaryHoverRgb: string
  secondary: string
  secondaryRgb: string
  secondaryHover: string
  secondaryHoverRgb: string
  accent: string
  accentRgb: string
  surface: string
  surfaceRgb: string
  surfaceHover: string
  surfaceHoverRgb: string
  border: string
  borderRgb: string
  borderHover: string
  borderHoverRgb: string
  textPrimary: string
  textPrimaryRgb: string
  textMuted: string
  textMutedRgb: string
  bg: string
  bgRgb: string
  glow: string
  shadowRgb: string
}

export const themeTokens: {
  light: ThemeTokenSet
  dark: ThemeTokenSet
} = {
  light: {
    name: '暖纸日常',
    primary: '#c24b1c',
    primaryRgb: '194 75 28',
    primaryHover: '#9e3a14',
    primaryHoverRgb: '158 58 20',
    secondary: '#d97706',
    secondaryRgb: '217 119 6',
    secondaryHover: '#b45309',
    secondaryHoverRgb: '180 83 9',
    accent: '#3f7652',
    accentRgb: '63 118 82',
    surface: '#fcfbf8',
    surfaceRgb: '252 251 248',
    surfaceHover: '#efebe3',
    surfaceHoverRgb: '239 235 227',
    border: '#ded7cc',
    borderRgb: '222 215 204',
    borderHover: '#c24b1c',
    borderHoverRgb: '194 75 28',
    textPrimary: '#292521',
    textPrimaryRgb: '41 37 33',
    textMuted: '#736a60',
    textMutedRgb: '115 106 96',
    bg: '#f6f4f0',
    bgRgb: '246 244 240',
    glow: 'rgba(194, 75, 28, 0.25)',
    shadowRgb: '41, 37, 33',
  },
  dark: {
    name: '静夜藏青',
    primary: '#7db2f2',
    primaryRgb: '125 178 242',
    primaryHover: '#a2c9f7',
    primaryHoverRgb: '162 201 247',
    secondary: '#94a3da',
    secondaryRgb: '148 163 218',
    secondaryHover: '#b3bfe6',
    secondaryHoverRgb: '179 191 230',
    accent: '#6ec19e',
    accentRgb: '110 193 158',
    surface: '#1e222a',
    surfaceRgb: '30 34 42',
    surfaceHover: '#252a34',
    surfaceHoverRgb: '37 42 52',
    border: '#303642',
    borderRgb: '48 54 66',
    borderHover: '#7db2f2',
    borderHoverRgb: '125 178 242',
    textPrimary: '#ecf0f5',
    textPrimaryRgb: '236 240 245',
    textMuted: '#949eaf',
    textMutedRgb: '148 158 175',
    bg: '#181b21',
    bgRgb: '24 27 33',
    glow: 'rgba(125, 178, 242, 0.25)',
    shadowRgb: '0, 0, 0',
  },
}
