// Next Imports
import Link from 'next/link'

// Component Imports
import RidgeLines from '@components/layout/shared/RidgeLines'

// Hook Imports
import { useSectionInView } from '@/hooks/useSectionInView'

// Data Imports
import { landingFaqs } from '@/data/landingFaqs'

// Styles Imports
import homeStyles from './home.module.css'
import styles from './help.module.css'

const Faqs = () => {
  // Hooks
  const ref = useSectionInView<HTMLElement>()

  return (
    <section id='faq' ref={ref} className={homeStyles.section}>
      <div className={styles.questions}>
        <div className={styles.aside}>
          <RidgeLines className={styles.asideLines} />
          <h2>Frequently asked questions</h2>
          <Link href='#contact-us'>
            <i className='tabler-phone' aria-hidden='true' />
            Talk to us
          </Link>
        </div>
        <div className={styles.list}>
          {landingFaqs.map(faq => (
            <details key={faq.id}>
              <summary>
                {faq.question}
                <i className='tabler-plus' aria-hidden='true' />
              </summary>
              <p>{faq.answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  )
}

export default Faqs
