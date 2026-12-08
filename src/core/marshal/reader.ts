import { T, FLAG_REF, TYPE_NAMES } from './opcodes'
import { PyBytes, PyDict, PyFloat, PySet, PyTuple, type PyKey, type PyValue } from './types'

const MAX_SAFE = BigInt(Number.MAX_SAFE_INTEGER)
const MIN_SAFE = -MAX_SAFE

/**
 * Python marshal 反序列化。
 *
 * 引用表（FLAG_REF / TYPE_REF）语义照抄 CPython r_object：
 * 容器在**读子元素之前**就要占好引用位，否则自引用结构会读错位。
 */
export class MarshalReader {
  private buf: Uint8Array
  private view: DataView
  private pos = 0
  private refs: PyValue[] = []

  constructor(buf: Uint8Array) {
    this.buf = buf
    this.view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength)
  }

  get offset() {
    return this.pos
  }

  get remaining() {
    return this.buf.length - this.pos
  }

  private need(n: number) {
    if (this.pos + n > this.buf.length) {
      throw new Error(`marshal 数据在偏移 ${this.pos} 处提前结束（还需 ${n} 字节）`)
    }
  }

  private u8() {
    this.need(1)
    return this.buf[this.pos++]
  }

  private i32() {
    this.need(4)
    const v = this.view.getInt32(this.pos, true)
    this.pos += 4
    return v
  }

  private u32() {
    this.need(4)
    const v = this.view.getUint32(this.pos, true)
    this.pos += 4
    return v
  }

  private i64() {
    this.need(8)
    const v = this.view.getBigInt64(this.pos, true)
    this.pos += 8
    return v
  }

  private f64() {
    this.need(8)
    const v = this.view.getFloat64(this.pos, true)
    this.pos += 8
    return v
  }

  private raw(n: number) {
    this.need(n)
    const v = this.buf.subarray(this.pos, this.pos + n)
    this.pos += n
    return v
  }

  private utf8(n: number) {
    return new TextDecoder('utf-8').decode(this.raw(n))
  }

  private latin1(n: number) {
    // ASCII 变体保证全部 < 0x80，用 latin1 解码等价于 ASCII 且更快
    let s = ''
    const b = this.raw(n)
    for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i])
    return s
  }

  /** CPython r_PyLong：符号带在位数上，每个 digit 15 位。 */
  private long(): number | bigint {
    const n = this.i32()
    const ndigits = Math.abs(n)
    let v = 0n
    for (let i = 0; i < ndigits; i++) {
      this.need(2)
      const d = this.view.getUint16(this.pos, true)
      this.pos += 2
      if (d > 0x7fff) throw new Error(`marshal LONG digit 越界: ${d}`)
      v |= BigInt(d) << BigInt(15 * i)
    }
    if (n < 0) v = -v
    return v <= MAX_SAFE && v >= MIN_SAFE ? Number(v) : v
  }

  read(): PyValue {
    const v = this.readObject()
    if (v === UNSET) throw new Error('marshal 顶层读到 NULL')
    return v
  }

  private readObject(): PyValue | typeof UNSET {
    const code = this.u8()
    const flag = (code & FLAG_REF) !== 0
    const type = code & ~FLAG_REF

    // 先占位，容器要在读子元素前把自己放进引用表
    let slot = -1
    if (flag) {
      slot = this.refs.length
      this.refs.push(null)
    }
    const keep = (v: PyValue): PyValue => {
      if (slot >= 0) this.refs[slot] = v
      return v
    }

    switch (type) {
      case T.NULL:
        return UNSET
      case T.NONE:
        return null
      case T.STOPITER:
      case T.ELLIPSIS:
      case T.UNKNOWN:
        return keep(null)
      case T.FALSE:
        return false
      case T.TRUE:
        return true

      case T.INT:
        return keep(this.i32())
      case T.INT64: {
        const v = this.i64()
        return keep(v <= MAX_SAFE && v >= MIN_SAFE ? Number(v) : v)
      }
      case T.LONG:
        return keep(this.long())
      case T.BINARY_FLOAT:
        return keep(new PyFloat(this.f64()))
      case T.FLOAT: {
        const n = this.u8()
        return keep(new PyFloat(parseFloat(this.latin1(n))))
      }
      case T.BINARY_COMPLEX:
        this.f64()
        this.f64()
        throw new Error('存档里不应出现 complex')
      case T.COMPLEX: {
        this.raw(this.u8())
        this.raw(this.u8())
        throw new Error('存档里不应出现 complex')
      }

      case T.STRING: {
        const n = this.u32()
        return keep(new PyBytes(this.raw(n).slice()))
      }
      case T.INTERNED:
      case T.UNICODE: {
        const n = this.u32()
        return keep(this.utf8(n))
      }
      case T.ASCII:
      case T.ASCII_INTERNED: {
        const n = this.u32()
        return keep(this.latin1(n))
      }
      case T.SHORT_ASCII:
      case T.SHORT_ASCII_INTERNED: {
        const n = this.u8()
        return keep(this.latin1(n))
      }

      case T.TUPLE:
      case T.SMALL_TUPLE: {
        const n = type === T.SMALL_TUPLE ? this.u8() : this.u32()
        const items: PyValue[] = new Array(n)
        const tup = new PyTuple(items)
        keep(tup)
        for (let i = 0; i < n; i++) items[i] = this.expect()
        return tup
      }
      case T.LIST: {
        const n = this.u32()
        const arr: PyValue[] = new Array(n)
        keep(arr)
        for (let i = 0; i < n; i++) arr[i] = this.expect()
        return arr
      }
      case T.SET:
      case T.FROZENSET: {
        const n = this.u32()
        const items: PyValue[] = new Array(n)
        const s = new PySet(items, type === T.FROZENSET)
        keep(s)
        for (let i = 0; i < n; i++) items[i] = this.expect()
        return s
      }
      case T.DICT: {
        const d = new PyDict()
        keep(d)
        for (;;) {
          const k = this.readObject()
          if (k === UNSET) break
          const v = this.readObject()
          if (v === UNSET) break
          d.set(k as PyKey, v)
        }
        return d
      }

      case T.REF: {
        const idx = this.i32()
        if (idx < 0 || idx >= this.refs.length) {
          throw new Error(`marshal 引用越界: ${idx} / ${this.refs.length}`)
        }
        return this.refs[idx]
      }

      case T.CODE:
        throw new Error('存档里不应出现 code object')

      default:
        throw new Error(
          `未知 marshal type code 0x${type.toString(16)} (${TYPE_NAMES[type] ?? '?'}) @ ${this.pos - 1}`,
        )
    }
  }

  private expect(): PyValue {
    const v = this.readObject()
    if (v === UNSET) throw new Error(`marshal 在偏移 ${this.pos} 处读到意外的 NULL`)
    return v
  }
}

const UNSET = Symbol('marshal-null')

export function marshalLoads(buf: Uint8Array): PyValue {
  return new MarshalReader(buf).read()
}

/** 严格模式：读完必须刚好用光整个缓冲区，用于校验解析器实现。 */
export function marshalLoadsExact(buf: Uint8Array): PyValue {
  const r = new MarshalReader(buf)
  const v = r.read()
  if (r.remaining !== 0) {
    throw new Error(`marshal 解析后剩余 ${r.remaining} 字节未消费`)
  }
  return v
}
