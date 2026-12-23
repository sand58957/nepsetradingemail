// Next Imports
import { usePathname } from 'next/navigation'

// Hook Imports
import { useIntersection } from '@/hooks/useIntersection'

export type MenuItem = { label: string; href: string; icon: string; section: string | null }

export const menuItems: MenuItem[] = [
  { label: 'Home', href: '/', icon: 'tabler-home', section: null },
  { label: 'Features', href: '/#features', icon: 'tabler-bulb', section: 'features' },
  { label: 'Pricing', href: '/pricing', icon: 'tabler-tag', section: 'pricing-plans' },
  { label: 'FAQ', href: '/#faq', icon: 'tabler-help-circle', section: 'faq' },
  { label: 'Contact', href: '/#contact-us', icon: 'tabler-phone', section: 'contact-us' },
  { label: 'Blog', href: '/blog', icon: 'tabler-article', section: null }
]

/** Tells which menu item is the page, or the part of the homepage, on the screen */
export const useIsCurrent = () => {
  // Hooks
  const pathname = usePathname()
  const { intersections } = useIntersection()

  return ({ href, section }: MenuItem) => {
    if (href === '/pricing' && pathname === '/pricing') return true
    if (href === '/blog') return pathname.startsWith('/blog')
    if (section) return Boolean(intersections[section])

    return href === pathname && !menuItems.some(item => item.section && intersections[item.section])
  }
}
