'use client'

// Type Imports
import type { ChildrenType } from '@core/types'

// Layouts put the page inside this instead of directly inside an HTML element.
//
// The page can still be loading when React attaches to the HTML the server sent. If it sits
// directly in an element, React pauses on that element, then restarts one step too far along,
// decides the page doesn't match (error #418) and draws everything again. Pausing on a
// component is safe. It shows up mostly on slow phones.
const PageSlot = ({ children }: ChildrenType) => children

export default PageSlot
