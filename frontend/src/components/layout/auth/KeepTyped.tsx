'use client'

// React Imports
import { useEffect } from 'react'

type EarlyInput = {
  fields: Map<HTMLInputElement, string | boolean>
  form?: HTMLFormElement
  stop: () => void
}

declare global {
  interface Window {
    earlyInput?: EarlyInput
  }
}

// Runs while the page is still loading, so it has to be plain script
const listen = `(function () {
  var early = { fields: new Map() }
  var typed = function (e) {
    var el = e.target
    if (el instanceof HTMLInputElement) early.fields.set(el, el.type === 'checkbox' ? el.checked : el.value)
  }
  var sent = function (e) {
    e.preventDefault()
    early.form = e.target
  }
  document.addEventListener('input', typed, true)
  document.addEventListener('submit', sent, true)
  early.stop = function () {
    document.removeEventListener('input', typed, true)
    document.removeEventListener('submit', sent, true)
    delete window.earlyInput
  }
  window.earlyInput = early
})()`

const setText = (field: HTMLInputElement, text: string) => {
  // React ignores a plain assignment, so go through the browser's own setter
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(field, text)
  field.dispatchEvent(new Event('input', { bubbles: true }))
}

// React starts out believing it already knows what is in the field, and ignores an event
// that changes nothing. Moving away from the value and back makes it take notice.
const restore = (field: HTMLInputElement, value: string | boolean) => {
  if (typeof value === 'string') {
    setText(field, '')
    setText(field, value)

    return
  }

  if (field.checked === value) field.click()
  field.click()
}

/**
 * On a slow connection people fill in the form before React has started, and React then
 * empties the fields. This remembers what they typed, and whether they pressed the
 * button, and hands both over once the page is ready.
 */
const KeepTyped = () => {
  useEffect(() => {
    const early = window.earlyInput

    if (!early) return

    early.stop()

    // Once the form's own effects have run
    setTimeout(() => {
      early.fields.forEach((value, field) => {
        if (field.isConnected) restore(field, value)
      })

      // Once React has taken in the values
      setTimeout(() => {
        if (early.form?.isConnected) early.form.requestSubmit()
      })
    })
  }, [])

  return (
    <script
      // Only the copy in the server's HTML may run. React warns about scripts it adds itself.
      type={typeof window === 'undefined' ? 'text/javascript' : 'text/plain'}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: listen }}
    />
  )
}

export default KeepTyped
