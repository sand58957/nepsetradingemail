// Component Imports
import RidgeLines from '@components/layout/shared/RidgeLines'
import DashboardPreview from './DashboardPreview'

// Hook Imports
import { useSectionInView } from '@/hooks/useSectionInView'

// Styles Imports
import styles from './home.module.css'

const UsefulFeature = () => {
  // Hooks
  const ref = useSectionInView<HTMLElement>()

  return (
    <section id='features' ref={ref} className={styles.band}>
      <RidgeLines className={styles.bandLines} />
      <div className={styles.bandInner}>
        <div className={styles.bandText}>
          <h2>Your all-in-one marketing dashboard</h2>
          <ul className={styles.ticks}>
            {['Contacts', 'Campaigns', 'Reports'].map(item => (
              <li key={item}>
                <i className='tabler-check' aria-hidden='true' />
                {item}
              </li>
            ))}
          </ul>
          <dl className={styles.facts}>
            <div>
              <dt>channels</dt>
              <dd>5</dd>
            </div>
            <div>
              <dt>login</dt>
              <dd>1</dd>
            </div>
            <div>
              <dt>to start</dt>
              <dd>NPR 0</dd>
            </div>
          </dl>
        </div>
        <DashboardPreview />
      </div>
    </section>
  )
}

export default UsefulFeature
