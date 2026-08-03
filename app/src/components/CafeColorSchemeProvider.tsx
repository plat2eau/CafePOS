'use client'

import { useEffect } from 'react'
import type { CafeColorScheme } from '@cafepos/backend-contract'
import { getCafeColorScheme } from '@/lib/cafe-color-schemes'
import { defaultColorScheme } from '@/lib/color-schemes'

type CafeColorSchemeProviderProps = {
  darkColorScheme?: CafeColorScheme | null
  lightColorScheme?: CafeColorScheme | null
}

type ProviderEntry = {
  darkColorScheme?: CafeColorScheme | null
  id: symbol
  lightColorScheme?: CafeColorScheme | null
}

const tokenProperties = {
  accent: '--accent',
  accentRgb: '--accent-rgb',
  bg: '--bg',
  bgGlow: '--bg-glow',
  bgGradientEnd: '--bg-gradient-end',
  bgGradientStart: '--bg-gradient-start',
  border: '--border',
  buttonText: '--button-text',
  cardBg: '--card-bg',
  cardBgStrong: '--card-bg-strong',
  muted: '--muted',
  panel: '--panel',
  panelStrong: '--panel-strong',
  primaryForeground: '--primary-foreground',
  shadowRgb: '--shadow-rgb',
  success: '--success',
  successGlow: '--success-glow',
  successSurfaceEnd: '--success-surface-end',
  successSurfaceStart: '--success-surface-start',
  text: '--text'
} as const

const providerEntries: ProviderEntry[] = []
let colorSchemeObserver: MutationObserver | null = null

function clearCafeTheme(root: HTMLElement) {
  for (const property of Object.values(tokenProperties)) {
    root.style.removeProperty(property)
  }

  root.removeAttribute('data-cafe-light-color-scheme')
  root.removeAttribute('data-cafe-dark-color-scheme')
}

function applyTopCafeTheme() {
  const root = document.documentElement
  const entry = providerEntries.at(-1)

  if (!entry) {
    clearCafeTheme(root)
    return
  }

  const lightTheme = getCafeColorScheme(entry.lightColorScheme)
  const darkTheme = getCafeColorScheme(entry.darkColorScheme)
  const mode = root.dataset.colorScheme ?? defaultColorScheme
  const tokens = mode === 'dark' ? darkTheme.dark : lightTheme.light

  root.dataset.cafeLightColorScheme = lightTheme.id
  root.dataset.cafeDarkColorScheme = darkTheme.id

  for (const [tokenName, property] of Object.entries(tokenProperties)) {
    root.style.setProperty(property, tokens[tokenName as keyof typeof tokenProperties])
  }
}

function ensureColorSchemeObserver() {
  if (colorSchemeObserver) {
    return
  }

  colorSchemeObserver = new MutationObserver(applyTopCafeTheme)
  colorSchemeObserver.observe(document.documentElement, {
    attributeFilter: ['data-color-scheme'],
    attributes: true
  })
}

function disconnectColorSchemeObserver() {
  if (providerEntries.length > 0 || !colorSchemeObserver) {
    return
  }

  colorSchemeObserver.disconnect()
  colorSchemeObserver = null
}

export function CafeColorSchemeProvider({
  darkColorScheme,
  lightColorScheme
}: CafeColorSchemeProviderProps) {
  useEffect(() => {
    const providerId = Symbol('cafe-color-scheme-provider')

    providerEntries.push({
      darkColorScheme,
      id: providerId,
      lightColorScheme
    })
    ensureColorSchemeObserver()
    applyTopCafeTheme()

    return () => {
      const providerIndex = providerEntries.findIndex((entry) => entry.id === providerId)

      if (providerIndex >= 0) {
        providerEntries.splice(providerIndex, 1)
      }

      applyTopCafeTheme()
      disconnectColorSchemeObserver()
    }
  }, [darkColorScheme, lightColorScheme])

  return null
}
