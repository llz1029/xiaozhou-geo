import { cp, rename, rm } from 'node:fs/promises'
import path from 'node:path'

// 把构建产物同步到主站的 mobile/ 目录（即 ../mobile，可用 DEPLOY_OUT 覆盖目标路径）
const SRC = path.resolve('dist')
const OUT = path.resolve(process.env.DEPLOY_OUT || '../mobile')
const STAGING = `${OUT}.staging`
const BACKUP = `${OUT}.previous`

if (OUT === path.resolve('.') || OUT === path.resolve('..') || OUT === path.parse(OUT).root) {
  throw new Error(`拒绝同步到不安全的目录：${OUT}`)
}

// 先把新产物完整拷到同盘的临时目录，再换上去；中途失败时旧目录原样保留
await rm(STAGING, { recursive: true, force: true })
await cp(SRC, STAGING, { recursive: true })

let backedUp = false
try {
  await rm(BACKUP, { recursive: true, force: true })
  await rename(OUT, BACKUP)
  backedUp = true
} catch (error) {
  if (error.code !== 'ENOENT') throw error
}

try {
  await rename(STAGING, OUT)
} catch (error) {
  if (backedUp) await rename(BACKUP, OUT)
  throw error
}
await rm(BACKUP, { recursive: true, force: true })

console.log(`已同步 ${path.relative(process.cwd(), SRC)} → ${path.relative(process.cwd(), OUT)}`)
