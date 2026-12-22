// React Imports
import { Fragment } from 'react'

type Props = {
  author?: string
  publishedAt: string
  readingMinutes?: number
}

// "Name · Sep 16, 2026 · 4 min read". A part that is missing takes its dot with it.
const PostMeta = ({ author, publishedAt, readingMinutes }: Props) => {
  const date = new Date(publishedAt).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })

  const parts = [
    author,
    <time key='date' dateTime={publishedAt}>
      {date}
    </time>,
    !!readingMinutes && `${readingMinutes} min read`
  ].filter(part => !!part)

  // One line of text whose parts stay whole: a long name moves the rest to the next line
  return (
    <span>
      {parts.map((part, index) => (
        <Fragment key={index}>
          <span style={{ whiteSpace: 'nowrap' }}>
            {part}
            {index < parts.length - 1 && <span aria-hidden='true'> &middot;</span>}
          </span>{' '}
        </Fragment>
      ))}
    </span>
  )
}

export default PostMeta
