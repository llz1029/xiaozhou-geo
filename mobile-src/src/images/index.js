// 原图只作为生成响应式版本的源文件，不参与打包，避免 dist 里同时存在原图与缩小版
const variants = import.meta.glob('./responsive/*.jpg', { eager: true, query: '?url', import: 'default' })

const sets = new Map()
for (const [key, url] of Object.entries(variants)) {
  const match = /^\.\/responsive\/(.+)-(\d+)\.jpg$/.exec(key)
  if (!match) continue
  const [, name, width] = match
  const list = sets.get(name) || []
  list.push({ width: Number(width), url })
  sets.set(name, list)
}

// 按图片名取响应式候选项；src 退回到最大一档，浏览器可以按 srcSet 自行选择
export function imageFor(name) {
  const list = (sets.get(name) || []).sort((a, b) => a.width - b.width)
  if (!list.length) return { src: undefined, srcSet: undefined }
  return {
    src: list[list.length - 1].url,
    srcSet: list.map((item) => `${item.url} ${item.width}w`).join(', '),
  }
}
