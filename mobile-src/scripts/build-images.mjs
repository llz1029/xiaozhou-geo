import { mkdir, readdir } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'

const SRC_DIR = path.resolve('src/images')
const OUT_DIR = path.join(SRC_DIR, 'responsive')
const WIDTHS = [160, 480, 960, 1200, 1600]
const QUALITY = 72

const files = (await readdir(SRC_DIR)).filter((name) => /\.jpe?g$/i.test(name))
await mkdir(OUT_DIR, { recursive: true })

let written = 0
let skipped = 0

for (const file of files) {
  const input = path.join(SRC_DIR, file)
  const { width } = await sharp(input).metadata()
  const stem = path.parse(file).name
  for (const target of WIDTHS) {
    if (!width || target >= width) {
      skipped += 1
      continue
    }
    await sharp(input)
      .resize({ width: target, withoutEnlargement: true })
      .jpeg({ quality: QUALITY, mozjpeg: true, progressive: true })
      .toFile(path.join(OUT_DIR, `${stem}-${target}.jpg`))
    written += 1
  }
}

console.log(
  `生成 ${written} 张响应式图片，跳过 ${skipped} 张（原图宽度不足），输出目录：${path.relative(process.cwd(), OUT_DIR)}`,
)
