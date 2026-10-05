import { useEffect, useRef, useState } from 'react'

type MenuCategorySection = { id: string; anchorId: string }

export function useAdminMenuCategoryNavigation(
  isOpen: boolean,
  menuCategorySections: MenuCategorySection[]
) {
  const [activeMenuCategoryId, setActiveMenuCategoryId] = useState('')
  const menuResultsRef = useRef<HTMLDivElement | null>(null)
  const navigatorInnerRef = useRef<HTMLDivElement | null>(null)
  const lastNavigatorScrollIdRef = useRef<string | null>(null)

  useEffect(() => {
    if (!menuCategorySections.length) {
      setActiveMenuCategoryId('')
      return
    }

    setActiveMenuCategoryId((current) =>
      menuCategorySections.some((category) => category.id === current)
        ? current
        : menuCategorySections[0].id
    )
  }, [menuCategorySections])

  useEffect(() => {
    if (!isOpen) {
      lastNavigatorScrollIdRef.current = null
      return
    }

    const container = menuResultsRef.current
    if (!container || menuCategorySections.length < 2) {
      return
    }

    let rafId: number | null = null

    const updateActiveCategory = () => {
      rafId = null
      const containerTop = container.getBoundingClientRect().top
      let bestId: string | null = null
      let bestTop = Number.NEGATIVE_INFINITY
      let closestPositiveId: string | null = null
      let closestPositiveTop = Number.POSITIVE_INFINITY

      for (const category of menuCategorySections) {
        const element = document.getElementById(category.anchorId)
        if (!(element instanceof HTMLElement)) {
          continue
        }

        const top = element.getBoundingClientRect().top - containerTop
        if (top <= 16 && top > bestTop) {
          bestTop = top
          bestId = category.id
        } else if (top > 16 && top < closestPositiveTop) {
          closestPositiveTop = top
          closestPositiveId = category.id
        }
      }

      const nextId = bestId ?? closestPositiveId ?? menuCategorySections[0]?.id ?? ''
      if (nextId && nextId !== activeMenuCategoryId) {
        setActiveMenuCategoryId(nextId)
      }
    }

    const handleScroll = () => {
      if (rafId !== null) return
      rafId = window.requestAnimationFrame(updateActiveCategory)
    }

    container.addEventListener('scroll', handleScroll, { passive: true })
    handleScroll()

    return () => {
      container.removeEventListener('scroll', handleScroll)
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId)
      }
    }
  }, [activeMenuCategoryId, isOpen, menuCategorySections])

  useEffect(() => {
    if (!isOpen || menuCategorySections.length < 2 || !activeMenuCategoryId) return

    const container = navigatorInnerRef.current
    if (!container || lastNavigatorScrollIdRef.current === activeMenuCategoryId) return

    const pill = container.querySelector(
      `[data-category-id="${activeMenuCategoryId}"]`
    ) as HTMLElement | null
    if (!pill) return

    lastNavigatorScrollIdRef.current = activeMenuCategoryId
    const containerRect = container.getBoundingClientRect()
    const pillRect = pill.getBoundingClientRect()
    if (pillRect.left < containerRect.left || pillRect.right > containerRect.right) {
      container.scrollTo({
        left: container.scrollLeft + pillRect.left - containerRect.left
          - (container.clientWidth - pillRect.width) / 2,
        behavior: 'smooth'
      })
    }
  }, [activeMenuCategoryId, isOpen, menuCategorySections.length])

  function jumpToMenuCategory(categoryId: string, anchorId: string) {
    const container = menuResultsRef.current
    const element = document.getElementById(anchorId)

    if (!(container instanceof HTMLElement) || !(element instanceof HTMLElement)) {
      return
    }

    const containerRect = container.getBoundingClientRect()
    const elementRect = element.getBoundingClientRect()
    const nextTop = container.scrollTop + (elementRect.top - containerRect.top) - 12

    container.scrollTo({
      top: Math.max(0, nextTop),
      behavior: 'smooth'
    })
    setActiveMenuCategoryId(categoryId)
  }

  return { activeMenuCategoryId, menuResultsRef, navigatorInnerRef, jumpToMenuCategory }
}
