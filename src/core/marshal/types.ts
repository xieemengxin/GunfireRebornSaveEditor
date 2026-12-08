/**
 * Python 对象模型（前端保真表示）
 *
 * 设计约束来自对真实存档 user_1.dat 的实测：
 *   - dict 键只出现 str / int / (int,int) 三种，但这里按通用规则处理
 *   - 值里出现 int / long / float / bool / str / bytes / list / tuple / dict
 *
 * 映射关系（决定了重新编码时的类型不丢失）：
 *   Python None            <-> null
 *   Python bool            <-> boolean
 *   Python int             <-> number（|v| <= 2^53）或 bigint（更大）
 *   Python float           <-> PyFloat 包装（不能用裸 number，否则 1.0 会被写回成 int）
 *   Python str             <-> string
 *   Python bytes           <-> PyBytes 包装
 *   Python list            <-> Array
 *   Python tuple           <-> PyTuple 包装
 *   Python dict            <-> PyDict（保持插入顺序 + 规范化键索引）
 */

export class PyFloat {
  readonly value: number
  constructor(value: number) {
    this.value = value
  }
  toString() {
    return String(this.value)
  }
}

export class PyBytes {
  readonly bytes: Uint8Array
  constructor(bytes: Uint8Array) {
    this.bytes = bytes
  }
  get length() {
    return this.bytes.length
  }
  toHex() {
    let s = ''
    for (const b of this.bytes) s += b.toString(16).padStart(2, '0')
    return s
  }
  static fromHex(hex: string) {
    const clean = hex.replace(/\s+/g, '')
    const out = new Uint8Array(clean.length >> 1)
    for (let i = 0; i < out.length; i++) out[i] = parseInt(clean.substr(i * 2, 2), 16)
    return new PyBytes(out)
  }
}

export class PyTuple {
  readonly items: PyValue[]
  constructor(items: PyValue[] = []) {
    this.items = items
  }
  get length() {
    return this.items.length
  }
  get(i: number) {
    return this.items[i]
  }
}

export class PySet {
  readonly items: PyValue[]
  readonly frozen: boolean
  constructor(items: PyValue[] = [], frozen = false) {
    this.items = items
    this.frozen = frozen
  }
}

export type PyKey = string | number | bigint | boolean | null | PyBytes | PyTuple | PyFloat
export type PyValue =
  | null
  | boolean
  | number
  | bigint
  | string
  | PyFloat
  | PyBytes
  | PyTuple
  | PySet
  | PyValue[]
  | PyDict

/**
 * 把任意 Python 键规范化成一个字符串。
 *
 * 必须与 Python 的哈希等价规则一致，否则同一个键会在前端裂成两个：
 *   Python 里 True == 1、1.0 == 1，都是同一个 dict 键。
 */
export function canonKey(key: PyKey): string {
  if (key === null) return 'n:'
  if (typeof key === 'boolean') return `i:${key ? 1 : 0}`
  if (typeof key === 'number') return Number.isInteger(key) ? `i:${key}` : `f:${key}`
  if (typeof key === 'bigint') return `i:${key.toString()}`
  if (typeof key === 'string') return `s:${key}`
  if (key instanceof PyFloat) {
    return Number.isInteger(key.value) ? `i:${key.value}` : `f:${key.value}`
  }
  if (key instanceof PyBytes) return `b:${key.toHex()}`
  if (key instanceof PyTuple) return `t:(${key.items.map((k) => canonKey(k as PyKey)).join(',')})`
  throw new Error(`不支持作为 dict 键的类型: ${Object.prototype.toString.call(key)}`)
}

/** 保持插入顺序的 Python dict。键保留原始对象，索引用 canonKey。 */
export class PyDict {
  /** canonKey -> [原始键, 值] */
  private map: Map<string, [PyKey, PyValue]>

  constructor(entries: Array<[PyKey, PyValue]> = []) {
    this.map = new Map()
    for (const [k, v] of entries) this.set(k, v)
  }

  get size() {
    return this.map.size
  }

  has(key: PyKey) {
    return this.map.has(canonKey(key))
  }

  get(key: PyKey): PyValue | undefined {
    const e = this.map.get(canonKey(key))
    return e ? e[1] : undefined
  }

