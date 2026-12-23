// Style Imports
import styles from './Own.module.css'

/** What an email looks like, too small to read. Its name stands beside it. */
const EmailThumb = ({ html }: { html: string }) => (
  <span className={styles.thumb} aria-hidden='true'>
    {html && <iframe srcDoc={html} sandbox='' loading='lazy' tabIndex={-1} title='' />}
  </span>
)

export default EmailThumb
