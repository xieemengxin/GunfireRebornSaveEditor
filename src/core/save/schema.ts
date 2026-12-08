import type { PyKey } from '../marshal/types'

export type FieldEditor =
  | { kind: 'int'; min?: number; max?: number; step?: number; unit?: string }
  | { kind: 'text'; maxLength?: number }
  | { kind: 'bool' }
  | { kind: 'timestamp' }
  | { kind: 'duration'; unit?: string }
  | { kind: 'select'; source: 'hero' | 'season' | 'weaponSkin'; options?: Array<{ value: number; label: string }> }
  | { kind: 'readonly' }

export interface FieldSpec {
  key: PyKey
  label: string
  editor: FieldEditor
  /** 这个字段是什么 */
  desc: string
  /** 改了会影响什么；没有把握就直说 */
  impact?: string
  /** 改动有风险时的警告 */
  danger?: string
}

export interface SectionSpec {
  id: string
  title: string
  path: PyKey[]
  desc: string
  fields: FieldSpec[]
}

/**
 * 字段含义全部来自对真实存档的观测（user_1.dat）。
 * 拿不准的直接标"含义未确认"，不编。
 */
export const SECTIONS: SectionSpec[] = [
  {
    id: 'account',
    title: '账号总览',
    path: ['活动'],
    desc: '账号等级、精魄和在线统计。这一段是纯数值，改起来最安全。',
    fields: [
      {
        key: 'Grade',
        label: '账号等级',
        editor: { kind: 'int', min: 1, max: 999 },
        desc: '大厅里显示的玩家等级。',
        impact: '只影响显示与部分解锁门槛，不影响局内数值。',
      },
      {
        key: 'Cash',
        label: '精魄',
        editor: { kind: 'int', min: 0, max: 99999999 },
        desc: '局外货币（灵魂精粹），用来解锁英雄天赋和图鉴。',
        impact: '直接可用，进游戏立刻生效。',
      },
      {
        key: 'OnlineTime',
        label: '累计在线时长',
        editor: { kind: 'duration', unit: '秒' },
        desc: '单位是秒，游戏内按小时展示。',
        impact: '纯统计值。',
      },
      {
        key: 'QuitTime',
        label: '上次退出时间',
        editor: { kind: 'timestamp' },
        desc: 'Unix 时间戳（秒）。',
        impact: '纯统计值。部分每日刷新逻辑会参考它。',
      },
      {
        key: 'Photo',
        label: 'Photo',
        editor: { kind: 'int', min: 0 },
        desc: '含义未确认——观测值为 1，怀疑是头像/形象编号，但和 图鉴.avatar.CA 不是同一套。',
        impact: '不确定，建议不动。',
      },
    ],
  },
  {
    id: 'profile',
    title: '角色资料',
    path: ['基础'],
    desc: '昵称、当前英雄和建档信息。accountId 在这里，它同时是存档内层 DES 密钥的来源，绝对不能改。',
    fields: [
      {
        key: 'Name',
        label: '昵称',
        editor: { kind: 'text', maxLength: 24 },
        desc: '玩家昵称。',
        impact: '联机时其他人看到的名字。',
      },
      {
        key: 'LastHero',
        label: '上次使用的英雄',
        editor: { kind: 'select', source: 'hero' },
        desc: '进游戏时默认选中的英雄 ID。',
        impact: '只影响默认选中项。',
      },
      {
        key: 'Sex',
        label: '性别',
        editor: { kind: 'int', min: 0, max: 2 },
        desc: '观测值 1。',
        impact: '影响部分语音/立绘。',
      },
      {
        key: 'ID',
        label: '存档槽位',
        editor: { kind: 'readonly' },
        desc: '文件名 user_N.dat 里的 N。',
        danger: '改了会和文件名对不上。',
      },
      {
        key: 'FightIndex',
        label: '战斗场次',
        editor: { kind: 'int', min: 0 },
        desc: '累计进入战斗的次数。',
        impact: '统计值，也用作局内数据的索引。',
      },
      {
        key: 'SettledFightIndex',
        label: '已结算场次',
        editor: { kind: 'int', min: 0 },
        desc: '已经结算完成的场次数，正常比"战斗场次"略小。',
        impact: '统计值。',
      },
      {
        key: 'DayTrialStartCnt',
        label: '每日试炼开始次数',
        editor: { kind: 'int', min: 0 },
        desc: '累计开始每日试炼的次数。',
        impact: '统计值。',
      },
      {
        key: 'BirthSecond',
        label: '建档时间',
        editor: { kind: 'timestamp' },
        desc: '存档创建时刻（Unix 秒）。',
        impact: '统计值。',
      },
      {
        key: 'LastIP',
        label: '上次登录 IP',
        editor: { kind: 'readonly' },
        desc: '游戏自己记的，属于隐私信息。',
      },
      {
        key: 'LastMAC',
        label: '上次登录 MAC',
        editor: { kind: 'readonly' },
        desc: '游戏自己记的，属于隐私信息。',
      },
      {
        key: 'BigDataIndex',
        label: 'BigDataIndex',
        editor: { kind: 'int', min: 0 },
        desc: '含义未确认，看着像埋点上报的自增序号。',
        impact: '不确定，建议不动。',
      },
      {
        key: 'LoadMark',
        label: 'LoadMark',
        editor: { kind: 'int', min: 0 },
        desc: '含义未确认，读档计数。',
        impact: '不确定，建议不动。',
      },
      {
        key: 'LoginMark',
        label: 'LoginMark',
        editor: { kind: 'int', min: 0 },
        desc: '含义未确认，登录计数。',
        impact: '不确定，建议不动。',
      },
      {
        key: 'DataMark',
        label: 'DataMark',
        editor: { kind: 'int', min: 0 },
        desc: '含义未确认，怀疑是存档结构版本号。',
        danger: '改错可能让游戏按别的版本解析存档，不要动。',
      },
    ],
  },
]

