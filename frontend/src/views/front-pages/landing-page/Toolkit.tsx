// Component Imports
import RidgeLines from '@components/layout/shared/RidgeLines'

// Styles Imports
import homeStyles from './home.module.css'
import styles from './product.module.css'

// The same request the API reference in the dashboard documents
const apiSample = `curl -X POST \\
  https://nepalfillings.com/api/v1/sms/send \\
  -H "Authorization: Bearer YOUR_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "to": "9812345678",
    "message": "Your order has shipped."
  }'`

// Made-up numbers, and labelled as an example on the page
const report = [
  { label: 'Sent', value: 480 },
  { label: 'Delivered', value: 468 },
  { label: 'Opened', value: 201 },
  { label: 'Clicked', value: 57 }
]

const automation = [
  { icon: 'tabler-user-plus', title: 'Someone joins your list', text: 'It starts by itself' },
  { icon: 'tabler-mail', title: 'Send “Welcome”', text: 'Straight away' },
  { icon: 'tabler-clock', title: 'Wait 1 day', text: 'Minutes, hours or days' },
  { icon: 'tabler-mail', title: 'Send “10% off your first order”', text: 'Email' }
]

const Toolkit = () => {
  return (
    <section className={homeStyles.section}>
      <p className={homeStyles.eyebrow}>Reports and automations</p>
      <h2 className={homeStyles.heading}>Know what worked, and let the rest run itself</h2>
      <div className={styles.tools}>
        <article id='reports' className={styles.tool}>
          <div className={styles.toolArt} data-look='report'>
            <RidgeLines className={styles.toolLines} />
            <div className={styles.report}>
              <header>
                <i className='tabler-mail' aria-hidden='true' />
                <p>
                  <strong>Winter collection</strong>
                  <small>Example email campaign</small>
                </p>
                <b>Finished</b>
              </header>
              <dl aria-label='Example email report'>
                {report.map(row => (
                  <div key={row.label}>
                    <dt>{row.label}</dt>
                    <dd>
                      {row.value}
                      <small>{Math.round((row.value / report[0].value) * 100)}%</small>
                    </dd>
                    <span aria-hidden='true'>
                      <span style={{ inlineSize: `${(row.value / report[0].value) * 100}%` }} />
                    </span>
                  </div>
                ))}
              </dl>
            </div>
          </div>
          <div className={styles.toolText}>
            <h3>See what reached people</h3>
            <p>Delivery, engagement and campaign performance for every channel, in the same dashboard.</p>
          </div>
        </article>

        <article id='automations' className={styles.tool}>
          <div className={styles.toolArt} data-look='flow'>
            <ol className={styles.flow} aria-label='Example automation'>
              {automation.map(step => (
                <li key={step.title}>
                  <i className={step.icon} aria-hidden='true' />
                  <div>
                    <strong>{step.title}</strong>
                    <small>{step.text}</small>
                  </div>
                </li>
              ))}
            </ol>
          </div>
          <div className={styles.toolText}>
            <h3>Follow up while the shop is closed</h3>
            <p>Build an email series once. Each new subscriber gets it at the right time.</p>
          </div>
        </article>

        <article id='api' className={styles.tool}>
          <div className={styles.toolArt} data-look='code'>
            <pre className={styles.code} tabIndex={0} aria-label='Example API request that sends one SMS'>
              <code>{apiSample}</code>
            </pre>
          </div>
          <div className={styles.toolText}>
            <h3>Send from your own website or app</h3>
            <p>A REST API with a separate key for each channel: SMS, WhatsApp, email and Messenger.</p>
          </div>
        </article>
      </div>
    </section>
  )
}

export default Toolkit
