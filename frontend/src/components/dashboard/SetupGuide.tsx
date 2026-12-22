'use client'

// React Imports
import { useEffect, useState } from 'react'

// Next Imports
import Link from 'next/link'
import { useParams } from 'next/navigation'

// MUI Imports
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'

// Third-party Imports
import { useSession } from 'next-auth/react'

// Style Imports
import styles from './dashboard.module.css'

export type SetupStep = {
  id: string
  title: string
  description: string
  action: string
  href: string

  /** True when the account's own numbers show this is done, so nobody has to tick it off */
  done?: boolean
}

type Props = {
  title: string
  steps: SetupStep[]

  /** Where ticked-off steps are remembered in this browser, per account */
  storagePrefix: string
}

type Saved = { completed: string[]; dismissed: boolean }

const readSaved = (key: string): Saved => {
  try {
    const saved = JSON.parse(localStorage.getItem(key) || '{}')

    return { completed: Array.isArray(saved.completed) ? saved.completed : [], dismissed: Boolean(saved.dismissed) }
  } catch {
    return { completed: [], dismissed: false }
  }
}

const SetupGuide = ({ title, steps, storagePrefix }: Props) => {
  // States
  const [saved, setSaved] = useState<Saved | null>(null)

  // Hooks
  const { lang: locale } = useParams()
  const { data: session, status } = useSession()

  // Vars
  const storageKey = status === 'loading' ? null : `${storagePrefix}_${session?.accountId || 'default'}`

  useEffect(() => {
    if (storageKey) setSaved(readSaved(storageKey))
  }, [storageKey])

  const save = (next: Saved) => {
    setSaved(next)

    try {
      if (storageKey) localStorage.setItem(storageKey, JSON.stringify(next))
    } catch {
      // Private windows can refuse storage. The guide still works until the page is closed.
    }
  }

  if (!saved || saved.dismissed) return null

  const isDone = (step: SetupStep) => step.done || saved.completed.includes(step.id)
  const doneCount = steps.filter(isDone).length
  const nextStep = steps.find(step => !isDone(step))

  if (!nextStep) return null

  return (
    <Card component='section' className={styles.guide} aria-label='Setup'>
      <div className={styles.guideHead}>
        <div>
          <h2>{title}</h2>
          <p>
            {doneCount} of {steps.length} done
          </p>
        </div>
        <Button size='small' color='secondary' onClick={() => save({ ...saved, dismissed: true })}>
          Hide
        </Button>
      </div>
      <ol className={styles.steps}>
        {steps.map(step => {
          const done = isDone(step)
          const isNext = step === nextStep

          return (
            <li key={step.id} className={styles.step} data-state={done ? 'done' : isNext ? 'next' : 'later'}>
              <h3>
                {done && <i className='tabler-circle-check-filled' role='img' aria-label='Done' />}
                {step.title}
              </h3>
              <p>{step.description}</p>
              {!done && (
                <div className={styles.stepActions}>
                  <Button
                    component={Link}
                    href={`/${locale}${step.href}`}
                    size='small'
                    variant={isNext ? 'contained' : 'outlined'}
                    color={isNext ? 'primary' : 'secondary'}
                  >
                    {step.action}
                  </Button>
                  <Button
                    size='small'
                    color='secondary'
                    aria-label={`Mark “${step.title}” as done`}
                    onClick={() => save({ ...saved, completed: [...saved.completed, step.id] })}
                  >
                    Mark as done
                  </Button>
                </div>
              )}
            </li>
          )
        })}
      </ol>
    </Card>
  )
}

export default SetupGuide
