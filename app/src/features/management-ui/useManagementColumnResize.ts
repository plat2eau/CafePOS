'use client'

import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'

type ResizableColumn = {
  header: string
  key: string
}

type ActiveResize = {
  columnKey: string
  pointerId: number
  startX: number
  startWidth: number
}

const minColumnWidth = 56
const maxColumnWidth = 640

function clampColumnWidth(width: number) {
  return Math.min(maxColumnWidth, Math.max(minColumnWidth, Math.round(width)))
}

export function useManagementColumnResize(columns: ResizableColumn[]) {
  const [columnWidths, setColumnWidths] = useState<Record<string, number>>({})
  const activeResizeRef = useRef<ActiveResize | null>(null)

  useEffect(() => {
    setColumnWidths((current) => {
      const visibleKeys = new Set(columns.map((column) => column.key))
      const next = Object.fromEntries(
        Object.entries(current).filter(([columnKey]) => visibleKeys.has(columnKey))
      )

      return Object.keys(next).length === Object.keys(current).length ? current : next
    })
  }, [columns])

  useEffect(() => {
    function handlePointerMove(event: globalThis.PointerEvent) {
      const activeResize = activeResizeRef.current

      if (!activeResize || event.pointerId !== activeResize.pointerId) return

      const nextWidth = clampColumnWidth(
        activeResize.startWidth + event.clientX - activeResize.startX
      )

      setColumnWidths((current) => ({
        ...current,
        [activeResize.columnKey]: nextWidth
      }))
    }

    function handlePointerUp(event: globalThis.PointerEvent) {
      if (activeResizeRef.current?.pointerId === event.pointerId) {
        activeResizeRef.current = null
      }
    }

    window.addEventListener('pointermove', handlePointerMove)
    window.addEventListener('pointerup', handlePointerUp)
    window.addEventListener('pointercancel', handlePointerUp)

    return () => {
      window.removeEventListener('pointermove', handlePointerMove)
      window.removeEventListener('pointerup', handlePointerUp)
      window.removeEventListener('pointercancel', handlePointerUp)
    }
  }, [])

  const getColumnStyle = useCallback(
    (columnKey: string): CSSProperties | undefined => {
      const width = columnWidths[columnKey]

      return width ? { width, minWidth: width, maxWidth: width } : undefined
    },
    [columnWidths]
  )

  const startResize = useCallback((column: ResizableColumn, event: PointerEvent<HTMLElement>) => {
    if (!column.header) return

    const headerCell = event.currentTarget.closest('th')
    const startWidth = headerCell?.getBoundingClientRect().width ?? minColumnWidth

    event.preventDefault()
    event.stopPropagation()
    event.currentTarget.setPointerCapture(event.pointerId)

    activeResizeRef.current = {
      columnKey: column.key,
      pointerId: event.pointerId,
      startX: event.clientX,
      startWidth
    }
  }, [])

  const resetColumnWidth = useCallback((columnKey: string) => {
    setColumnWidths((current) => {
      const next = { ...current }

      delete next[columnKey]

      return next
    })
  }, [])

  return {
    getColumnStyle,
    resetColumnWidth,
    startResize
  }
}
