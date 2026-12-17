import { useEffect, useRef, useState } from 'react'
import { spots } from '../data/spots'
import { SpotRow } from './SpotViews.jsx'
import { IconChevronLeft, IconClose, IconSearch } from './Icons.jsx'
import { STORAGE_KEYS, readList, writeJson, removeKey } from '../lib/storage.js'

const hotWords = ['丹霞', '雪山', '黄河', '沙漠', '江南', '青海']
const HISTORY_LIMIT = 5

function ResultList({ results, visitedIds, keyword, onOpenSpot, onOpenImage }) {
  return (
    <div className="rows">
      {results.map((spot, i) => (
        <SpotRow
          key={spot.id}
          spot={spot}
          index={i}
          visited={visitedIds.has(spot.id)}
          keyword={keyword}
          onOpen={onOpenSpot}
          onOpenImage={() => onOpenImage(i)}
        />
      ))}
    </div>
  )
}

export default function SearchSheet({
  onClose,
  query,
  onQueryChange,
  results,
  categories,
  visitedIds,
  onPickCategory,
  onOpenSpot,
  onOpenImage,
  onOpenAllImage,
}) {
  const inputRef = useRef(null)
  const [history, setHistory] = useState(() => readList(STORAGE_KEYS.searchHistory))

  useEffect(() => {
    const timer = window.setTimeout(() => inputRef.current?.focus(), 180)
    return () => window.clearTimeout(timer)
  }, [])

  const keyword = query.trim()

  const remember = (word) => {
    const value = word.trim()
    if (!value) return
    setHistory((list) => {
      const next = [value, ...list.filter((item) => item !== value)].slice(0, HISTORY_LIMIT)
      writeJson(STORAGE_KEYS.searchHistory, next)
      return next
    })
  }

  const clearHistory = () => {
    setHistory([])
    removeKey(STORAGE_KEYS.searchHistory)
  }

  // 打开一条结果时把当前关键词记入历史
  const openResult = (id) => {
    remember(keyword)
    onOpenSpot(id)
  }

  let body
  if (!keyword) {
    body = (
      <>
        {history.length > 0 && (
          <>
            <div className="search-label-row">
              <p className="search-label">最近搜索</p>
              <button className="search-history-clear" type="button" onClick={clearHistory}>
                清除
              </button>
            </div>
            <div className="hotwords">
              {history.map((word) => (
                <button
                  className="chip"
                  type="button"
                  key={word}
                  onClick={() => onQueryChange(word)}
                >
                  {word}
                </button>
              ))}
            </div>
          </>
        )}

        <p className="search-label">按地貌</p>
        <div className="hotwords">
          {hotWords.map((word) => (
            <button className="chip" type="button" key={word} onClick={() => onQueryChange(word)}>
              {word}
            </button>
          ))}
        </div>

        <p className="search-label">地貌分类</p>
        <div className="hotwords">
          {categories.map((item) => (
            <button
              className="chip"
              type="button"
              key={item.name}
              onClick={() => onPickCategory(item.name)}
            >
              {item.name} · {item.count}
            </button>
          ))}
        </div>

        <p className="search-label">全部行迹 · {spots.length}</p>
        <ResultList
          results={spots}
          visitedIds={visitedIds}
          onOpenSpot={openResult}
          onOpenImage={onOpenAllImage}
        />
      </>
    )
  } else if (results.length > 0) {
    body = (
      <>
        <p className="search-meta">{results.length} 条相关行迹</p>
        <ResultList
          results={results}
          visitedIds={visitedIds}
          keyword={keyword}
          onOpenSpot={openResult}
          onOpenImage={onOpenImage}
        />
      </>
    )
  } else {
    body = (
      <div className="empty-block">
        <p className="empty-title">没有找到「{keyword}」</p>
        <p className="empty-copy">可以试试更短的关键词，或直接从地貌进入。</p>
        <div className="hotwords hotwords--center">
          {categories.map((item) => (
            <button
              className="chip"
              type="button"
              key={item.name}
              onClick={() => onPickCategory(item.name)}
            >
              {item.name} · {item.count}
            </button>
          ))}
        </div>
        <button
          className="btn btn-outline empty-action"
          type="button"
          onClick={() => onQueryChange('')}
        >
          清除关键词
        </button>
      </div>
    )
  }

  return (
    <section className="search" aria-label="搜索行迹">
      <header className="search-top">
        <button className="icon-btn" type="button" onClick={onClose} aria-label="返回上一页">
          <IconChevronLeft />
        </button>
        <div className="search-box">
          <IconSearch />
          <input
            ref={inputRef}
            type="search"
            value={query}
            enterKeyHint="search"
            placeholder="搜索地点、地貌或省份"
            aria-label="搜索地点、地貌或省份"
            onChange={(event) => onQueryChange(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') remember(keyword)
            }}
          />
          {query && (
            <button
              className="search-clear"
              type="button"
              onClick={() => onQueryChange('')}
              aria-label="清除输入"
            >
              <IconClose />
            </button>
          )}
        </div>
      </header>

      <p className="sr-only" role="status" aria-live="polite">
        {keyword ? `找到 ${results.length} 条相关行迹` : ''}
      </p>

      <div className="search-body">{body}</div>
    </section>
  )
}
