import { PyBytes, PyDict, PyFloat, PySet, PyTuple, canonKey, pyEquals, pyTypeName, type PyKey, type PyValue } from '../marshal/types'

export interface Change {
  path: string
  kind: 'set' | 'add' | 'delete'
  before?: string
  after?: string
}

export function describe(v: PyValue | undefined): string {
  if (v === undefined) return '—'
  if (v === null) return 'None'
  if (typeof v === 'boolean') return v ? 'True' : 'False'
  if (typeof v === 'number' || typeof v === 'bigint') return String(v)
  if (typeof v === 'string') return v.length > 60 ? `'${v.slice(0, 60)}…'` : `'${v}'`
  if (v instanceof PyFloat) return String(v.value)
  if (v instanceof PyBytes) return `bytes(${v.length})`
  if (v instanceof PyTuple) return `(${v.items.map(describe).join(', ')})`
  if (v instanceof PySet) return `${v.frozen ? 'frozenset' : 'set'}(${v.items.length})`
  if (Array.isArray(v)) return `list(${v.length})`
  if (v instanceof PyDict) return `dict(${v.size})`
  return '?'
}

function keyLabel(k: PyKey): string {
  if (k instanceof PyTuple) return `(${k.items.map((x) => describe(x as PyValue)).join(', ')})`
  if (typeof k === 'string') return k
  return String(k)
}

/**
 * 深比较两棵树，产出可读的改动清单。
 * limit 是为了避免用户误删一整个大表时刷屏——超出后只报总数。
 */
export function diffTrees(before: PyValue, after: PyValue, limit = 500): { changes: Change[]; truncated: number } {
  const changes: Change[] = []
  let truncated = 0

  const push = (c: Change) => {
    if (changes.length < limit) changes.push(c)
    else truncated++
  }

  const walk = (a: PyValue | undefined, b: PyValue | undefined, path: string) => {
    if (a === undefined && b === undefined) return
    if (a === undefined) return push({ path, kind: 'add', after: describe(b) })
    if (b === undefined) return push({ path, kind: 'delete', before: describe(a) })

    const ta = pyTypeName(a)
    const tb = pyTypeName(b)
    if (ta !== tb) return push({ path, kind: 'set', before: `${describe(a)} (${ta})`, after: `${describe(b)} (${tb})` })

    if (a instanceof PyDict && b instanceof PyDict) {
      const seen = new Set<string>()
      for (const [k, av] of a.entries()) {
        seen.add(canonKey(k))
        walk(av, b.has(k) ? b.get(k) : undefined, `${path}.${keyLabel(k)}`)
      }
      for (const [k, bv] of b.entries()) {
        if (!seen.has(canonKey(k))) walk(undefined, bv, `${path}.${keyLabel(k)}`)
      }
      return
    }
    if (Array.isArray(a) && Array.isArray(b)) {
      const n = Math.max(a.length, b.length)
      for (let i = 0; i < n; i++) walk(a[i], b[i], `${path}[${i}]`)
      return
    }
    if (a instanceof PyTuple && b instanceof PyTuple) {
      const n = Math.max(a.items.length, b.items.length)
      for (let i = 0; i < n; i++) walk(a.items[i], b.items[i], `${path}[${i}]`)
      return
    }
    if (!pyEquals(a, b)) push({ path, kind: 'set', before: describe(a), after: describe(b) })
  }

  walk(before, after, '')
  return { changes, truncated }
}