/** accountId 的位置——它决定内层 DES 密钥，改了整个存档就废了 */
export const READONLY_PATHS: string[] = ['基础.AllDlcInfo.Player', '基础.BirAccount']

// ────────────────────────────────────────── 赛季

export interface SeasonFieldSpec {
  key: string
  label: string
  desc: string
  editor: FieldEditor
  /** 只在这些赛季里存在；空表示所有赛季都有 */
  seasons?: number[]
}

/**
 * 赛季奖励（其他3.SeasonReward，键是 (赛季号, accountId) 元组）。
 *
 * 实测各赛季字段集**并不一致**：
 *   S1 / S2      RC, SG, CE
 *   S3 / S4 / S5 RC, SG, SGC, CE, RG
 *   S6           RC, SG, SGC, CE, RG, SSG
 * 所以这里按字段声明"哪些赛季有"，UI 只渲染当前赛季真实存在的字段。
 * 老版本把 SG/CE/RG 无条件绑上去，对 S1/S2 会写进游戏根本不读的键。
 */
export const SEASON_REWARD_FIELDS: SeasonFieldSpec[] = [
  {
    key: 'SG',
    label: '赛季等级',
    desc: '当前赛季手册等级。上限看 SeasonData.MaxLevel（多数赛季是 999）。',
    editor: { kind: 'int', min: 0, max: 999 },
  },
  {
    key: 'CE',
    label: '当前经验',
    desc: '当前等级内已积累的赛季经验。',
    editor: { kind: 'int', min: 0, max: 99999999 },
  },
  {
    key: 'RG',
    label: '已领取到的等级',
    desc: '奖励领取进度：低于赛季等级的部分才可领。',
    editor: { kind: 'int', min: 0, max: 999 },
    seasons: [3, 4, 5, 6, 7],
  },
  {
    key: 'SGC',
    label: 'SGC',
    desc: '含义未确认，观测值一直是 0。从命名猜是 Season Grade Count（赛季等级相关的计数）。',
    editor: { kind: 'int', min: 0 },
    seasons: [3, 4, 5, 6, 7],
  },
  {
    key: 'SSG',
    label: 'SSG',
    desc: '含义未确认，只在 S6 及以后出现，观测值 1。从命名猜是 Season Sub Grade。',
    editor: { kind: 'int', min: 0 },
    seasons: [6, 7],
  },
  {
    key: 'RC',
    label: '已领奖励表',
    desc: '已领取的奖励 ID 集合（dict，键是奖励 ID）。用下面的奖励面板改，别手填。',
    editor: { kind: 'readonly' },
  },
]

