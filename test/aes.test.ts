import { afterEach, describe, expect, it, vi } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  aesCbcDecrypt,
  aesCbcDecryptPure,
  aesCbcEncrypt,
  aesCbcEncryptPure,
  aesDecryptBlock,
  aesEncryptBlock,
  hasWebCrypto,
} from '../src/core/crypto/aes'
import { bytesToHex, hexToBytes, utf8ToBytes } from '../src/core/crypto/bytes'
import { AES_IV, AES_KEY } from '../src/core/save/constants'
import { decodeArchive } from '../src/core/save/archive'

const SAMPLE = resolve(__dirname, 'golden/user_1.dat')
const hasSample = existsSync(SAMPLE)
const load = () => new Uint8Array(readFileSync(SAMPLE))

// NIST SP 800-38A F.2.5 / F.2.6：CBC-AES256
const NIST_KEY = hexToBytes('603deb1015ca71be2b73aef0857d77811f352c073b6108d72d9810a30914dff4')
const NIST_IV = hexToBytes('000102030405060708090a0b0c0d0e0f')
const NIST_PLAIN = hexToBytes(
  '6bc1bee22e409f96e93d7e117393172a' +
    'ae2d8a571e03ac9c9eb76fac45af8e51' +
    '30c81c46a35ce411e5fbc1191a0a52ef' +
    'f69f2445df4f9b17ad2b417be66c3710',
)
const NIST_CIPHER =
  'f58c4c04d6e5f1ba779eabfb5f7bfbd6' +
  '9cfc4e967edb808d679f777bc6702c7d' +
  '39f23369a9d9bacfa530e26304231461' +
  'b2eb05e2c39be9fcda6c19078c6a9d1b'

describe('AES 纯 JS 实现', () => {
  it('FIPS-197 C.3 AES-256 单块向量', () => {
    const key = hexToBytes('000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f')
    const plain = hexToBytes('00112233445566778899aabbccddeeff')
    const enc = aesEncryptBlock(key, plain)
    expect(bytesToHex(enc)).toBe('8ea2b7ca516745bfeafc49904b496089')
    expect(bytesToHex(aesDecryptBlock(key, enc))).toBe(bytesToHex(plain))
  })

  it('NIST SP 800-38A CBC-AES256 向量（前 64 字节密文）', () => {
    const enc = aesCbcEncryptPure(NIST_KEY, NIST_IV, NIST_PLAIN)
    // 输入正好 64 字节，PKCS7 会再补一整块，所以密文是 80 字节，前 64 字节应与标准向量一致
    expect(enc.length).toBe(80)
    expect(bytesToHex(enc.subarray(0, 64))).toBe(NIST_CIPHER)
    expect(bytesToHex(aesCbcDecryptPure(NIST_KEY, NIST_IV, enc))).toBe(bytesToHex(NIST_PLAIN))
  })

  it('PKCS7 往返：各种长度', () => {
    for (const n of [0, 1, 15, 16, 17, 31, 32, 33, 1000]) {
      const plain = new Uint8Array(n).map((_, i) => (i * 7 + 3) & 0xff)
      const enc = aesCbcEncryptPure(AES_KEY, AES_IV, plain)
      expect(enc.length).toBe((Math.floor(n / 16) + 1) * 16)
      expect(bytesToHex(aesCbcDecryptPure(AES_KEY, AES_IV, enc))).toBe(bytesToHex(plain))
    }
  })

  it('坏密文抛错，而不是静默返回垃圾', () => {
    const enc = aesCbcEncryptPure(AES_KEY, AES_IV, utf8ToBytes('hello'))
    enc[enc.length - 1] ^= 0xff
    expect(() => aesCbcDecryptPure(AES_KEY, AES_IV, enc)).toThrow()
    expect(() => aesCbcDecryptPure(AES_KEY, AES_IV, enc.subarray(0, 15))).toThrow()
  })

  it.runIf(hasSample)('与 WebCrypto 在真实存档上逐字节一致', async () => {
    expect(hasWebCrypto()).toBe(true)
    const payload = load().subarray(7)
    const viaWeb = await aesCbcDecrypt(AES_KEY, AES_IV, payload)
    const viaPure = aesCbcDecryptPure(AES_KEY, AES_IV, payload)
    expect(viaPure.length).toBe(viaWeb.length)
    expect(bytesToHex(viaPure)).toBe(bytesToHex(viaWeb))
    // 反向：纯 JS 加密的东西 WebCrypto 能解回来
    const reenc = aesCbcEncryptPure(AES_KEY, AES_IV, viaPure)
    expect(bytesToHex(reenc)).toBe(bytesToHex(payload))
  })
})

describe('没有 crypto.subtle 的环境（http://IP 打开的页面）', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('hasWebCrypto 能识别缺失', () => {
    vi.stubGlobal('crypto', {})
    expect(hasWebCrypto()).toBe(false)
  })

  it('aesCbcDecrypt / aesCbcEncrypt 自动回退纯 JS', async () => {
    vi.stubGlobal('crypto', {})
    const plain = utf8ToBytes('枪火重生 存档 fallback 测试')
    const enc = await aesCbcEncrypt(AES_KEY, AES_IV, plain)
    expect(bytesToHex(enc)).toBe(bytesToHex(aesCbcEncryptPure(AES_KEY, AES_IV, plain)))
    expect(bytesToHex(await aesCbcDecrypt(AES_KEY, AES_IV, enc))).toBe(bytesToHex(plain))
  })

  it.runIf(hasSample)('decodeArchive 在没有 WebCrypto 时照样能解真实存档', async () => {
    vi.stubGlobal('crypto', {})
    const a = await decodeArchive(load())
    expect(a.accountId).toBe('886393608')
    expect(a.marshalLength).toBe(561894)
    for (const f of a.desFields) expect(f.signatureValid).toBe(true)
  })
})
