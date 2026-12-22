import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'

// Source templates refer to the same WebP both by payload and by its
// content-addressed URL. Keep hashing identical to addArtwork() in the server.
export function renderArt(source) {
  const images = new Map()
  const rendered = source.replace(/\{\{art:(url|base64):([a-z0-9-]+)\}\}/g, (_, kind, id) => {
    if (!images.has(id)) {
      const bytes = readFileSync(new URL(`../assets/art/${id}.webp`, import.meta.url))
      if (bytes.toString('ascii', 0, 4) !== 'RIFF' ||
          bytes.toString('ascii', 8, 12) !== 'WEBP' || bytes.readUInt32LE(4) + 8 !== bytes.length) {
        throw Error(`无效的 WebP 素材 ${id}`)
      }
      images.set(id, bytes)
    }
    const bytes = images.get(id)
    if (kind === 'base64') return bytes.toString('base64')
    const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 24)
    return `/art/${hash}.webp`
  })
  if (rendered.includes('{{art:')) throw Error('无法识别的美术素材占位符')
  return rendered
}
