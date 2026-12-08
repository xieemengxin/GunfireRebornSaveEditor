/** 存档用到的两种 CRC。 */

/** 游戏文件头的 CRC16：反射式，多项式 0xA002，初值 0。表由多项式现算，和后端硬编码表逐项一致。 */
const CRC16_TABLE = (() => {
  const t = new Uint16Array(256)
  for (let i = 0; i < 256; i++) {
    let c = i
    for (let j = 0; j < 8; j++) c = c & 1 ? (c >>> 1) ^ 0xa002 : c >>> 1
    t[i] = c & 0xffff
  }
  return t
})()

export function crc16(data: Uint8Array): number {
  let crc = 0
  for (let i = 0; i < data.length; i++) {
    crc = (CRC16_TABLE[(crc & 0xff) ^ data[i]] ^ (crc >>> 8)) & 0xffff
  }
  return crc & 0xffff
}

/** zlib.crc32，支持传入上一次的结果作为初值（存档特征码要用到）。 */
const CRC32_TABLE = (() => {
  const t = new Uint32Array(256)
  for (let i = 0; i < 256; i++) {
    let c = i
    for (let j = 0; j < 8; j++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    t[i] = c >>> 0
  }
  return t
})()

export function crc32(data: Uint8Array, seed = 0): number {
  let c = (seed ^ 0xffffffff) >>> 0
  for (let i = 0; i < data.length; i++) {
    c = (CRC32_TABLE[(c ^ data[i]) & 0xff] ^ (c >>> 8)) >>> 0
  }
  return (c ^ 0xffffffff) >>> 0
}
