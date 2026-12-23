import type { PointerEvent } from 'react'

/**
 * How far across an element the pointer is, from 0 at its left edge to 1 at its right.
 *
 * The homepage shows the dashboard a little smaller with CSS zoom. Browsers from before that was
 * standardised (they have no `currentCSSZoom`) leave the zoom out of an element's box but not out
 * of the pointer's position, so it is put back here.
 */
export function pointerShare({ clientX, currentTarget }: PointerEvent<HTMLElement>) {
  const { left, width } = currentTarget.getBoundingClientRect()
  let zoom = 1

  if (!('currentCSSZoom' in Element.prototype)) {
    for (let element: Element | null = currentTarget; element; element = element.parentElement) {
      zoom *= Number(getComputedStyle(element).zoom) || 1
    }
  }

  return (clientX - left * zoom) / (width * zoom)
}
