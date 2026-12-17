// 地址栏 hash 约定集中在这里：搜索页与分享的行迹链接都靠它还原
export const SEARCH_HASH = '#/search'
const SPOT_HASH = /^#\/spot\/([^/?#]+)$/

export const isSearchRoute = () => window.location.hash === SEARCH_HASH

export const spotHash = (id) => `#/spot/${encodeURIComponent(id)}`

export const spotIdFromHash = () => {
  const match = SPOT_HASH.exec(window.location.hash)
  if (!match) return null
  try {
    return decodeURIComponent(match[1])
  } catch {
    return null
  }
}

export const baseUrl = () => `${window.location.pathname}${window.location.search}`
