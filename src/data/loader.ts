/** db/*.json 加载器。所有文件都带 UTF-8 BOM，这里统一剥掉。 */

const cache = new Map<string, Promise<any>>()

/** 加载进度，给启动画面用。db 总量 2MB 出头，别让用户对着空屏猜。 */
export const progress = { done: 0, total: 0, onChange: null as null | (() => void) }

function bump(field: 'done' | 'total') {
  progress[field]++
  progress.onChange?.()
}

export function dbUrl(name: string) {
  const base = (import.meta as any).env?.BASE_URL ?? '/'
  return `${base.endsWith('/') ? base : base + '/'}db/${name}`
}

export async function loadJson<T = any>(name: string): Promise<T> {
  if (!cache.has(name)) {
    cache.set(
      name,
      (async () => {
        bump('total')
        try {
          const res = await fetch(dbUrl(name))
          if (!res.ok) throw new Error(`加载 db/${name} 失败：HTTP ${res.status}`)
          let text = await res.text()
          // 所有 db 文件都带 UTF-8 BOM，JSON.parse 直接吃会报错
          if (text.charCodeAt(0) === 0xfeff) text = text.slice(1)
          return JSON.parse(text)
        } finally {
          bump('done')
        }
      })(),
    )
  }
  return cache.get(name)!
}

/** 允许缺失的加载（新版本 db 可能没有某些文件） */
export async function loadJsonOptional<T = any>(name: string, fallback: T): Promise<T> {
  try {
    return await loadJson<T>(name)
  } catch (e) {
    console.warn(`[db] ${name} 不可用，使用空数据：${(e as Error).message}`)
    return fallback
  }
}

export function clearDbCache() {
  cache.clear()
}
