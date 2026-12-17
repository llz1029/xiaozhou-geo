// 本地存储的键与读写集中在这里；读取失败或数据格式不对时退回空值
const PREFIX = 'shanshui-journey:'

export const STORAGE_KEYS = {
  saved: `${PREFIX}saved`,
  recent: `${PREFIX}recent`,
  visited: `${PREFIX}visited`,
  progress: `${PREFIX}progress`,
  ticker: `${PREFIX}ticker-hidden`,
  boot: `${PREFIX}booted`,
  searchHistory: `${PREFIX}search-history`,
}

function readJson(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

export function readList(key) {
  const value = readJson(key, [])
  return Array.isArray(value) ? value.filter((item) => typeof item === 'string') : []
}

export function readMap(key) {
  const value = readJson(key, {})
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

export function writeJson(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

export function removeKey(key) {
  try {
    window.localStorage.removeItem(key)
  } catch {
    /* 本地存储不可用时忽略 */
  }
}
