const UPLOAD_CONCURRENCY = 3

const EXT_TO_MIME: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  svg: 'image/svg+xml',
  webp: 'image/webp',
  ico: 'image/x-icon'
}

const MIME_TO_EXT: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/gif': 'gif',
  'image/webp': 'webp',
  'image/svg+xml': 'svg'
}

const base64ToFile = (base64: string, mime: string, name: string): File => {
  const bytes = atob(base64)
  const buffer = new ArrayBuffer(bytes.length)
  const view = new Uint8Array(buffer)

  for (let i = 0; i < bytes.length; i++) {
    view[i] = bytes.charCodeAt(i)
  }

  return new File([new Blob([buffer], { type: mime })], name, { type: mime })
}

type Upload = (file: File) => Promise<{ data: { url: string } }>

export class NoEmailInZip extends Error {}

const quoted = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Uploads a few pictures at a time. One that fails is left as it was. */
const uploadAll = async <T>(
  items: T[],
  toFile: (item: T, index: number) => Promise<File> | File,
  upload: Upload,
  say: (text: string) => void
) => {
  const done: { item: T; url: string }[] = []

  for (let i = 0; i < items.length; i += UPLOAD_CONCURRENCY) {
    const chunk = items.slice(i, i + UPLOAD_CONCURRENCY)

    say(`Uploading images ${i + 1}-${i + chunk.length} of ${items.length}...`)

    const results = await Promise.allSettled(
      chunk.map(async (item, index) => ({ item, url: (await upload(await toFile(item, i + index))).data.url }))
    )

    for (const result of results) {
      if (result.status === 'fulfilled') done.push(result.value)
      else console.error('Failed to upload image:', result.reason)
    }
  }

  return done
}

/** The page inside an .html or .zip file, with its pictures uploaded so that mail programs can show them */
const readEmailFile = async (file: File, upload: Upload, say: (text: string) => void): Promise<string> => {
  if (!file.name.toLowerCase().endsWith('.zip')) {
    let html = await file.text()

    if (!html) throw new Error('Empty file')

    const pictures = [...html.matchAll(/data:(image\/[a-z+]+);base64,([A-Za-z0-9+/=]+)/g)]

    const uploaded = await uploadAll(
      pictures,
      ([, mime, data], index) => base64ToFile(data, mime, `image-${index}.${MIME_TO_EXT[mime] || 'png'}`),
      upload,
      say
    )

    for (const { item, url } of uploaded) html = html.replace(item[0], () => url)

    return html
  }

  const JSZip = (await import('jszip')).default
  const zip = await JSZip.loadAsync(file)
  const paths = Object.keys(zip.files)
  const page = paths.find(path => /\.html?$/i.test(path))

  if (!page) throw new NoEmailInZip()

  let html = await zip.files[page].async('string')

  const uploaded = await uploadAll(
    paths.filter(path => EXT_TO_MIME[path.split('.').pop()?.toLowerCase() ?? '']),
    async path => {
      const type = EXT_TO_MIME[path.split('.').pop()?.toLowerCase() ?? '']

      return new File([await zip.files[path].async('blob')], path.split('/').pop() || path, { type })
    },
    upload,
    say
  )

  for (const { item: path, url } of uploaded) {
    html = html.replace(new RegExp(quoted(path), 'g'), () => url)

    // Capture the surrounding quotes in groups instead of a lookbehind/lookahead —
    // lookbehind throws a SyntaxError on Safari/iOS < 16.4, failing the whole upload.
    html = html.replace(
      new RegExp(`(["'])([^"']*/)?${quoted(path.split('/').pop() || path)}(["'])`, 'g'),
      (_, before, __, after) => `${before}${url}${after}`
    )
  }

  return html
}

export default readEmailFile
