// Third-party Imports
import classnames from 'classnames'

// Component Imports
import ChannelPanels from './ChannelPanels'
import DashboardPreview from './DashboardPreview'

// Hook Imports
import { useSectionInView } from '@/hooks/useSectionInView'

// Styles Imports
import styles from './styles.module.css'
import frontCommonStyles from '@views/front-pages/styles.module.css'

const UsefulFeature = () => {
  // Hooks
  const ref = useSectionInView<HTMLElement>()

  return (
    <section id='features' ref={ref} className={styles.section}>
      <div className={frontCommonStyles.layoutSpacing}>
        <div className={classnames(styles.heading, styles.headingCentre)}>
          <h2 className={styles.title}>Every campaign in one place</h2>
          <p className={styles.lede}>
            Contacts, campaigns and reports for all five channels, behind one login. No more switching between apps to
            see who heard from you.
          </p>
        </div>
        <DashboardPreview />

        <div className={classnames(styles.heading, styles.headingNext)}>
          <h2 className={styles.title}>Use the channels your customers already use</h2>
          <p className={styles.lede}>
            Connect one or all five. Here is what each one sends through, and the plan it starts on.
          </p>
        </div>
        <ChannelPanels />
      </div>
    </section>
  )
}

export default UsefulFeature