  set(key: PyKey, value: PyValue) {
    const ck = canonKey(key)
    const prev = this.map.get(ck)
    // 命中已有键时保留最初的键对象（与 Python dict 行为一致）
    this.map.set(ck, [prev ? prev[0] : key, value])
    return this
  }

  delete(key: PyKey) {
    return this.map.delete(canonKey(key))
  }

  clear() {
    this.map.clear()
  }

  keys(): PyKey[] {
    return [...this.map.values()].map((e) => e[0])
  }

  values(): PyValue[] {
    return [...this.map.values()].map((e) => e[1])
  }

  entries(): Array<[PyKey, PyValue]> {
    return [...this.map.values()].map((e) => [e[0], e[1]] as [PyKey, PyValue])
  }

  [Symbol.iterator]() {
    return this.entries()[Symbol.iterator]()
  }

  /** 按路径取值：['基础', 'WeaponStore', 5] */
  getPath(path: PyKey[]): PyValue | undefined {
    let cur: PyValue | undefined = this
    for (const seg of path) {
      if (cur instanceof PyDict) cur = cur.get(seg)
      else if (Array.isArray(cur) && typeof seg === 'number') cur = cur[seg]
      else if (cur instanceof PyTuple && typeof seg === 'number') cur = cur.items[seg]
      else return undefined
      if (cur === undefined) return undefined
    }
    return cur
  }
}

/** 值的 Python 类型名，用于 UI 展示和原始树编辑器。 */
export function pyTypeName(v: PyValue): string {
  if (v === null) return 'None'
  if (typeof v === 'boolean') return 'bool'
  if (typeof v === 'number') return Number.isInteger(v) ? 'int' : 'float'
  if (typeof v === 'bigint') return 'int'
  if (typeof v === 'string') return 'str'
  if (v instanceof PyFloat) return 'float'
  if (v instanceof PyBytes) return 'bytes'
  if (v instanceof PyTuple) return 'tuple'
  if (v instanceof PySet) return v.frozen ? 'frozenset' : 'set'
  if (Array.isArray(v)) return 'list'
  if (v instanceof PyDict) return 'dict'
  return 'unknown'
}

/** 深比较，用于往返一致性测试。 */
export function pyEquals(a: PyValue, b: PyValue): boolean {
  if (a === b) return true
  const ta = pyTypeName(a)
  const tb = pyTypeName(b)
  if (ta !== tb) return false
  switch (ta) {
    case 'None':
      return true
    case 'bool':
      return a === b
    case 'int': {
      const na = typeof a === 'bigint' ? a : BigInt(a as number)
      const nb = typeof b === 'bigint' ? b : BigInt(b as number)
      return na === nb
    }
    case 'float': {
      const fa = a instanceof PyFloat ? a.value : (a as number)
      const fb = b instanceof PyFloat ? b.value : (b as number)
      return fa === fb || (Number.isNaN(fa) && Number.isNaN(fb))
    }
    case 'str':
      return a === b
    case 'bytes': {
      const x = (a as PyBytes).bytes
      const y = (b as PyBytes).bytes
      if (x.length !== y.length) return false
      for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return false
      return true
    }
    case 'tuple': {
      const x = (a as PyTuple).items
      const y = (b as PyTuple).items
      return x.length === y.length && x.every((v, i) => pyEquals(v, y[i]))
    }
    case 'list': {
      const x = a as PyValue[]
      const y = b as PyValue[]
      return x.length === y.length && x.every((v, i) => pyEquals(v, y[i]))
    }
    case 'set':
    case 'frozenset': {
      const x = (a as PySet).items
      const y = (b as PySet).items
      if (x.length !== y.length) return false
      const ys = new Set(y.map((v) => canonKey(v as PyKey)))
      return x.every((v) => ys.has(canonKey(v as PyKey)))
    }
    case 'dict': {
      const x = a as PyDict
      const y = b as PyDict
      if (x.size !== y.size) return false
      for (const [k, v] of x.entries()) {
        if (!y.has(k)) return false
        if (!pyEquals(v, y.get(k) as PyValue)) return false
      }
      return true
    }
    default:
      return false
  }
}
