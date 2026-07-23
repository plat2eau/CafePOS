import type { RefObject } from 'react'
import { useEffect } from 'react'

type UseDismissibleMenuOptions = {
  isOpen: boolean
  containerRef: RefObject<HTMLElement | null>
  onClose: () => void
}

export function useDismissibleMenu({
  isOpen,
  containerRef,
  onClose
}: UseDismissibleMenuOptions) {
  useEffect(() => {
    if (!isOpen) {
      return
    }

    function handlePointerDown(event: PointerEvent) {
      if (!containerRef.current?.contains(event.target as Node)) {
        onClose()
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose()
      }
    }

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [containerRef, isOpen, onClose])
}

