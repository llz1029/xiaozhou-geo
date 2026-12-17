import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// 把当次构建的版本号与哈希资源清单写进 dist/sw.js：
// 缓存名随版本轮换，旧外壳缓存和已下线的哈希资源会在新 Service Worker 激活时清掉
function serviceWorkerManifest() {
  return {
    name: 'service-worker-manifest',
    apply: 'build',
    closeBundle() {
      const dist = resolve('dist')
      const assets = readdirSync(resolve(dist, 'assets')).map((name) => `./assets/${name}`)
      const file = resolve(dist, 'sw.js')
      const source = readFileSync(file, 'utf8')
      const output = source
        .replaceAll('__SW_VERSION__', Date.now().toString(36))
        .replaceAll('__SW_ASSETS__', JSON.stringify(assets))
      // 占位符缺失或没替换干净时直接报错，避免带着坏掉的 sw.js 发布
      const sourceHasTokens = source.includes('__SW_VERSION__') && source.includes('__SW_ASSETS__')
      if (!sourceHasTokens || /__SW_(VERSION|ASSETS)__/.test(output)) {
        throw new Error('dist/sw.js 里的占位符没有被替换，请检查 public/sw.js 的模板')
      }
      writeFileSync(file, output)
    },
  }
}

export default defineConfig({
  base: './',
  plugins: [react(), serviceWorkerManifest()],
  build: {
    target: 'es2019',
    assetsInlineLimit: 0,
  },
})
