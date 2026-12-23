// React Imports
import { useId } from 'react'
import type { SVGAttributes } from 'react'

// The chat bubble around the mark, shared with whatever needs its outline
export const bubblePath = 'M5 95.5 9.9 70.8A46.5 46.5 0 1 1 29.9 90.4Z'

const Logo = (props: SVGAttributes<SVGElement>) => {
  // The mark appears several times on a page, so each one needs its own gradient name. In a part of
  // the page that loads later the browser can count to another name than the server did. The
  // server's stays, on the gradient and on all that use it, so that is nothing to warn about.
  const id = `logo-${useId().replace(/\W/g, '')}`
  const green = `url(#${id})`

  return (
    <svg
      width='1em'
      height='1em'
      viewBox='0 0 100 100'
      fill='none'
      xmlns='http://www.w3.org/2000/svg'
      aria-hidden='true'
      {...props}
    >
      <linearGradient suppressHydrationWarning id={id} gradientUnits='userSpaceOnUse' x1='0' y1='2' x2='0' y2='97'>
        <stop stopColor='#57ad76' />
        <stop offset='1' stopColor='#36744e' />
      </linearGradient>
      <path
        suppressHydrationWarning
        d={bubblePath}
        fill={green}
        stroke={green}
        strokeWidth='3'
        strokeLinejoin='round'
      />
      {/* The ring, cut where the arrow crosses it */}
      <circle cx='51.5' cy='48.5' r='29.3' stroke='#fff' strokeWidth='7.6' />
      <path suppressHydrationWarning d='M13.5 74.2 42.7 45.2' stroke={green} strokeWidth='14.9' />
      {/* The rising arrow */}
      <path d='M15.3 72.4 42.7 45.2 52.3 53.4 63.7 42.9' stroke='#fff' strokeWidth='7' />
      <path d='M56.1 37.4H69.1V50.5Z' fill='#fff' />
    </svg>
  )
}

export default Logo
