/**
 * AES-256-CBC（PKCS7）。
 *
 * 优先走 WebCrypto；但浏览器只在安全上下文（https:// 或 localhost）暴露 crypto.subtle，
 * 通过 http://IP 打开页面时它是 undefined，会炸出 "Cannot read properties of undefined (reading 'importKey')"。
 * 所以自带一份纯 JS 实现兜底——外层存档只有几百 KB，字节级实现几十毫秒就完。
 *
 * 纯 JS 版已用 FIPS-197 C.3 / NIST SP 800-38A F.2.5 向量校验，并在真实存档上与 WebCrypto 逐字节比对。
 */
import { pkcs7Pad, pkcs7Unpad } from './des'

const BLOCK = 16
const NK = 8 // AES-256：8 个 32 位字的密钥
const NR = 14 // 轮数
const ROUND_KEY_BYTES = (NR + 1) * BLOCK

// ---------- GF(2^8) 与 S 盒（现算，避免手抄 256 个常量出错） ----------

function xtime(x: number): number {
  return ((x << 1) ^ (x & 0x80 ? 0x1b : 0)) & 0xff
}

function rotl8(x: number, n: number): number {
  return ((x << n) | (x >>> (8 - n))) & 0xff
}

const EXP = new Uint8Array(256)
const LOG = new Uint8Array(256)
const SBOX = new Uint8Array(256)
const INV_SBOX = new Uint8Array(256)
const MUL2 = new Uint8Array(256)
const MUL3 = new Uint8Array(256)
const MUL9 = new Uint8Array(256)
const MUL11 = new Uint8Array(256)
const MUL13 = new Uint8Array(256)
const MUL14 = new Uint8Array(256)

;(function initTables() {
  // 以 3 为生成元建 log/exp 表
  let x = 1
  for (let i = 0; i < 255; i++) {
    EXP[i] = x
    LOG[x] = i
    x ^= xtime(x) // x *= 3
  }
  const gmul = (a: number, b: number) => (a === 0 || b === 0 ? 0 : EXP[(LOG[a] + LOG[b]) % 255])
  for (let i = 0; i < 256; i++) {
    // S 盒 = 乘法逆元后做仿射变换
    const inv = i === 0 ? 0 : EXP[(255 - LOG[i]) % 255]
    SBOX[i] = inv ^ rotl8(inv, 1) ^ rotl8(inv, 2) ^ rotl8(inv, 3) ^ rotl8(inv, 4) ^ 0x63
    MUL2[i] = gmul(i, 2)
    MUL3[i] = gmul(i, 3)
    MUL9[i] = gmul(i, 9)
    MUL11[i] = gmul(i, 11)
    MUL13[i] = gmul(i, 13)
    MUL14[i] = gmul(i, 14)
  }
  for (let i = 0; i < 256; i++) INV_SBOX[SBOX[i]] = i
})()

// ---------- 密钥扩展 ----------

function expandKey(key: Uint8Array): Uint8Array {
  if (key.length !== 32) throw new Error(`AES-256 密钥必须是 32 字节，实际 ${key.length}`)
  const w = new Uint8Array(ROUND_KEY_BYTES)
  w.set(key)
  let rcon = 1
  for (let i = NK; i < ROUND_KEY_BYTES / 4; i++) {
    const p = (i - 1) * 4
    let t0 = w[p]
    let t1 = w[p + 1]
    let t2 = w[p + 2]
    let t3 = w[p + 3]
    if (i % NK === 0) {
      // RotWord + SubWord + Rcon
      const r0 = SBOX[t1] ^ rcon
      const r1 = SBOX[t2]
      const r2 = SBOX[t3]
      const r3 = SBOX[t0]
      t0 = r0
      t1 = r1
      t2 = r2
      t3 = r3
      rcon = xtime(rcon)
    } else if (i % NK === 4) {
      // AES-256 独有：中间再做一次 SubWord
      t0 = SBOX[t0]
      t1 = SBOX[t1]
      t2 = SBOX[t2]
      t3 = SBOX[t3]
    }
    const q = (i - NK) * 4
    const o = i * 4
    w[o] = w[q] ^ t0
    w[o + 1] = w[q + 1] ^ t1
    w[o + 2] = w[q + 2] ^ t2
    w[o + 3] = w[q + 3] ^ t3
  }
  return w
}

// ---------- 单块变换（state 按列优先存 16 字节：state[c*4 + r]） ----------

function addRoundKey(s: Uint8Array, rk: Uint8Array, round: number) {
  const off = round * BLOCK
  for (let i = 0; i < BLOCK; i++) s[i] ^= rk[off + i]
}

function subBytes(s: Uint8Array, box: Uint8Array) {
  for (let i = 0; i < BLOCK; i++) s[i] = box[s[i]]
}

/** 第 r 行循环左移 r 格（dir=1）或右移 r 格（dir=-1） */
function shiftRows(s: Uint8Array, dir: 1 | -1) {
  const t = new Uint8Array(BLOCK)
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      const src = (((c + dir * r) % 4) + 4) % 4
      t[c * 4 + r] = s[src * 4 + r]
    }
  }
  s.set(t)
}

function mixColumns(s: Uint8Array) {
  for (let c = 0; c < 4; c++) {
    const o = c * 4
    const a0 = s[o]
    const a1 = s[o + 1]
    const a2 = s[o + 2]
    const a3 = s[o + 3]
    s[o] = MUL2[a0] ^ MUL3[a1] ^ a2 ^ a3
    s[o + 1] = a0 ^ MUL2[a1] ^ MUL3[a2] ^ a3
    s[o + 2] = a0 ^ a1 ^ MUL2[a2] ^ MUL3[a3]
    s[o + 3] = MUL3[a0] ^ a1 ^ a2 ^ MUL2[a3]
  }
}

