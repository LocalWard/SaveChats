// Generates PNG icons at all required sizes from an inline SVG.
// Icon: download arrow (bold geometric — stem, arrowhead, tray bar) on a violet rounded square.
// Run: npm run gen:icons

import sharp from 'sharp'
import { resolve, dirname } from 'path'
import { mkdirSync } from 'fs'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const SIZES = [16, 32, 48, 128]
const BG_COLOR = '#7C3AED'

const svgTemplate = (size) => {
  const rx = Math.round(size * 0.18)
  const pad = Math.round(size * 0.18)
  const inner = size - 2 * pad
  const cx = size / 2

  // Chevron spans 68% of inner width → ~50° arms, reads clearly as ∨
  const halfW = Math.round(inner * 0.34)
  const leftX = Math.round(cx - halfW)
  const rightX = Math.round(cx + halfW)

  const chevH = Math.round(inner * 0.40)
  const gap = Math.round(inner * 0.14)
  const total = chevH * 2 + gap
  const startY = pad + Math.round((inner - total) / 2)

  // Stroke approach: single stroked path per chevron — much cleaner than polygon offsets
  const sw = Math.max(2, Math.round(inner * 0.13))

  const chevron = (topY) => {
    const botY = topY + chevH
    return `<path d="M ${leftX} ${topY} L ${cx} ${botY} L ${rightX} ${topY}" stroke="white" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <rect width="${size}" height="${size}" rx="${rx}" fill="${BG_COLOR}"/>
  ${chevron(startY)}
  ${chevron(startY + chevH + gap)}
</svg>`
}

const outDir = resolve(__dirname, '..', 'icons')
mkdirSync(outDir, { recursive: true })

await Promise.all(
  SIZES.map(async (size) => {
    const outPath = resolve(outDir, `icon${size}.png`)
    await sharp(Buffer.from(svgTemplate(size)))
      .resize(size, size)
      .png()
      .toFile(outPath)
    console.log(`[SaveChats] Generated ${outPath}`)
  })
)

console.log('[SaveChats] Icon generation complete.')
