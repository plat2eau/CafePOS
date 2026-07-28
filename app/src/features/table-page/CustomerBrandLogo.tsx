'use client'

import Image from 'next/image'
import { useEffect, useRef, useState } from 'react'

const requiredClicks = 5
const resetDelayMs = 1200
const celebrationDurationMs = 1600

export function CustomerBrandLogo() {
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
        aria-label="Cheekoo's"
        onClick={handleLogoClick}
      >
        <span className="customerBrandSparkles" aria-hidden="true" />
        <span className="customerBrandBlinkFrame">
          <Image
            src="/cheekoo-light.png"
            alt=""
            className="customerBrandBlinkAsset customerBrandBlinkAssetLight"
            width={894}
            height={144}
            priority
          />
          <Image
            src="/cheekoo-dark.png"
            alt=""
            className="customerBrandBlinkAsset customerBrandBlinkAssetDark"
            width={894}
            height={144}
            priority
          />
        </span>
      </button>
    </div>
  )
}
