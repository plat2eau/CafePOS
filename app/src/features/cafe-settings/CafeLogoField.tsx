'use client'

import { useState } from 'react'
import { Pencil } from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Label } from '@/components/ui/label'
import {
  ImagePickerDialog,
  ImagePreview
} from '@/features/cafe-settings/ImagePickerDialog'
import { platformBranding } from '@/lib/platform-branding'

type CafeLogoValues = {
  logoUrl: string | null
  logoLightUrl: string | null
  logoDarkUrl: string | null
}

type CafeLogoFieldProps = CafeLogoValues & {
  cafeId: string
  cafeName: string
  isEditing: boolean
  onChange: (logos: CafeLogoValues) => void
}

type LogoVariant = 'light' | 'dark'

const logoUsageDescription =
  'Upload separate logos for light mode and dark mode so the mark keeps enough contrast in each theme.'

function getLogoFallback(cafeName: string) {
  return cafeName.trim().slice(0, 1).toUpperCase() || 'C'
}

function getLogoFallbackWarning({ logoDarkUrl, logoLightUrl, logoUrl }: CafeLogoValues) {
  const hasLightModeLogo = Boolean(logoDarkUrl)
  const hasDarkModeLogo = Boolean(logoLightUrl || logoUrl)

  if (hasLightModeLogo && hasDarkModeLogo) {
    return null
  }

  if (!hasLightModeLogo && hasDarkModeLogo) {
    return {
      description: 'The app will use the logo for dark mode in light mode as well.',
      title: 'Logo for light mode not found.'
    }
  }

  if (hasLightModeLogo && !hasDarkModeLogo) {
    return {
      description: 'The app will use the logo for light mode in dark mode as well.',
      title: 'Logo for dark mode not found.'
    }
  }

  return {
    description: `The app will use the ${platformBranding.appName} fallback logo in both modes.`,
    title: 'Logo for light mode and dark mode not found.'
  }
}

export function CafeLogoField({
  cafeId,
  cafeName,
  isEditing,
  logoDarkUrl,
  logoLightUrl,
  logoUrl,
  onChange
}: CafeLogoFieldProps) {
  const [activeVariant, setActiveVariant] = useState<LogoVariant | null>(null)
  const [localLightPreviewUrl, setLocalLightPreviewUrl] = useState<string | null>(null)
  const [localDarkPreviewUrl, setLocalDarkPreviewUrl] = useState<string | null>(null)
  const resolvedLightLogoUrl = logoLightUrl ?? logoUrl
  const resolvedDarkLogoUrl = logoDarkUrl
  const currentLogoUrl = activeVariant === 'dark' ? resolvedDarkLogoUrl : resolvedLightLogoUrl
  const activeVariantLabel = activeVariant === 'dark' ? 'logo for light mode' : 'logo for dark mode'
  const fallbackWarning = getLogoFallbackWarning({ logoDarkUrl, logoLightUrl, logoUrl })

  function openLogoPicker(variant: LogoVariant) {
    setActiveVariant(variant)
  }

  function saveLogo({ previewUrl, url }: { previewUrl: string | null; url: string }) {
    if (activeVariant === 'dark') {
      onChange({
        logoUrl,
        logoLightUrl,
        logoDarkUrl: url
      })
      setLocalDarkPreviewUrl(previewUrl)
      return
    }

    onChange({
      logoUrl: url,
      logoLightUrl: url,
      logoDarkUrl
    })
    setLocalLightPreviewUrl(previewUrl)
  }

  function deleteLogo(variant: LogoVariant) {
    if (variant === 'dark') {
      onChange({
        logoUrl,
        logoLightUrl,
        logoDarkUrl: null
      })
      setLocalDarkPreviewUrl(null)
      return
    }

    onChange({
      logoUrl: null,
      logoLightUrl: null,
      logoDarkUrl
    })
    setLocalLightPreviewUrl(null)
  }

  return (
    <div className="flex flex-col gap-3">
      <input type="hidden" name="logoUrl" value={logoUrl ?? ''} />
      <input type="hidden" name="logoLightUrl" value={logoLightUrl ?? ''} />
      <input type="hidden" name="logoDarkUrl" value={logoDarkUrl ?? ''} />
      <Label>Cafe logo</Label>
      <Alert variant="info">
        <AlertTitle>Logo theme usage</AlertTitle>
        <AlertDescription>{logoUsageDescription}</AlertDescription>
      </Alert>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium text-muted-foreground">Logo for light mode</span>
          <div className="relative">
            <ImagePreview
              alt={`${cafeName} dark logo for light mode`}
              fallback={getLogoFallback(cafeName)}
              url={localDarkPreviewUrl ?? resolvedDarkLogoUrl}
            />
            {isEditing ? (
              <button
                type="button"
                className="absolute inset-0 z-10 flex items-center justify-center rounded-md bg-background/35 text-sm font-semibold text-foreground backdrop-blur-[2px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                onClick={(event) => {
                  event.preventDefault()
                  openLogoPicker('dark')
                }}
              >
                <span className="inline-flex items-center gap-2 rounded-md bg-background/95 px-3 py-2 text-foreground shadow-md">
                  <Pencil className="size-4" aria-hidden="true" />
                  Edit
                </span>
              </button>
            ) : null}
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium text-muted-foreground">Logo for dark mode</span>
          <div className="relative">
            <ImagePreview
              alt={`${cafeName} light logo for dark mode`}
              fallback={getLogoFallback(cafeName)}
              url={localLightPreviewUrl ?? resolvedLightLogoUrl}
            />
            {isEditing ? (
              <button
                type="button"
                className="absolute inset-0 z-10 flex items-center justify-center rounded-md bg-background/35 text-sm font-semibold text-foreground backdrop-blur-[2px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                onClick={(event) => {
                  event.preventDefault()
                  openLogoPicker('light')
                }}
              >
                <span className="inline-flex items-center gap-2 rounded-md bg-background/95 px-3 py-2 text-foreground shadow-md">
                  <Pencil className="size-4" aria-hidden="true" />
                  Edit
                </span>
              </button>
            ) : null}
          </div>
        </div>
      </div>
      {!isEditing && fallbackWarning ? (
        <Alert variant="warning">
          <AlertTitle>{fallbackWarning.title}</AlertTitle>
          <AlertDescription>{fallbackWarning.description}</AlertDescription>
        </Alert>
      ) : null}
      <ImagePickerDialog
        context={{ cafeId, purpose: 'cafe-logo' }}
        description={`Choose the ${activeVariantLabel} from an image URL or local image.`}
        imageAlt={`${cafeName} ${activeVariantLabel} preview`}
        initialUrl={currentLogoUrl ?? null}
        open={activeVariant !== null}
        title={`Edit ${activeVariantLabel}`}
        onOpenChange={(open) => {
          if (!open) {
            setActiveVariant(null)
          }
        }}
        onRemove={() => {
          if (activeVariant) {
            deleteLogo(activeVariant)
          }
        }}
        onSave={saveLogo}
        removeLabel={`Remove ${activeVariantLabel}`}
      />
    </div>
  )
}
