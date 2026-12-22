// Third-party Imports
import classnames from 'classnames'

// Styles Imports
import styles from './styles.module.css'
import productStyles from './product.module.css'
import frontCommonStyles from '@views/front-pages/styles.module.css'

// The same request the API reference in the dashboard documents
const apiSample = `curl -X POST https://nepalfillings.com/api/v1/sms/send \\
  -H "Authorization: Bearer nf_sms_your_key" \\
  -H "Content-Type: application/json" \\
  -d '{
    "to": "9812345678",
    "message": "Your order #1042 has shipped."
  }'`

// Made-up numbers, and labelled as an example on the page
const report = [
  { label: 'Sent', value: 480 },
  { label: 'Delivered', value: 468 },
  { label: 'Opened', value: 201 },
  { label: 'Clicked', value: 57 }
]

// The report as one falling ridge: a flat top for each step and a slope down to the next
const ridge = (() => {
  const step = 1000 / report.length
  const top = (index: number) => 300 - (report[index].value / report[0].value) * 290
  let path = `M0 300V${top(0)}`

  report.forEach((_, index) => {
    const edge = step * (index + 1)

    path += `H${edge - (index === report.length - 1 ? 0 : 70)}`
    if (index < report.length - 1)
      path += `C${edge} ${top(index)} ${edge} ${top(index + 1)} ${edge + 70} ${top(index + 1)}`
  })

  return `${path}V300Z`
})()

const automation = [
  { icon: 'tabler-user-plus', title: 'Someone joins your list', text: 'The automation starts by itself' },
  { icon: 'tabler-mail', title: 'Send “Welcome”', text: 'Email, straight away' },
  { icon: 'tabler-clock', title: 'Wait 1 day', text: 'Minutes, hours or days' },
  { icon: 'tabler-mail', title: 'Send “10% off your first order”', text: 'Email' }
]

const Toolkit = () => {
  return (
    <section className={styles.section}>
      <div className={frontCommonStyles.layoutSpacing}>
        <div className={styles.heading}>
          <h2 className={styles.title}>Know what worked, and let the rest run itself</h2>
        </div>
        <div className={productStyles.tools}>
          <article className={classnames(productStyles.tool, productStyles.toolReport)}>
            <div>
              <h3 className={styles.subtitle}>See what reached people</h3>
              <p>Delivery, engagement and campaign performance for every channel, in the same dashboard.</p>
            </div>
            <figure className={productStyles.report}>
              <dl>
                {report.map(row => (
                  <div key={row.label}>
                    <dt>{row.label}</dt>
                    <dd>{row.value}</dd>
                  </div>
                ))}
              </dl>
              <svg viewBox='0 0 1000 300' preserveAspectRatio='none' aria-hidden='true'>
                <path d={ridge} />
              </svg>
              <figcaption>Example email report</figcaption>
            </figure>
          </article>

          <article className={classnames(productStyles.tool, productStyles.toolAutomation)}>
            <h3 className={styles.subtitle}>Follow up while the shop is closed</h3>
            <p>Build an email series once. Each new subscriber gets it at the right time.</p>
            <ol className={productStyles.flow} aria-label='Example automation'>
              {automation.map(step => (
                <li key={step.title}>
                  <span className={productStyles.flowIcon} aria-hidden='true'>
                    <i className={step.icon} />
                  </span>
                  <div>
                    <strong>{step.title}</strong>
                    <small>{step.text}</small>
                  </div>
                </li>
              ))}
            </ol>
          </article>

          <article className={classnames(productStyles.tool, productStyles.toolApi)}>
            <h3 className={styles.subtitle}>Send from your own website or app</h3>
            <p>A REST API with a separate key for each channel: SMS, WhatsApp, email and Messenger.</p>
            <pre className={productStyles.code} tabIndex={0} aria-label='Example API request that sends one SMS'>
              <code>{apiSample}</code>
            </pre>
          </article>
        </div>
      </div>
    </section>
  )
}

export default Toolkit
