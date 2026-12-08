import { describe, expect, it } from 'vitest'
import { desCbcDecrypt, desCbcEncrypt, desEncryptBlock, pkcs7Pad, pkcs7Unpad } from '../src/core/crypto/des'
import { md5Hex } from '../src/core/crypto/md5'
import { crc16, crc32 } from '../src/core/crypto/crc'
import { asciiToBytes, bytesToHex, hexToBytes, utf8ToBytes } from '../src/core/crypto/bytes'

describe('DES', () => {
  it('FIPS 标准向量', () => {
    // key 133457799BBCDFF1 / plain 0123456789ABCDEF -> 85E813540F0AB405
    const out = desEncryptBlock(hexToBytes('133457799BBCDFF1'), hexToBytes('0123456789ABCDEF'))
    expect(bytesToHex(out)).toBe('85e813540f0ab405')
  })

  it('全零向量', () => {
    const out = desEncryptBlock(hexToBytes('0000000000000000'), hexToBytes('0000000000000000'))
    expect(bytesToHex(out)).toBe('8ca64de9c1b123a7')
  })

  it('CBC 往返', () => {
    const key = asciiToBytes('2dcaf166')
    const iv = asciiToBytes('d3a6c141')
    const data = pkcs7Pad(utf8ToBytes('枪火重生 Gunfire Reborn 存档测试 12345'), 8)
    const enc = desCbcEncrypt(key, iv, data)
    const dec = desCbcDecrypt(key, iv, enc)
    expect(bytesToHex(dec)).toBe(bytesToHex(data))
    expect(bytesToHex(pkcs7Unpad(dec, 8))).toBe(bytesToHex(data.subarray(0, data.length - data[data.length - 1])))
  })
})

describe('MD5', () => {
  it('标准向量', () => {
    expect(md5Hex(utf8ToBytes(''))).toBe('d41d8cd98f00b204e9800998ecf8427e')
    expect(md5Hex(utf8ToBytes('abc'))).toBe('900150983cd24fb0d6963f7d28e17f72')
    expect(md5Hex(utf8ToBytes('The quick brown fox jumps over the lazy dog'))).toBe(
      '9e107d9d372bb6826bd81d3542a419d6',
    )
    // 长输入跨块
    expect(md5Hex(utf8ToBytes('a'.repeat(1000)))).toBe('cabe45dcc9ae5b66ba86600cca6b8ba8')
  })

  it('推导出的 DES 密钥与后端一致', () => {
    // 后端: md5("GUNFIRE886393608").hexdigest()[:8] == '2dcaf166'
    expect(md5Hex(utf8ToBytes('GUNFIRE886393608')).slice(0, 8)).toBe('2dcaf166')
  })
})

describe('CRC', () => {
  it('crc32 标准向量与带种子调用', () => {
    expect(crc32(utf8ToBytes('123456789'))).toBe(0xcbf43926)
    // zlib.crc32(b"def", zlib.crc32(b"abc")) == zlib.crc32(b"abcdef")
    expect(crc32(utf8ToBytes('def'), crc32(utf8ToBytes('abc')))).toBe(crc32(utf8ToBytes('abcdef')))
  })

  it('crc16 表由多项式 0xA002 现算，头几项与后端硬编码表一致', () => {
    // 后端表: 0x0000, 0x4041, 0x8082, 0xC0C3, 0x4101 ...
    expect(crc16(new Uint8Array([]))).toBe(0)
    expect(crc16(new Uint8Array([0x01]))).toBe(0x4041)
    expect(crc16(new Uint8Array([0x02]))).toBe(0x8082)
    expect(crc16(new Uint8Array([0x03]))).toBe(0xc0c3)
    expect(crc16(new Uint8Array([0x04]))).toBe(0x4101)
  })
})