function invMixColumns(s: Uint8Array) {
  for (let c = 0; c < 4; c++) {
    const o = c * 4
    const a0 = s[o]
    const a1 = s[o + 1]
    const a2 = s[o + 2]
    const a3 = s[o + 3]
    s[o] = MUL14[a0] ^ MUL11[a1] ^ MUL13[a2] ^ MUL9[a3]
    s[o + 1] = MUL9[a0] ^ MUL14[a1] ^ MUL11[a2] ^ MUL13[a3]
    s[o + 2] = MUL13[a0] ^ MUL9[a1] ^ MUL14[a2] ^ MUL11[a3]
    s[o + 3] = MUL11[a0] ^ MUL13[a1] ^ MUL9[a2] ^ MUL14[a3]
  }
}

function encryptBlockWith(rk: Uint8Array, s: Uint8Array) {
  addRoundKey(s, rk, 0)
  for (let round = 1; round < NR; round++) {
    subBytes(s, SBOX)
    shiftRows(s, 1)
    mixColumns(s)
    addRoundKey(s, rk, round)
  }
  subBytes(s, SBOX)
  shiftRows(s, 1)
  addRoundKey(s, rk, NR)
}

function decryptBlockWith(rk: Uint8Array, s: Uint8Array) {
  addRoundKey(s, rk, NR)
  for (let round = NR - 1; round >= 1; round--) {
    shiftRows(s, -1)
    subBytes(s, INV_SBOX)
    addRoundKey(s, rk, round)
    invMixColumns(s)
  }
  shiftRows(s, -1)
  subBytes(s, INV_SBOX)
  addRoundKey(s, rk, 0)
}

export function aesEncryptBlock(key: Uint8Array, block: Uint8Array): Uint8Array {
  const s = new Uint8Array(block)
  encryptBlockWith(expandKey(key), s)
  return s
}

export function aesDecryptBlock(key: Uint8Array, block: Uint8Array): Uint8Array {
  const s = new Uint8Array(block)
  decryptBlockWith(expandKey(key), s)
  return s
}

// ---------- CBC + PKCS7（纯 JS） ----------

export function aesCbcEncryptPure(key: Uint8Array, iv: Uint8Array, data: Uint8Array): Uint8Array {
  if (iv.length !== BLOCK) throw new Error(`AES IV 必须是 16 字节，实际 ${iv.length}`)
  const rk = expandKey(key)
  const padded = pkcs7Pad(data, BLOCK)
  const out = new Uint8Array(padded.length)
  const s = new Uint8Array(BLOCK)
  let prev: Uint8Array = iv
  for (let off = 0; off < padded.length; off += BLOCK) {
    for (let i = 0; i < BLOCK; i++) s[i] = padded[off + i] ^ prev[i]
    encryptBlockWith(rk, s)
    out.set(s, off)
    prev = out.subarray(off, off + BLOCK)
  }
  return out
}

export function aesCbcDecryptPure(key: Uint8Array, iv: Uint8Array, data: Uint8Array): Uint8Array {
  if (iv.length !== BLOCK) throw new Error(`AES IV 必须是 16 字节，实际 ${iv.length}`)
  if (data.length === 0 || data.length % BLOCK !== 0) {
    throw new Error(`AES-CBC 密文长度必须是 16 的非零倍数，实际 ${data.length}`)
  }
  const rk = expandKey(key)
  const out = new Uint8Array(data.length)
  const s = new Uint8Array(BLOCK)
  let prev: Uint8Array = iv
  for (let off = 0; off < data.length; off += BLOCK) {
    s.set(data.subarray(off, off + BLOCK))
    decryptBlockWith(rk, s)
    for (let i = 0; i < BLOCK; i++) out[off + i] = s[i] ^ prev[i]
    prev = data.subarray(off, off + BLOCK)
  }
  return pkcs7Unpad(out, BLOCK)
}

// ---------- 对外接口：有 WebCrypto 用 WebCrypto，没有就纯 JS ----------

export function hasWebCrypto(): boolean {
  const c = (globalThis as { crypto?: { subtle?: { importKey?: unknown } } }).crypto
  return typeof c?.subtle?.importKey === 'function'
}

async function importKey(raw: Uint8Array) {
  return crypto.subtle.importKey('raw', raw as BufferSource, { name: 'AES-CBC' }, false, [
    'encrypt',
    'decrypt',
  ])
}

export async function aesCbcDecrypt(
  key: Uint8Array,
  iv: Uint8Array,
  data: Uint8Array,
): Promise<Uint8Array> {
  if (!hasWebCrypto()) return aesCbcDecryptPure(key, iv, data)
  const k = await importKey(key)
  const out = await crypto.subtle.decrypt({ name: 'AES-CBC', iv: iv as BufferSource }, k, data as BufferSource)
  return new Uint8Array(out)
}

export async function aesCbcEncrypt(
  key: Uint8Array,
  iv: Uint8Array,
  data: Uint8Array,
): Promise<Uint8Array> {
  if (!hasWebCrypto()) return aesCbcEncryptPure(key, iv, data)
  const k = await importKey(key)
  const out = await crypto.subtle.encrypt({ name: 'AES-CBC', iv: iv as BufferSource }, k, data as BufferSource)
  return new Uint8Array(out)
}
