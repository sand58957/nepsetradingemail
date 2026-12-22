const VOID_TAGS = new Set('area base br col embed hr img input link meta param source track wbr'.split(' '))

// The browser ends these by itself. Writing the end tag again would leave an empty paragraph.
const SELF_ENDING_TAGS = new Set('p li dt dd tr td th thead tbody tfoot option'.split(' '))

const TAG = /<!--[\s\S]*?-->|<(\/?)([a-z][a-z0-9]*)\b((?:"[^"]*"|'[^']*'|[^'">])*)>/gi

const endTags = (names: string[]) =>
  names
    .filter(name => !SELF_ENDING_TAGS.has(name))
    .reverse()
    .map(name => `</${name}>`)
    .join('')

/**
 * Ends every tag an article leaves open and drops end tags that match nothing.
 *
 * Some stored articles have `<a href="/">text</p>`. The browser carries such a link on
 * past the end of the article, so the tags and author box below it became part of the
 * link, and React threw the page away and rendered it again (error 418).
 */
export const balanceHtml = (html: string): string => {
  const open: string[] = []

  const balanced = html.replace(TAG, (tag: string, slash?: string, rawName?: string, attributes?: string) => {
    const name = rawName?.toLowerCase()

    if (!name || VOID_TAGS.has(name)) return tag

    if (slash) {
      const start = open.lastIndexOf(name)

      return start < 0 ? '' : endTags(open.splice(start).slice(1)) + tag
    }

    // Shapes inside an <svg> may end themselves: <path d='…' />
    if (attributes?.endsWith('/') && open.includes('svg')) return tag

    // A link can't hold another link, so the earlier one was never ended.
    const openLink = name === 'a' ? open.lastIndexOf('a') : -1
    const ended = openLink < 0 ? '' : endTags(open.splice(openLink))

    open.push(name)

    return ended + tag
  })

  return balanced + endTags(open)
}
