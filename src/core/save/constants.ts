import { hexToBytes, asciiToBytes } from '../crypto/bytes'

/** 文件头 'EF2S' */
export const VERSION_HEADER = asciiToBytes('EF2S')
export const FLAG_BYTE = 0x01

/** 全局固定的 AES-256-CBC 密钥/IV（游戏内写死） */
export const AES_KEY = hexToBytes('6A776E6E415339326E66653953617339326E72534464736E3833536432773820')
export const AES_IV = hexToBytes('6169396439766A6E534E536438663377')

/** 内层 DES 的 IV：MD5("QIANGHUO") 的后 8 个 hex 字符 */
export const DES_IV = asciiToBytes('d3a6c141')

/** 存档里被单独 DES 加密的字段名 */
export const ENCRYPTED_FIELDS = ['WeaponStore', 'SeasonTask', 'SeasonReward'] as const

/** accountId 在存档里的位置 */
export const ACCOUNT_ID_PATH = ['基础', 'AllDlcInfo', 'Player'] as const

/** 顶层分区（实测顺序） */
export const TOP_SECTIONS = [
  '活动',
  '基础',
  '其他1',
  '其他2',
  '其他3',
  '英雄',
  '任务',
  '战绩',
  '图鉴',
] as const
