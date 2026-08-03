'use client'

import Image from 'next/image'
import { useEffect, useRef, useState } from 'react'
import { platformBranding } from '@/lib/platform-branding'

const requiredClicks = 5
const resetDelayMs = 1200
const celebrationDurationMs = 1600

export function CustomerBrandLogo({
  brandName,
  logoDarkUrl,
  logoLightUrl,
  logoUrl
}: {
  brandName?: string | null
  logoDarkUrl?: string | null
  logoLightUrl?: string | null
  logoUrl?: string | null
}) {
  const [clickCount, setClickCount] = useState(0)
  const [isCelebrating, setIsCelebrating] = useState(false)
  const resetTimeoutRef = useRef<number | null>(null)
  const celebrationTimeoutRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (resetTimeoutRef.current !== null) {
        window.clearTimeout(resetTimeoutRef.current)
      }

      if (celebrationTimeoutRef.current !== null) {
        window.clearTimeout(celebrationTimeoutRef.current)
      }
    }
  }, [])

  function handleLogoClick() {
    window.clearTimeout(resetTimeoutRef.current ?? undefined)

    setClickCount((currentCount) => {
      const nextCount = currentCount + 1

      if (nextCount >= requiredClicks) {
        startCelebration()
        return 0
      }

      resetTimeoutRef.current = window.setTimeout(() => {
        setClickCount(0)
      }, resetDelayMs)

      return nextCount
    })
  }

  function startCelebration() {
    window.clearTimeout(celebrationTimeoutRef.current ?? undefined)
    setIsCelebrating(false)
    window.requestAnimationFrame(() => {
      setIsCelebrating(true)
    })
    celebrationTimeoutRef.current = window.setTimeout(() => {
      setIsCelebrating(false)
    }, celebrationDurationMs)
  }

  return (
    <div className={`customerBrandBlink ${isCelebrating ? 'isCelebrating' : ''}`}>
      <button
        className="customerBrandBlinkButton"
        type="button"
        aria-label={brandName?.trim() || platformBranding.appName}
        onClick={handleLogoClick}
      >
        <span className="customerBrandSparkles" aria-hidden="true" />
        <span className="customerBrandBlinkFrame">
          {logoLightUrl || logoDarkUrl || logoUrl ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={logoDarkUrl ?? logoUrl ?? logoLightUrl ?? ''}
                alt=""
                className="customerBrandBlinkAsset customerBrandBlinkAssetCustomLight"
              />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={logoLightUrl ?? logoUrl ?? logoDarkUrl ?? ''}
                alt=""
                className="customerBrandBlinkAsset customerBrandBlinkAssetCustomDark"
              />
            </>
          ) : (
            <>
              <Image
                src={platformBranding.logoLightPath}
                alt=""
                className="customerBrandBlinkAsset customerBrandBlinkAssetLight"
                width={894}
                height={144}
                priority
              />
              <Image
                src={platformBranding.logoDarkPath}
                alt=""
                className="customerBrandBlinkAsset customerBrandBlinkAssetDark"
                width={894}
                height={144}
                priority
              />
            </>
          )}
        </span>
      </button>
    </div>
  )
}
