'use client'

// React Imports
import { createContext, useState } from 'react'
import type { ReactNode } from 'react'

export const initialIntersections: Record<string, boolean> = {
  features: false,
  team: false,
  faq: false,
  'contact-us': false
}

type IntersectionContextProps = {
  intersections: Record<string, boolean>
  updateIntersections: (data: Record<string, boolean>) => void
}

export const IntersectionContext = createContext<IntersectionContextProps | null>(null)

export const IntersectionProvider = ({ children }: { children: ReactNode }) => {
  // States
  const [intersections, setIntersections] = useState(initialIntersections)

  // One section is current at a time: a section that arrives takes over, and one that
  // leaves only clears itself
  const updateIntersections = (data: Record<string, boolean>) => {
    setIntersections(prev =>
      Object.values(data).some(Boolean) ? { ...initialIntersections, ...data } : { ...prev, ...data }
    )
  }

  return (
    <IntersectionContext.Provider value={{ intersections, updateIntersections }}>
      {children}
    </IntersectionContext.Provider>
  )
}
