/** Wider than any email shows, also on sharp screens */
const widest = 1600

/** Small enough to send as it is */
const smallFile = 400 * 1024

/**
 * Makes a photo as large as an email needs it. Photos from a phone are ten times that, and people
 * with a slow connection wait for every one of them.
 */
const shrinkPicture = async (file: File): Promise<File> => {
  // Moving pictures would stop, and what isn't a picture the server says better
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return file

  try {
    const picture = await createImageBitmap(file)

    if (picture.width <= widest && file.size <= smallFile) return file

    const scale = Math.min(1, widest / picture.width)
    const canvas = document.createElement('canvas')

    canvas.width = Math.round(picture.width * scale)
    canvas.height = Math.round(picture.height * scale)
    canvas.getContext('2d')?.drawImage(picture, 0, 0, canvas.width, canvas.height)
    picture.close()

    // A PNG may be see-through, so it stays one
    const type = file.type === 'image/png' ? 'image/png' : 'image/jpeg'
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, type, 0.85))

    if (!blob || blob.size >= file.size) return file

    const name = type === 'image/jpeg' ? file.name.replace(/\.[^.]+$/, '') + '.jpg' : file.name

    return new File([blob], name, { type })
  } catch {
    return file
  }
}

export default shrinkPicture
