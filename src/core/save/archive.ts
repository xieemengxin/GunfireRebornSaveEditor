import { aesCbcDecrypt, aesCbcEncrypt } from '../crypto/aes'
import { asciiToBytes, bytesEqual, concatBytes, utf8ToBytes } from '../crypto/bytes'
import { crc16, crc32 } from '../crypto/crc'
import { desCbcDecrypt, desCbcEncrypt, pkcs7Pad, pkcs7Unpad } from '../crypto/des'
import { md5Hex } from '../crypto/md5'
import { marshalDumps } from '../marshal/writer'
import { marshalLoadsExact } from '../marshal/reader'
import { PyBytes, PyDict, PyTuple, type PyKey, type PyValue } from '../marshal/types'
import {
  ACCOUNT_ID_PATH,
  AES_IV,
  AES_KEY,
  DES_IV,
  ENCRYPTED_FIELDS,
  FLAG_BYTE,
  VERSION_HEADER,
} from './constants'

export interface DesFieldInfo {
  /** 在对象树里的路径，用于回写时定位 */
  path: PyKey[]
  /** 字段名（WeaponStore / SeasonTask / SeasonReward） */
  name: string
  /** 原始密文长度 */
  cipherLength: number
  /** 特征码是否校验通过 */
  signatureValid: boolean
  /** 未能解密时的原因（保持密文原样，不动） */
  error?: string
}

export interface Archive {
  root: PyDict
  accountId: string
  /** 文件里记录的 CRC16 */
  originalCrc: number
  /** 打开时的原始文件字节，用于对比/还原 */
  originalBytes: Uint8Array
  desFields: DesFieldInfo[]
  /** 原始 marshal 负载长度，用于体积对比 */
  marshalLength: number
}

export class ArchiveError extends Error {}

function desKeyFor(accountId: string): Uint8Array {
  return asciiToBytes(md5Hex(utf8ToBytes(`GUNFIRE${accountId}`)).slice(0, 8))
}

/**
 * 特征码 = hex(crc32(b"GUNFIRE"+accountId, crc32(marshal数据)))[2:] 的 ASCII。
 * Python 的 hex() 不补前导零，所以长度是 1-8 字节可变。
 */
function signatureFor(marshalData: Uint8Array, accountId: string): Uint8Array {
  const c1 = crc32(marshalData)
  const c2 = crc32(utf8ToBytes(`GUNFIRE${accountId}`), c1)
  return asciiToBytes(c2.toString(16))
}

/** 遍历对象树，找出所有需要 DES 处理的字段（含嵌套副本） */
function findDesFields(root: PyDict): Array<{ path: PyKey[]; name: string; parent: PyDict; key: PyKey }> {
  const out: Array<{ path: PyKey[]; name: string; parent: PyDict; key: PyKey }> = []
  const seen = new Set<object>()
  const walk = (node: PyValue, path: PyKey[]) => {
    if (node === null || typeof node !== 'object') return
    if (seen.has(node)) return
    seen.add(node)
    if (node instanceof PyDict) {
      for (const [k, v] of node.entries()) {
        if (typeof k === 'string' && (ENCRYPTED_FIELDS as readonly string[]).includes(k) && v instanceof PyBytes) {
          out.push({ path: [...path, k], name: k, parent: node, key: k })
        } else {
          walk(v, [...path, k])
        }
      }
    } else if (Array.isArray(node)) {
      node.forEach((v, i) => walk(v, [...path, i]))
    } else if (node instanceof PyTuple) {
      node.items.forEach((v, i) => walk(v, [...path, i]))
    }
  }
  walk(root, [])
  return out
}

function resolveParent(root: PyDict, path: PyKey[]): { parent: PyDict; key: PyKey } | null {
  let cur: PyValue = root
  for (let i = 0; i < path.length - 1; i++) {
    const seg = path[i]
    if (cur instanceof PyDict) cur = cur.get(seg) as PyValue
    else if (Array.isArray(cur) && typeof seg === 'number') cur = cur[seg]
    else return null
    if (cur === undefined || cur === null) return null
  }
  if (!(cur instanceof PyDict)) return null
  return { parent: cur, key: path[path.length - 1] }
}

/**
 * 解开一层 DES：先按 8..1 逐个长度试特征码，命中即认。
 * 之所以不写死 8 字节：hex() 不补零，crc32 小于 0x10000000 时特征码只有 7 个字符。
 */
function splitSignature(plain: Uint8Array, accountId: string): { data: Uint8Array; valid: boolean } {
  for (let len = 8; len >= 1; len--) {
    if (plain.length <= len) continue
    const data = plain.subarray(0, plain.length - len)
    const sig = plain.subarray(plain.length - len)
    const expect = signatureFor(data, accountId)
    if (expect.length === len && bytesEqual(sig, expect)) return { data, valid: true }
  }
  // 全都对不上：按后端的老规矩砍 8 字节，标记为校验失败
  return { data: plain.subarray(0, Math.max(0, plain.length - 8)), valid: false }
}