/** 赛季任务（其他3.SeasonTask，键同样是 (赛季号, accountId) 元组） */
export const SEASON_TASK_FIELDS: SeasonFieldSpec[] = [
  {
    key: 'DT',
    label: '已完成任务',
    desc: 'dict：任务 ID -> 完成时刻的 Unix 时间戳。',
    editor: { kind: 'readonly' },
  },
  {
    key: 'UNT',
    label: '进行中任务',
    desc: 'dict：任务 ID -> 当前进度值。完成后会从这里移到 DT。',
    editor: { kind: 'readonly' },
  },
  {
    key: 'WDT',
    label: 'WDT',
    desc: '含义未确认，观测为空 dict。命名上像 Weekly Done Task（周常完成表）。',
    editor: { kind: 'readonly' },
  },
  {
    key: 'TI',
    label: 'TI',
    desc: '含义未确认，观测为空 dict。',
    editor: { kind: 'readonly' },
  },
  {
    key: 'CT',
    label: 'CT',
    desc: '含义未确认，观测为空 dict。命名上像 Current Task。',
    editor: { kind: 'readonly' },
  },
]

export function seasonFieldsFor(specs: SeasonFieldSpec[], season: number) {
  return specs.filter((f) => !f.seasons || f.seasons.includes(season))
}

// ────────────────────────────────────────── 图鉴解锁

export interface UnlockTarget {
  id: string
  title: string
  desc: string
  /** 数据在树里的位置；{acc} 会被替换成 accountId */
  path: string
  /** 对应的 db 数据源 */
  catalogKey: 'weaponSkins' | 'emotions' | 'borders' | 'standbyActions'
  /** 写入值的约定 */
  valueRule: string
}

/**
 * 一键解锁的落点。
 *
 * 【重要】这些 dict 在游戏里全部用 **int 键**（实测：weaponskincon.UL 的键是 1303 / 10001，
 * emotion.RD[acc].RU 的键是 1025…）。老后端用 str(id) 写成了字符串键，
 * 游戏按 int 找不到，所以"一键解锁"看着成功、进游戏没反应。这里统一写 int。
 */
export const UNLOCK_TARGETS: UnlockTarget[] = [
  {
    id: 'weaponSkin',
    title: '武器皮肤',
    desc: '写入 图鉴.weaponskincon[accountId].UL',
    path: '图鉴.weaponskincon.{acc}.UL',
    catalogKey: 'weaponSkins',
    valueRule: 'ID ≥ 10000 记 2（任务/活动解锁），否则记 1（初始皮肤）；赛季商店里的记 "BuyGoods-<商品ID>"',
  },
  {
    id: 'emotion',
    title: '表情',
    desc: '写入 图鉴.emotion.RD[accountId].RU',
    path: '图鉴.emotion.RD.{acc}.RU',
    catalogKey: 'emotions',
    valueRule: '统一记 5；赛季商店里的记 "BuyGoods-<商品ID>"',
  },
  {
    id: 'border',
    title: '头像框',
    desc: '同时写 图鉴.cheek.RD[accountId].RU 和 图鉴.cheek.UL',
    path: '图鉴.cheek.RD.{acc}.RU',
    catalogKey: 'borders',
    valueRule: 'RU 记 2；UL 记元组 (12, accountId)；赛季商店里的 RU 记 "BuyGoods-<商品ID>"',
  },
  {
    id: 'standbyAction',
    title: '候场动作',
    desc: '写入 图鉴.standbyaction[accountId].UL',
    path: '图鉴.standbyaction.{acc}.UL',
    catalogKey: 'standbyActions',
    valueRule: 'ID ≥ 10000 记 2，否则记 1（英雄自带动作）；赛季商店里的记 "BuyGoods-<商品ID>"',
  },
]
