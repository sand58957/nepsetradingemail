// Third-party Imports
import classnames from 'classnames'

// Hook Imports
import { useSectionInView } from '@/hooks/useSectionInView'

// Data Imports
import { landingFaqs } from '@/data/landingFaqs'

// Styles Imports
import styles from './styles.module.css'
import frontCommonStyles from '@views/front-pages/styles.module.css'

const Faqs = () => {
  // Hooks
  const ref = useSectionInView<HTMLElement>()

  return (
    <section id='faq' ref={ref} className={classnames(styles.section, styles.tint)}>
      <div className={classnames(styles.split, frontCommonStyles.layoutSpacing)}>
        <div className={styles.faqIntro}>
          <h2 className={styles.title}>Frequently asked questions</h2>
          <p className={styles.lede}>
            Not answered here? Call us on <a href='tel:+9779802348957'>980-2348957</a>.
          </p>
        </div>
        <div className={styles.faqs}>
          {landingFaqs.map(faq => (
            <details key={faq.id} open={faq.active}>
              <summary>
                {faq.question}
                <i className='tabler-chevron-down' aria-hidden='true' />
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