export async function decodeArchive(file: Uint8Array): Promise<Archive> {
  if (file.length < 7) throw new ArchiveError('文件太小，不是有效存档')
  if (!bytesEqual(file.subarray(0, 4), VERSION_HEADER)) {
    throw new ArchiveError(
      `文件头不是 EF2S（读到 ${String.fromCharCode(...file.subarray(0, 4))}），这不是枪火重生的存档`,
    )
  }
  if (file[4] !== FLAG_BYTE) throw new ArchiveError(`标志字节应为 0x01，实际 0x${file[4].toString(16)}`)
  const originalCrc = file[5] | (file[6] << 8)
  const payload = file.subarray(7)

  const actualCrc = crc16(payload)
  let marshalBytes: Uint8Array
  try {
    marshalBytes = await aesCbcDecrypt(AES_KEY, AES_IV, payload)
  } catch (e) {
    throw new ArchiveError(`AES 解密失败，文件可能已损坏：${(e as Error).message}`)
  }

  let root: PyValue
  try {
    root = marshalLoadsExact(marshalBytes)
  } catch (e) {
    throw new ArchiveError(`marshal 解析失败：${(e as Error).message}`)
  }
  if (!(root instanceof PyDict)) throw new ArchiveError('存档顶层不是 dict')

  const accRaw = root.getPath([...ACCOUNT_ID_PATH])
  if (accRaw === undefined || accRaw === null) {
    throw new ArchiveError('存档里找不到 基础.AllDlcInfo.Player，无法推导 DES 密钥')
  }
  const accountId = String(accRaw)
  const desKey = desKeyFor(accountId)

  const desFields: DesFieldInfo[] = []
  for (const f of findDesFields(root)) {
    const blob = f.parent.get(f.key) as PyBytes
    const info: DesFieldInfo = {
      path: f.path,
      name: f.name,
      cipherLength: blob.bytes.length,
      signatureValid: false,
    }
    try {
      if (blob.bytes.length === 0 || blob.bytes.length % 8 !== 0) {
        throw new Error(`密文长度 ${blob.bytes.length} 不是 8 的倍数`)
      }
      const plain = pkcs7Unpad(desCbcDecrypt(desKey, DES_IV, blob.bytes), 8)
      const { data, valid } = splitSignature(plain, accountId)
      const value = marshalLoadsExact(data)
      f.parent.set(f.key, value)
      info.signatureValid = valid
    } catch (e) {
      // 解不开就原样留着密文（比如队友 AI 数据用的是别人的 accountId）
      info.error = (e as Error).message
    }
    desFields.push(info)
  }

  if (actualCrc !== originalCrc) {
    // 不阻断：CRC 不符只说明文件被改过，数据本身已经成功解出来了
    console.warn(`[存档] 文件头 CRC 0x${originalCrc.toString(16)} 与实际 0x${actualCrc.toString(16)} 不符`)
  }

  return {
    root,
    accountId,
    originalCrc,
    originalBytes: file.slice(),
    desFields,
    marshalLength: marshalBytes.length,
  }
}

export interface EncodeResult {
  bytes: Uint8Array
  crc: number
  marshalLength: number
}

export async function encodeArchive(archive: Archive): Promise<EncodeResult> {
  const { root, accountId } = archive
  const desKey = desKeyFor(accountId)

  // 只把解开过的字段重新加密回去；原本没解开的还是密文，天然保持不变
  const restore: Array<{ parent: PyDict; key: PyKey; value: PyValue }> = []
  try {
    for (const f of archive.desFields) {
      if (f.error) continue
      const loc = resolveParent(root, f.path)
      if (!loc) continue
      const value = loc.parent.get(loc.key)
      if (value === undefined) continue
      if (value instanceof PyBytes) continue // 已经是密文，跳过
      restore.push({ parent: loc.parent, key: loc.key, value })
      const md = marshalDumps(value, 4)
      const sig = signatureFor(md, accountId)
      const padded = pkcs7Pad(concatBytes(md, sig), 8)
      loc.parent.set(loc.key, new PyBytes(desCbcEncrypt(desKey, DES_IV, padded)))
    }

    const marshalBytes = marshalDumps(root, 4)
    const encrypted = await aesCbcEncrypt(AES_KEY, AES_IV, marshalBytes)
    const crc = crc16(encrypted)
    const header = new Uint8Array(7)
    header.set(VERSION_HEADER, 0)
    header[4] = FLAG_BYTE
    header[5] = crc & 0xff
    header[6] = (crc >> 8) & 0xff
    return { bytes: concatBytes(header, encrypted), crc, marshalLength: marshalBytes.length }
  } finally {
    // 无论成败都把明文放回去，编辑器里看到的始终是解开的结构
    for (const r of restore) r.parent.set(r.key, r.value)
  }
}

/** 导出前自检：把刚生成的文件再解一遍，确认能读回来。 */
export async function verifyRoundTrip(bytes: Uint8Array): Promise<Archive> {
  return decodeArchive(bytes)
}

export { desKeyFor, signatureFor }
