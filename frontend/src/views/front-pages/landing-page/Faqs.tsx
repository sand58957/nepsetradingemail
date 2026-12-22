// Hook Imports
import { useSectionInView } from '@/hooks/useSectionInView'

// Data Imports
import { landingFaqs } from '@/data/landingFaqs'

// Styles Imports
import styles from './home.module.css'

const half = Math.ceil(landingFaqs.length / 2)

const Faqs = () => {
  // Hooks
  const ref = useSectionInView<HTMLElement>()

  return (
    <section id='faq' ref={ref} className={styles.section}>
      <h2 className={styles.heading}>Frequently asked questions</h2>
      <div className={styles.faqs}>
        {[landingFaqs.slice(0, half), landingFaqs.slice(half)].map((column, index) => (
          <div key={index}>
            {column.map(faq => (
              <details key={faq.id}>
                <summary>
                  {faq.question}
                  <i className='tabler-chevron-down' aria-hidden='true' />
                </summary>
                <p>{faq.answer}</p>
              </details>
            ))}
          </div>
        ))}
      </div>
    </section>
  )
}

export default Faqs
