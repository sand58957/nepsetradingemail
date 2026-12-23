'use client'

// React Imports
import { useState } from 'react'
import type { ReactNode } from 'react'

// MUI Imports
import Card from '@mui/material/Card'
import Skeleton from '@mui/material/Skeleton'

// Component Imports
import RidgeLines from '@components/layout/shared/RidgeLines'

// Style Imports
import styles from './Charts.module.css'

export type ChartTable = { head: string[]; rows: (string | number)[][] }

type Props = {
  title: string

  /** What the chart comes down to: a number, or a few words */
  headline: ReactNode
  note?: ReactNode
  control?: ReactNode

  /** The same numbers as text. Left out while there is nothing to list. */
  table?: ChartTable
  busy?: boolean

  /** Part of another card instead of a card of its own */
  plain?: boolean

  /** Blue, for the one that should stand out in its row */
  blue?: boolean
  children: ReactNode
}

/** A small chart with its title, its main number and a switch to the numbers behind it */
const ChartCard = ({ title, headline, note, control, table, busy, plain, blue, children }: Props) => {
  // States
  const [asTable, setAsTable] = useState(false)

  // Vars
  const Box = plain ? 'section' : Card

  return (
    <Box
      {...(!plain && { component: 'section' })}
      className={styles.card}
      data-plain={plain || undefined}
      data-blue={blue || undefined}
      aria-busy={busy}
    >
      {blue && <RidgeLines className={styles.lines} />}
      <header className={styles.top}>
        <h2>{title}</h2>
        {control}
        {table && (
          <button
            type='button'
            className={styles.toggle}
            aria-pressed={asTable}
            aria-label={`${title}: show as a table`}
            title={asTable ? 'Show the chart' : 'Show as a table'}
            onClick={() => setAsTable(!asTable)}
          >
            <i className={asTable ? 'tabler-chart-bar' : 'tabler-table'} aria-hidden='true' />
          </button>
        )}
      </header>
      <div>
        <p className={styles.headline}>{headline}</p>
        {note && <p className={styles.note}>{note}</p>}
      </div>
      {asTable && table ? (
        <div className={styles.table} tabIndex={0} role='region' aria-label={`${title}, as a table`}>
          <table>
            <thead>
              <tr>
                {table.head.map(name => (
                  <th key={name} scope='col'>
                    {name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.map(([name, ...values]) => (
                <tr key={name}>
                  <th scope='row'>{name}</th>
                  {values.map((value, index) => (
                    <td key={index}>{value}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className={styles.body} data-busy={busy || undefined}>
          {children}
        </div>
      )}
    </Box>
  )
}

/** Holds a chart's place while its numbers load */
export const ChartCardSkeleton = ({ title, blue }: { title: string; blue?: boolean }) => (
  <ChartCard blue={blue} title={title} headline={<Skeleton width={112} />} note={<Skeleton width={184} />} busy>
    <Skeleton variant='rounded' height={152} />
  </ChartCard>
)

export default ChartCard
