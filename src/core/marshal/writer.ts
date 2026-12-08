import { T, FLAG_REF } from './opcodes'
import { PyBytes, PyDict, PyFloat, PySet, PyTuple, canonKey, type PyKey, type PyValue } from './types'

const INT32_MIN = -2147483648
const INT32_MAX = 2147483647

/**
 * Python marshal 序列化，默认按 version 4 写（与游戏一致）。
 *
 * 引用表策略：只对**不可变**的值按值去重（str / bytes / float / 大整数 / 全不可变元组）。
 * 绝不对 dict / list 去重——那会把两个恰好相等但独立的容器别名成同一个对象，
 * 改一个另一个跟着变，语义就错了。引用只是编码期的体积优化，读端无论如何都能还原。
 */
export class MarshalWriter {
  private buf: Uint8Array
  private view: DataView
  private len = 0
  private version: number
  /** canonKey(不可变值) -> 引用表下标 */
  private memo = new Map<string, number>()
  private refCount = 0

  constructor(version = 4, initialCapacity = 1 << 16) {
    this.version = version
    this.buf = new Uint8Array(initialCapacity)
    this.view = new DataView(this.buf.buffer)
  }

  private ensure(n: number) {
    if (this.len + n <= this.buf.length) return
    let cap = this.buf.length
    while (cap < this.len + n) cap *= 2
    const next = new Uint8Array(cap)
    next.set(this.buf.subarray(0, this.len))
    this.buf = next
    this.view = new DataView(this.buf.buffer)
  }

  private u8(v: number) {
    this.ensure(1)
    this.buf[this.len++] = v & 0xff
  }

  private i32(v: number) {
    this.ensure(4)
    this.view.setInt32(this.len, v, true)
    this.len += 4
  }

  private u32(v: number) {
    this.ensure(4)
    this.view.setUint32(this.len, v, true)
    this.len += 4
  }

  private u16(v: number) {
    this.ensure(2)
    this.view.setUint16(this.len, v, true)
    this.len += 2
  }

  private f64(v: number) {
    this.ensure(8)
    this.view.setFloat64(this.len, v, true)
    this.len += 8
  }

  private bytes(b: Uint8Array) {
    this.ensure(b.length)
    this.buf.set(b, this.len)
    this.len += b.length
  }

  result(): Uint8Array {
    return this.buf.slice(0, this.len)
  }

  /** 只有不可变且值语义安全的类型进引用表 */
  private memoizable(v: PyValue): boolean {
    if (typeof v === 'string') return v.length > 0
    if (typeof v === 'bigint') return true
    if (v instanceof PyBytes) return true
    if (v instanceof PyFloat) return true
    if (v instanceof PyTuple) return v.items.every((i) => this.memoizable(i) || isPlainScalar(i))
    return false
  }

  write(v: PyValue) {
    // 单例：与 CPython 一致，不进引用表
    if (v === null) return this.u8(T.NONE)
    if (v === true) return this.u8(T.TRUE)
    if (v === false) return this.u8(T.FALSE)

    if (this.version >= 3 && this.memoizable(v)) {
      const ck = canonKey(v as PyKey) + '|' + tag(v)
      const hit = this.memo.get(ck)
      if (hit !== undefined) {
        this.u8(T.REF)
        this.i32(hit)
        return
      }
      this.memo.set(ck, this.refCount++)
      this.writeComplex(v, true)
      return
    }
    this.writeComplex(v, false)
  }

  private writeComplex(v: PyValue, ref: boolean) {
    const t = (code: number) => this.u8(ref ? code | FLAG_REF : code)

    if (typeof v === 'number') {
      if (!Number.isInteger(v)) {
        // 裸 number 只代表 int；非整数视为 float 兜底（正常路径应包成 PyFloat）
        t(T.BINARY_FLOAT)
        return this.f64(v)
      }
      if (v >= INT32_MIN && v <= INT32_MAX) {
        t(T.INT)
        return this.i32(v)
      }
      return this.writeLong(BigInt(v), t)
    }

    if (typeof v === 'bigint') {
      if (v >= BigInt(INT32_MIN) && v <= BigInt(INT32_MAX)) {
        t(T.INT)
        return this.i32(Number(v))
      }
      return this.writeLong(v, t)
    }

    if (v instanceof PyFloat) {
      t(T.BINARY_FLOAT)
      return this.f64(v.value)
    }

    if (typeof v === 'string') return this.writeStr(v, t)

    if (v instanceof PyBytes) {
      t(T.STRING)
      this.u32(v.bytes.length)
      return this.bytes(v.bytes)
    }

    if (v instanceof PyTuple) {
      const n = v.items.length
      if (this.version >= 4 && n < 256) {
        t(T.SMALL_TUPLE)
        this.u8(n)
      } else {
        t(T.TUPLE)
        this.u32(n)
      }
      for (const it of v.items) this.write(it)
      return
    }

    if (Array.isArray(v)) {
      t(T.LIST)
      this.u32(v.length)
      for (const it of v) this.write(it)
      return
    }

    if (v instanceof PySet) {
      t(v.frozen ? T.FROZENSET : T.SET)
      this.u32(v.items.length)
      for (const it of v.items) this.write(it)
      return
    }

    if (v instanceof PyDict) {
      t(T.DICT)
      for (const [k, val] of v.entries()) {
        this.write(k as PyValue)
        this.write(val)
      }
      this.u8(T.NULL)
      return
    }

    throw new Error(`无法序列化的值: ${Object.prototype.toString.call(v)}`)
  }

  /** CPython w_PyLong：位数带符号，每 digit 15 位，小端 uint16 */
  private writeLong(v: bigint, t: (code: number) => void) {
    t(T.LONG)
    if (v === 0n) return this.i32(0)
    const neg = v < 0n
    let a = neg ? -v : v
    const digits: number[] = []
    while (a > 0n) {
      digits.push(Number(a & 0x7fffn))
      a >>= 15n
    }
    this.i32(neg ? -digits.length : digits.length)
    for (const d of digits) this.u16(d)
  }

  private writeStr(s: string, t: (code: number) => void) {
    let ascii = true
    for (let i = 0; i < s.length; i++) {
      if (s.charCodeAt(i) >= 0x80) {
        ascii = false
        break
      }
    }
    if (this.version >= 4 && ascii) {
      if (s.length < 256) {
        t(T.SHORT_ASCII)
        this.u8(s.length)
      } else {
        t(T.ASCII)
        this.u32(s.length)
      }
      this.ensure(s.length)
      for (let i = 0; i < s.length; i++) this.buf[this.len++] = s.charCodeAt(i)
      return
    }
    const enc = new TextEncoder().encode(s)
    t(T.UNICODE)
    this.u32(enc.length)
    this.bytes(enc)
  }
}

function isPlainScalar(v: PyValue) {
  return v === null || typeof v === 'boolean' || typeof v === 'number'
}

/** 引用表按值去重时，把类型也带进键里，避免 5(int) 和 "5"(str) 撞车 */
function tag(v: PyValue) {
  if (typeof v === 'string') return 'str'
  if (typeof v === 'bigint') return 'int'
  if (v instanceof PyBytes) return 'bytes'
  if (v instanceof PyFloat) return 'float'
  if (v instanceof PyTuple) return 'tuple'
  return 'other'
}

export function marshalDumps(v: PyValue, version = 4): Uint8Array {
  const w = new MarshalWriter(version)
  w.write(v)
  return w.result()
}
