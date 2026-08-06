import type { CafeColorScheme } from '@cafepos/backend-contract'
import { platformBranding } from '@/lib/platform-branding'

type CafeThemeModeTokens = {
  accent: string
  accentRgb: string
  bg: string
  bgGlow: string
  bgGradientEnd: string
  bgGradientStart: string
  border: string
  buttonText: string
  cardBg: string
  cardBgStrong: string
  muted: string
  panel: string
  panelStrong: string
  primaryForeground: string
  shadowRgb: string
  success: string
  successGlow: string
  successSurfaceEnd: string
  successSurfaceStart: string
  text: string
}

export type CafeColorSchemeDefinition = {
  dark: CafeThemeModeTokens
  id: CafeColorScheme
  label: string
  light: CafeThemeModeTokens
}

export const defaultCafeColorScheme: CafeColorScheme = 'cafepos-house'

export const cafeColorSchemes = [
  {
    id: 'cafepos-house',
    label: `${platformBranding.appName} House`,
    light: {
      bg: '#f5efe6',
      panel: 'rgba(255, 251, 245, 0.92)',
      panelStrong: 'rgba(255, 253, 250, 0.96)',
      cardBg: 'rgba(255, 255, 255, 0.72)',
      cardBgStrong: 'rgba(255, 255, 255, 0.84)',
      buttonText: '#fff8ef',
      text: '#2b2017',
      muted: '#6b5848',
      border: '#d8c7b4',
      accent: '#7b4b25',
      accentRgb: '123 75 37',
      shadowRgb: '55 32 16',
      bgGlow: 'rgb(255 241 220 / 0.8)',
      bgGradientStart: '#faf3e8',
      bgGradientEnd: '#efe3d1',
      successGlow: 'rgb(63 115 74 / 0.14)',
      success: '#3f734a',
      successSurfaceStart: 'rgb(245 255 246 / 0.98)',
      successSurfaceEnd: 'rgb(255 255 255 / 0.92)',
      primaryForeground: '#fff8ef'
    },
    dark: {
      bg: '#121b28',
      panel: 'rgb(21 30 42 / 0.9)',
      panelStrong: 'rgb(24 35 49 / 0.96)',
      cardBg: 'rgb(20 31 44 / 0.84)',
      cardBgStrong: 'rgb(26 38 53 / 0.92)',
      buttonText: '#eff7ff',
      text: '#edf4ff',
      muted: '#9eb2c8',
      border: '#314559',
      accent: '#7dd3fc',
      accentRgb: '125 211 252',
      shadowRgb: '3 10 20',
      bgGlow: 'rgb(58 98 138 / 0.4)',
      bgGradientStart: '#162131',
      bgGradientEnd: '#0d141f',
      successGlow: 'rgb(74 222 128 / 0.18)',
      success: '#86efac',
      successSurfaceStart: 'rgb(18 58 42 / 0.9)',
      successSurfaceEnd: 'rgb(20 31 44 / 0.94)',
      primaryForeground: '#08131f'
    }
  },
  {
    id: 'jade-counter',
    label: 'Jade Counter',
    light: {
      bg: '#f3f7f1',
      panel: 'rgba(250, 255, 249, 0.92)',
      panelStrong: 'rgba(253, 255, 251, 0.96)',
      cardBg: 'rgba(255, 255, 255, 0.74)',
      cardBgStrong: 'rgba(255, 255, 255, 0.86)',
      buttonText: '#f0fffb',
      text: '#17251d',
      muted: '#53685d',
      border: '#c8d8cc',
      accent: '#0f766e',
      accentRgb: '15 118 110',
      shadowRgb: '18 46 38',
      bgGlow: 'rgb(208 244 225 / 0.72)',
      bgGradientStart: '#f7fbf4',
      bgGradientEnd: '#e7f1e7',
      successGlow: 'rgb(34 197 94 / 0.14)',
      success: '#15803d',
      successSurfaceStart: 'rgb(240 253 244 / 0.98)',
      successSurfaceEnd: 'rgb(255 255 255 / 0.92)',
      primaryForeground: '#f0fffb'
    },
    dark: {
      bg: '#0d1b18',
      panel: 'rgb(16 34 30 / 0.9)',
      panelStrong: 'rgb(18 41 35 / 0.96)',
      cardBg: 'rgb(17 38 33 / 0.84)',
      cardBgStrong: 'rgb(21 48 41 / 0.92)',
      buttonText: '#062320',
      text: '#ecfdf5',
      muted: '#9fc8b8',
      border: '#25483f',
      accent: '#5eead4',
      accentRgb: '94 234 212',
      shadowRgb: '2 18 15',
      bgGlow: 'rgb(20 184 166 / 0.3)',
      bgGradientStart: '#10241f',
      bgGradientEnd: '#081410',
      successGlow: 'rgb(134 239 172 / 0.16)',
      success: '#86efac',
      successSurfaceStart: 'rgb(12 58 43 / 0.9)',
      successSurfaceEnd: 'rgb(17 38 33 / 0.94)',
      primaryForeground: '#062320'
    }
  },
  {
    id: 'saffron-ledger',
    label: 'Saffron Ledger',
    light: {
      bg: '#fff7ed',
      panel: 'rgba(255, 251, 244, 0.92)',
      panelStrong: 'rgba(255, 253, 249, 0.96)',
      cardBg: 'rgba(255, 255, 255, 0.74)',
      cardBgStrong: 'rgba(255, 255, 255, 0.86)',
      buttonText: '#fff7ed',
      text: '#2a1607',
      muted: '#765b45',
      border: '#e8cdb4',
      accent: '#a44608',
      accentRgb: '164 70 8',
      shadowRgb: '68 30 8',
      bgGlow: 'rgb(254 215 170 / 0.72)',
      bgGradientStart: '#fff8ed',
      bgGradientEnd: '#f5e4cd',
      successGlow: 'rgb(101 163 13 / 0.14)',
      success: '#4d7c0f',
      successSurfaceStart: 'rgb(247 254 231 / 0.98)',
      successSurfaceEnd: 'rgb(255 255 255 / 0.92)',
      primaryForeground: '#fff7ed'
    },
    dark: {
      bg: '#1f1510',
      panel: 'rgb(39 27 20 / 0.9)',
      panelStrong: 'rgb(47 32 23 / 0.96)',
      cardBg: 'rgb(42 28 20 / 0.84)',
      cardBgStrong: 'rgb(52 35 24 / 0.92)',
      buttonText: '#211403',
      text: '#fff7ed',
      muted: '#dfbda0',
      border: '#5b3b29',
      accent: '#fbbf24',
      accentRgb: '251 191 36',
      shadowRgb: '22 10 4',
      bgGlow: 'rgb(217 119 6 / 0.28)',
      bgGradientStart: '#2a1a12',
      bgGradientEnd: '#150d09',
      successGlow: 'rgb(132 204 22 / 0.16)',
      success: '#bef264',
      successSurfaceStart: 'rgb(58 42 12 / 0.9)',
      successSurfaceEnd: 'rgb(42 28 20 / 0.94)',
      primaryForeground: '#211403'
    }
  },
  {
    id: 'rose-cardamom',
    label: 'Rose Cardamom',
    light: {
      bg: '#fff1f2',
      panel: 'rgba(255, 247, 248, 0.92)',
      panelStrong: 'rgba(255, 251, 252, 0.96)',
      cardBg: 'rgba(255, 255, 255, 0.74)',
      cardBgStrong: 'rgba(255, 255, 255, 0.86)',
      buttonText: '#fff1f2',
      text: '#2b171c',
      muted: '#76545d',
      border: '#e8c3ca',
      accent: '#b4234a',
      accentRgb: '180 35 74',
      shadowRgb: '66 18 32',
      bgGlow: 'rgb(251 207 232 / 0.62)',
      bgGradientStart: '#fff5f7',
      bgGradientEnd: '#f7dfe4',
      successGlow: 'rgb(101 163 13 / 0.14)',
      success: '#4d7c0f',
      successSurfaceStart: 'rgb(247 254 231 / 0.98)',
      successSurfaceEnd: 'rgb(255 255 255 / 0.92)',
      primaryForeground: '#fff1f2'
    },
    dark: {
      bg: '#211419',
      panel: 'rgb(42 24 31 / 0.9)',
      panelStrong: 'rgb(51 28 37 / 0.96)',
      cardBg: 'rgb(45 25 34 / 0.84)',
      cardBgStrong: 'rgb(56 30 42 / 0.92)',
      buttonText: '#2b0712',
      text: '#fff1f2',
      muted: '#e4a9b7',
      border: '#663240',
      accent: '#fda4af',
      accentRgb: '253 164 175',
      shadowRgb: '22 6 12',
      bgGlow: 'rgb(225 29 72 / 0.26)',
      bgGradientStart: '#2c1820',
      bgGradientEnd: '#160b10',
      successGlow: 'rgb(134 239 172 / 0.15)',
      success: '#86efac',
      successSurfaceStart: 'rgb(48 42 18 / 0.9)',
      successSurfaceEnd: 'rgb(45 25 34 / 0.94)',
      primaryForeground: '#2b0712'
    }
  },
  {
    id: 'coastal-blue',
    label: 'Coastal Blue',
    light: {
      bg: '#eff8fb',
      panel: 'rgba(247, 253, 255, 0.92)',
      panelStrong: 'rgba(251, 254, 255, 0.96)',
      cardBg: 'rgba(255, 255, 255, 0.74)',
      cardBgStrong: 'rgba(255, 255, 255, 0.86)',
      buttonText: '#eff8fb',
      text: '#12323a',
      muted: '#506b73',
      border: '#bfdae2',
      accent: '#0e7490',
      accentRgb: '14 116 144',
      shadowRgb: '12 47 57',
      bgGlow: 'rgb(186 230 253 / 0.66)',
      bgGradientStart: '#f4fbfd',
      bgGradientEnd: '#dceff5',
      successGlow: 'rgb(20 184 166 / 0.14)',
      success: '#0f766e',
      successSurfaceStart: 'rgb(240 253 250 / 0.98)',
      successSurfaceEnd: 'rgb(255 255 255 / 0.92)',
      primaryForeground: '#eff8fb'
    },
    dark: {
      bg: '#081b23',
      panel: 'rgb(12 32 42 / 0.9)',
      panelStrong: 'rgb(14 39 52 / 0.96)',
      cardBg: 'rgb(13 36 48 / 0.84)',
      cardBgStrong: 'rgb(16 45 60 / 0.92)',
      buttonText: '#05232a',
      text: '#e6f7fb',
      muted: '#9fc9d4',
      border: '#234e5d',
      accent: '#67e8f9',
      accentRgb: '103 232 249',
      shadowRgb: '2 14 20',
      bgGlow: 'rgb(8 145 178 / 0.32)',
      bgGradientStart: '#0c2631',
      bgGradientEnd: '#051018',
      successGlow: 'rgb(94 234 212 / 0.16)',
      success: '#5eead4',
      successSurfaceStart: 'rgb(13 58 62 / 0.9)',
      successSurfaceEnd: 'rgb(13 36 48 / 0.94)',
      primaryForeground: '#05232a'
    }
  },
  {
    id: 'fig-olive',
    label: 'Fig & Olive',
    light: {
      bg: '#f6f4ee',
      panel: 'rgba(253, 251, 245, 0.92)',
      panelStrong: 'rgba(255, 254, 250, 0.96)',
      cardBg: 'rgba(255, 255, 255, 0.74)',
      cardBgStrong: 'rgba(255, 255, 255, 0.86)',
      buttonText: '#fbf8ff',
      text: '#242018',
      muted: '#675f4f',
      border: '#d8d0bc',
      accent: '#6d5a8d',
      accentRgb: '109 90 141',
      shadowRgb: '40 34 55',
      bgGlow: 'rgb(229 220 192 / 0.68)',
      bgGradientStart: '#faf8f1',
      bgGradientEnd: '#ebe6d5',
      successGlow: 'rgb(132 153 75 / 0.16)',
      success: '#667b2f',
      successSurfaceStart: 'rgb(250 253 238 / 0.98)',
      successSurfaceEnd: 'rgb(255 255 255 / 0.92)',
      primaryForeground: '#fbf8ff'
    },
    dark: {
      bg: '#17151f',
      panel: 'rgb(28 25 38 / 0.9)',
      panelStrong: 'rgb(35 31 48 / 0.96)',
      cardBg: 'rgb(31 28 43 / 0.84)',
      cardBgStrong: 'rgb(39 35 54 / 0.92)',
      buttonText: '#171f09',
      text: '#f5f1ff',
      muted: '#c8bed9',
      border: '#4c465f',
      accent: '#c2d37a',
      accentRgb: '194 211 122',
      shadowRgb: '7 6 15',
      bgGlow: 'rgb(109 90 141 / 0.32)',
      bgGradientStart: '#211d2e',
      bgGradientEnd: '#0f0d16',
      successGlow: 'rgb(190 242 100 / 0.16)',
      success: '#bef264',
      successSurfaceStart: 'rgb(49 58 25 / 0.9)',
      successSurfaceEnd: 'rgb(31 28 43 / 0.94)',
      primaryForeground: '#171f09'
    }
  },
  {
    id: 'pistachio-cream',
    label: 'Pistachio Cream',
    light: {
      bg: '#f7f8ef',
      panel: 'rgba(253, 255, 247, 0.92)',
      panelStrong: 'rgba(255, 255, 251, 0.96)',
      cardBg: 'rgba(255, 255, 255, 0.74)',
      cardBgStrong: 'rgba(255, 255, 255, 0.86)',
      buttonText: '#f8fff5',
      text: '#1d2619',
      muted: '#5d6b54',
      border: '#d2ddc7',
      accent: '#4f7f45',
      accentRgb: '79 127 69',
      shadowRgb: '30 48 24',
      bgGlow: 'rgb(220 252 231 / 0.62)',
      bgGradientStart: '#fbfcf2',
      bgGradientEnd: '#e9efd9',
      successGlow: 'rgb(79 127 69 / 0.16)',
      success: '#4f7f45',
      successSurfaceStart: 'rgb(247 254 231 / 0.98)',
      successSurfaceEnd: 'rgb(255 255 255 / 0.92)',
      primaryForeground: '#f8fff5'
    },
    dark: {
      bg: '#101a14',
      panel: 'rgb(19 32 24 / 0.9)',
      panelStrong: 'rgb(24 40 30 / 0.96)',
      cardBg: 'rgb(22 36 27 / 0.84)',
      cardBgStrong: 'rgb(28 47 35 / 0.92)',
      buttonText: '#062216',
      text: '#effff5',
      muted: '#b2d4bf',
      border: '#375344',
      accent: '#a7f3d0',
      accentRgb: '167 243 208',
      shadowRgb: '4 18 9',
      bgGlow: 'rgb(34 197 94 / 0.26)',
      bgGradientStart: '#18261d',
      bgGradientEnd: '#09110c',
      successGlow: 'rgb(167 243 208 / 0.18)',
      success: '#a7f3d0',
      successSurfaceStart: 'rgb(18 58 34 / 0.9)',
      successSurfaceEnd: 'rgb(22 36 27 / 0.94)',
      primaryForeground: '#062216'
    }
  },
  {
    id: 'charcoal-copper',
    label: 'Charcoal Copper',
    light: {
      bg: '#f7f3ef',
      panel: 'rgba(255, 251, 247, 0.92)',
      panelStrong: 'rgba(255, 253, 250, 0.96)',
      cardBg: 'rgba(255, 255, 255, 0.74)',
      cardBgStrong: 'rgba(255, 255, 255, 0.86)',
      buttonText: '#fff8f1',
      text: '#211a16',
      muted: '#68594f',
      border: '#dcc9ba',
      accent: '#8b4a26',
      accentRgb: '139 74 38',
      shadowRgb: '45 28 20',
      bgGlow: 'rgb(234 179 126 / 0.58)',
      bgGradientStart: '#fbf6f0',
      bgGradientEnd: '#ebded3',
      successGlow: 'rgb(63 115 74 / 0.14)',
      success: '#3f734a',
      successSurfaceStart: 'rgb(245 255 246 / 0.98)',
      successSurfaceEnd: 'rgb(255 255 255 / 0.92)',
      primaryForeground: '#fff8f1'
    },
    dark: {
      bg: '#141312',
      panel: 'rgb(27 25 23 / 0.9)',
      panelStrong: 'rgb(34 31 29 / 0.96)',
      cardBg: 'rgb(31 29 27 / 0.84)',
      cardBgStrong: 'rgb(41 37 34 / 0.92)',
      buttonText: '#241205',
      text: '#fff6ec',
      muted: '#d8bda7',
      border: '#51423a',
      accent: '#f0a35b',
      accentRgb: '240 163 91',
      shadowRgb: '5 5 5',
      bgGlow: 'rgb(194 105 48 / 0.25)',
      bgGradientStart: '#211c18',
      bgGradientEnd: '#0b0a09',
      successGlow: 'rgb(134 239 172 / 0.14)',
      success: '#86efac',
      successSurfaceStart: 'rgb(47 43 26 / 0.9)',
      successSurfaceEnd: 'rgb(31 29 27 / 0.94)',
      primaryForeground: '#241205'
    }
  },
  {
    id: 'ink-porcelain',
    label: 'Ink & Porcelain',
    light: {
      bg: '#f6f8fb',
      panel: 'rgba(250, 252, 255, 0.92)',
      panelStrong: 'rgba(253, 254, 255, 0.96)',
      cardBg: 'rgba(255, 255, 255, 0.74)',
      cardBgStrong: 'rgba(255, 255, 255, 0.86)',
      buttonText: '#f8fafc',
      text: '#172033',
      muted: '#59667a',
      border: '#ccd5e1',
      accent: '#334155',
      accentRgb: '51 65 85',
      shadowRgb: '23 32 51',
      bgGlow: 'rgb(203 213 225 / 0.62)',
      bgGradientStart: '#fbfcff',
      bgGradientEnd: '#e6ebf2',
      successGlow: 'rgb(34 197 94 / 0.13)',
      success: '#15803d',
      successSurfaceStart: 'rgb(240 253 244 / 0.98)',
      successSurfaceEnd: 'rgb(255 255 255 / 0.92)',
      primaryForeground: '#f8fafc'
    },
    dark: {
      bg: '#0f172a',
      panel: 'rgb(20 28 44 / 0.9)',
      panelStrong: 'rgb(27 37 56 / 0.96)',
      cardBg: 'rgb(24 33 50 / 0.84)',
      cardBgStrong: 'rgb(31 42 62 / 0.92)',
      buttonText: '#0f172a',
      text: '#f8fafc',
      muted: '#b6c2d1',
      border: '#3b485d',
      accent: '#cbd5e1',
      accentRgb: '203 213 225',
      shadowRgb: '3 7 18',
      bgGlow: 'rgb(100 116 139 / 0.28)',
      bgGradientStart: '#182235',
      bgGradientEnd: '#080d18',
      successGlow: 'rgb(134 239 172 / 0.14)',
      success: '#86efac',
      successSurfaceStart: 'rgb(23 47 42 / 0.9)',
      successSurfaceEnd: 'rgb(24 33 50 / 0.94)',
      primaryForeground: '#0f172a'
    }
  }
] as const satisfies CafeColorSchemeDefinition[]

export function getCafeColorScheme(id: CafeColorScheme | null | undefined) {
  return cafeColorSchemes.find((scheme) => scheme.id === id) ?? cafeColorSchemes[0]
}

export function getCafeColorSchemeLabel(id: CafeColorScheme | null | undefined) {
  return getCafeColorScheme(id).label
}
