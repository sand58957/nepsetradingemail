// Image Imports
import lines from '@assets/images/ridge-lines.svg'

/** The Himalaya drawn in fine white lines, for the site's blue panels. Place and fade it with the class. */
const RidgeLines = ({ className }: { className?: string }) => (
  // The size comes from the panel, and an SVG gains nothing from being resized on the server
  // eslint-disable-next-line @next/next/no-img-element
  <img src={lines.src} alt='' aria-hidden='true' decoding='async' className={className} />
)

export default RidgeLines
