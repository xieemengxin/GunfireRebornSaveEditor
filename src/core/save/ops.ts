import { PyDict, PyTuple, type PyKey, type PyValue } from '../marshal/types'
import type { Catalog } from '../../data/gameData'
import { describe } from './diff'

export interface PlannedWrite {
  path: string
  desc: string
  count: number
}

export interface OpPlan {
  title: string
  summary: string
  writes: PlannedWrite[]
  warnings: string[]
  apply: () => void
}

// ─────────────────────────────────────────── 树操作小工具

export function getDict(root: PyDict, path: PyKey[], create = false): PyDict | null {
  let cur: PyValue | undefined = root
  for (const seg of path) {
    if (!(cur instanceof PyDict)) return null
    let next = cur.get(seg)
    if (next === undefined) {
      if (!create) return null
      next = new PyDict()
      cur.set(seg, next)
    }
    cur = next
  }
  return cur instanceof PyDict ? cur : null
}

export function pathLabel(path: PyKey[]): string {
  return path
    .map((k) => (k instanceof PyTuple ? `(${k.items.join(', ')})` : String(k)))
    .join('.')
}

/** 赛季数据的键：(赛季号, accountId) 元组。老版本靠猜 4 种字符串拼写，这里是唯一正确写法。 */
export function seasonKey(season: number, accountId: string): PyTuple {
  return new PyTuple([season, Number(accountId)])
}

// ─────────────────────────────────────────── 赛季商店映射

export interface ShopIndex {
  weaponSkin: Map<number, number>
  emotion: Map<number, number>
  cheek: Map<number, number>
  standbyAction: Map<number, number>
}

const SHOP_TYPE_MAP: Record<string, keyof ShopIndex> = {
  SHOPGOODS_WEAPONSKIN: 'weaponSkin',
  SHOPGOODS_EMOTION: 'emotion',
  SHOPGOODS_FRAME: 'cheek',
  SHOPGOODS_AVATAR: 'cheek',
  SHOPGOODS_ACTION: 'standbyAction',
}

export function buildShopIndex(catalog: Catalog): ShopIndex {
  const idx: ShopIndex = {
    weaponSkin: new Map(),
    emotion: new Map(),
    cheek: new Map(),
    standbyAction: new Map(),
  }
  for (const g of catalog.seasonShop) {
    const bucket = SHOP_TYPE_MAP[g.type as string]
    if (!bucket) continue
    const sid = Number((g.award as any)?.['0']?.SID)
    if (Number.isFinite(sid)) idx[bucket].set(sid, g.id)
  }
  return idx
}

// ─────────────────────────────────────────── 一键解锁外观

export type CosmeticKind = 'weaponSkin' | 'emotion' | 'border' | 'standbyAction'

export interface UnlockOptions {
  kinds: CosmeticKind[]
  /** 是否清空原有解锁表再写（关掉就是增量补齐） */
  replace: boolean
  /** 赛季商店的物品用 "BuyGoods-<商品ID>" 标记来源 */
  markShopSource: boolean
}

export function planUnlockCosmetics(
  root: PyDict,
  accountId: string,
  catalog: Catalog,
  opts: UnlockOptions,
): OpPlan {
  const acc = Number(accountId)
  const shop = buildShopIndex(catalog)
  const writes: PlannedWrite[] = []
  const warnings: string[] = []
  const actions: Array<() => void> = []

  const fill = (
    target: PyDict,
    ids: number[],
    value: (id: number) => PyValue,
  ) => {
    if (opts.replace) target.clear()
    for (const id of ids) target.set(id, value(id))
  }

  if (opts.kinds.includes('weaponSkin')) {
    const ids = catalog.weaponSkins.map((s) => s.id)
    const path: PyKey[] = ['图鉴', 'weaponskincon', acc, 'UL']
    writes.push({ path: pathLabel(path), desc: 'ID ≥ 10000 记 2，否则记 1；商店款记 BuyGoods-<商品ID>', count: ids.length })
    actions.push(() => {
      const d = getDict(root, path, true)!
      fill(d, ids, (id) => {
        const g = shop.weaponSkin.get(id)
        if (g && opts.markShopSource) return `BuyGoods-${g}`
        return id >= 10000 ? 2 : 1
      })
    })
  }

  if (opts.kinds.includes('emotion')) {
    const ids = catalog.emotions.map((s) => s.id)
    const path: PyKey[] = ['图鉴', 'emotion', 'RD', acc, 'RU']
    writes.push({ path: pathLabel(path), desc: '统一记 5；商店款记 BuyGoods-<商品ID>', count: ids.length })
    actions.push(() => {
      const d = getDict(root, path, true)!
      fill(d, ids, (id) => {
        const g = shop.emotion.get(id)
        return g && opts.markShopSource ? `BuyGoods-${g}` : 5
      })
    })
  }

  if (opts.kinds.includes('border')) {
    const ids = catalog.borders.map((s) => s.id)
    const ruPath: PyKey[] = ['图鉴', 'cheek', 'RD', acc, 'RU']
    const ulPath: PyKey[] = ['图鉴', 'cheek', 'UL']
    writes.push({ path: pathLabel(ruPath), desc: '记 2；商店款记 BuyGoods-<商品ID>', count: ids.length })
    writes.push({ path: pathLabel(ulPath), desc: `记元组 (12, ${acc})`, count: ids.length })
    actions.push(() => {
      const ru = getDict(root, ruPath, true)!
      fill(ru, ids, (id) => {
        const g = shop.cheek.get(id)
        return g && opts.markShopSource ? `BuyGoods-${g}` : 2
      })
      const ul = getDict(root, ulPath, true)!
      // UL 是"已拥有"表，增量补齐更安全：原本 (0,0) 的默认框不该被改成购买来源
      for (const id of ids) if (!ul.has(id)) ul.set(id, new PyTuple([12, acc]))
    })
  }

  if (opts.kinds.includes('standbyAction')) {
    const ids = catalog.standbyActions.map((s) => s.id)
    const path: PyKey[] = ['图鉴', 'standbyaction', acc, 'UL']
    writes.push({ path: pathLabel(path), desc: 'ID ≥ 10000 记 2，否则记 1；商店款记 BuyGoods-<商品ID>', count: ids.length })
    actions.push(() => {
      const d = getDict(root, path, true)!
      fill(d, ids, (id) => {
        const g = shop.standbyAction.get(id)
        if (g && opts.markShopSource) return `BuyGoods-${g}`
        return id >= 10000 ? 2 : 1
      })
    })
  }

  if (!writes.length) warnings.push('没有勾选任何要解锁的类别。')
  warnings.push(
    '这些表在游戏里用的是整数键。老版本后端写的是字符串键（str(id)），所以"解锁成功"但进游戏看不到——本工具写整数键。',
  )

  return {
    title: '一键解锁外观',
    summary: `${writes.length} 张表，共 ${writes.reduce((n, w) => n + w.count, 0)} 条记录`,
    writes,
    warnings,
    apply: () => actions.forEach((f) => f()),
  }
}

// ─────────────────────────────────────────── 赛季

export function planSetSeasonLevel(
  root: PyDict,
  accountId: string,
  season: number,
  level: number,
  exp: number,
  maxLevel: number,
): OpPlan {
  const key = seasonKey(season, accountId)
  const reward = getDict(root, ['其他3', 'SeasonReward'], true)!
  const warnings: string[] = []
  if (level > maxLevel) warnings.push(`目标等级 ${level} 超过该赛季上限 ${maxLevel}。`)
  const cur = reward.get(key)
  if (!(cur instanceof PyDict)) {
    warnings.push(`存档里还没有第 ${season} 赛季的数据，会新建一条（只写该赛季实际拥有的字段）。`)
  }

  return {
    title: `设置第 ${season} 赛季等级`,
    summary: `等级 ${level}，经验 ${exp}`,
    writes: [
      { path: `其他3.SeasonReward.(${season}, ${accountId}).SG`, desc: `赛季等级 -> ${level}`, count: 1 },
      { path: `其他3.SeasonReward.(${season}, ${accountId}).CE`, desc: `当前经验 -> ${exp}`, count: 1 },
    ],
    warnings,
    apply: () => {
      let d = reward.get(key)
      if (!(d instanceof PyDict)) {
        d = newSeasonReward(season)
        reward.set(key, d)
      }
      ;(d as PyDict).set('SG', level)
      ;(d as PyDict).set('CE', exp)
    },
  }
}

/** 按赛季生成对应字段集的空数据（S1/S2 没有 SGC/RG，S6+ 才有 SSG） */
export function newSeasonReward(season: number): PyDict {
  const d = new PyDict([
    ['RC', new PyDict()],
    ['SG', 0],
    ['CE', 0],
  ])
  if (season >= 3) {
    d.set('SGC', 0)
    d.set('RG', 0)
  }
  if (season >= 6) d.set('SSG', 0)
  return d
}

export function newSeasonTask(): PyDict {
  return new PyDict([
    ['UNT', new PyDict()],
    ['DT', new PyDict()],
    ['WDT', new PyDict()],
    ['TI', new PyDict()],
    ['CT', new PyDict()],
  ])
}

export function planClaimRewards(
  root: PyDict,
  accountId: string,
  season: number,
  rewardIds: number[],
  claimed: boolean,
): OpPlan {
  const key = seasonKey(season, accountId)
  return {
    title: claimed ? '标记奖励为已领取' : '取消奖励领取标记',
    summary: `${rewardIds.length} 个奖励`,
    writes: [
      {
        path: `其他3.SeasonReward.(${season}, ${accountId}).RC`,
        desc: claimed ? '写入 奖励ID -> 1' : '删除对应键',
        count: rewardIds.length,
      },
    ],
    warnings: [],
    apply: () => {
      const reward = getDict(root, ['其他3', 'SeasonReward'], true)!
      let d = reward.get(key)
      if (!(d instanceof PyDict)) {
        d = newSeasonReward(season)
        reward.set(key, d)
      }
      let rc = (d as PyDict).get('RC')
      if (!(rc instanceof PyDict)) {
        rc = new PyDict()
        ;(d as PyDict).set('RC', rc)
      }
      for (const id of rewardIds) {
        if (claimed) (rc as PyDict).set(id, 1)
        else (rc as PyDict).delete(id)
      }
    },
  }
}

export function planCompleteTasks(
  root: PyDict,
  accountId: string,
  season: number,
  taskIds: number[],
  timestamp: number,
): OpPlan {
  const key = seasonKey(season, accountId)
  return {
    title: `完成第 ${season} 赛季任务`,
    summary: `${taskIds.length} 个任务，完成时间戳 ${timestamp}`,
    writes: [
      { path: `其他3.SeasonTask.(${season}, ${accountId}).DT`, desc: `任务ID -> ${timestamp}`, count: taskIds.length },
      { path: `其他3.SeasonTask.(${season}, ${accountId}).UNT`, desc: '从进行中移除', count: taskIds.length },
    ],
    warnings: [],
    apply: () => {
      const tasks = getDict(root, ['其他3', 'SeasonTask'], true)!
      let d = tasks.get(key)
      if (!(d instanceof PyDict)) {
        d = newSeasonTask()
        tasks.set(key, d)
      }
      const dt = ensureChild(d as PyDict, 'DT')
      const unt = ensureChild(d as PyDict, 'UNT')
      for (const id of taskIds) {
        dt.set(id, timestamp)
        unt.delete(id)
      }
    },
  }
}

export function planResetTasks(root: PyDict, accountId: string, season: number): OpPlan {
  const key = seasonKey(season, accountId)
  const d = getDict(root, ['其他3', 'SeasonTask', key])
  const doneCount = d ? ((d.get('DT') as PyDict)?.size ?? 0) : 0
  return {
    title: `重置第 ${season} 赛季任务`,
    summary: `清空 ${doneCount} 条完成记录`,
    writes: [{ path: `其他3.SeasonTask.(${season}, ${accountId})`, desc: 'DT / UNT 全部清空', count: doneCount }],
    warnings: doneCount ? [] : ['该赛季没有已完成任务，这一步不会有任何改动。'],
    apply: () => {
      if (!d) return
      ensureChild(d, 'DT').clear()
      ensureChild(d, 'UNT').clear()
    },
  }
}

function ensureChild(d: PyDict, key: PyKey): PyDict {
  let v = d.get(key)
  if (!(v instanceof PyDict)) {
    v = new PyDict()
    d.set(key, v)
  }
  return v as PyDict
}

// ─────────────────────────────────────────── 图鉴 / 英雄

export function planUnlockHandbook(root: PyDict, catalog: Catalog, kinds: string[]): OpPlan {
  const writes: PlannedWrite[] = []
  const actions: Array<() => void> = []

  const simple = (label: string, path: PyKey[], ids: number[], value: PyValue) => {
    writes.push({ path: pathLabel(path), desc: `${label}：写入 ${describe(value)}`, count: ids.length })
    actions.push(() => {
      const d = getDict(root, path, true)!
      for (const id of ids) d.set(id, value)
    })
  }

  if (kinds.includes('sublimation')) {
    // 升华：实测值是等级（1-5），这里拉满
    const cur = getDict(root, ['图鉴', 'sublimation', 'LV'])
    const ids = cur ? (cur.keys() as number[]) : []
    writes.push({ path: '图鉴.sublimation.LV', desc: '把已有升华条目全部拉到 5 级', count: ids.length })
    actions.push(() => {
      const d = getDict(root, ['图鉴', 'sublimation', 'LV'], true)!
      for (const id of d.keys()) d.set(id, 5)
    })
  }
  if (kinds.includes('animamodule')) {
    const cur = getDict(root, ['图鉴', 'animamodule', 'UL'])
    const ids = cur ? (cur.keys() as number[]) : []
    simple('灵魂模组', ['图鉴', 'animamodule', 'UL'], ids, 1)
  }

  return {
    title: '图鉴解锁',
    summary: `${writes.reduce((n, w) => n + w.count, 0)} 条记录`,
    writes,
    warnings: [
      '升华和灵魂模组只对存档里已有的条目生效——游戏没写进存档的条目，凭空造出来反而可能让游戏读崩。',
    ],
    apply: () => actions.forEach((f) => f()),
  }
}

export function planSetHeroGrade(root: PyDict, heroIds: number[], grade: number): OpPlan {
  const item = getDict(root, ['英雄', 'Hero', 'Item'])
  const targets = heroIds.filter((h) => item?.has(h))
  const missing = heroIds.filter((h) => !item?.has(h))
  return {
    title: '设置英雄等级',
    summary: `${targets.length} 个英雄 -> HG ${grade}`,
    writes: [{ path: '英雄.Hero.Item.<英雄ID>.HG', desc: `英雄等级 -> ${grade}`, count: targets.length }],
    warnings: missing.length
      ? [`有 ${missing.length} 个英雄不在存档里（还没解锁），已跳过：${missing.join(', ')}`]
      : [],
    apply: () => {
      if (!item) return
      for (const h of targets) {
        const d = item.get(h)
        if (d instanceof PyDict) d.set('HG', grade)
      }
    },
  }
}

// ─────────────────────────────────────────── 一键秘卷档

export interface UnlockDocOptions {
  /** 老系统：图鉴.unlockprogress（秘卷 + 武器），秘卷档的正主 */
  legacy: boolean
  /** 新系统：图鉴.newunlockprogress（灵魂模组 + 表情），给的是账号解锁不是局内掉落 */
  modern: boolean
  /** 只装备周目门槛 ≤ 这个值的解锁；填 0 表示不筛 */
  maxRoundLimit: number
  /** 连图鉴收集记录一起清。一般不需要，见下面的说明 */
  clearHandbook: boolean
}

/**
 * 一键秘卷档：把每条解锁的进度都卡在**差一步**，进游戏打的时候一路掉奖励。
 *
 * 不是"全部解锁"——直接写成目标值的话，登录时 ChangeProgressTarget 会把它们
 * 一次性判完成，只是把图鉴点亮，局内什么都不掉，反而拿不到东西。
 *
 * 局内完成时给的是真东西（cl_progressunlock.AddProgress）：
 *   秘卷 -> 直接掉在怪物尸体旁，当场捡（除非它在本局的 ForbidRelic 里）
 *   武器 -> 现造一把，等级 = GetWeaponRewardGrade + 1，BOSS 关还再 +1 级、多一条铭刻，
 *           而且带 m_UnlockInscription 指定的优先铭刻
 *
 * 两个必须知道的机制：
 *   1. GetWarData 只把 **PG 里的** 条目带进战斗，DN 里的不会。所以想重新刷已经解锁过的，
 *      必须把它从 DN 里挪出来——这个操作总是会做。
 *   2. GetWarData 还会按 `iRound < m_RoundLimit` 过滤。156 条里 119 条门槛是周目 1，
 *      37 条要周目 2 及以上，低周目下那 37 条根本不会进战斗。
 */
export function planUnlockDoc(
  root: PyDict,
  rules: {
    unlockProgress: Record<string, { type: number; target: number; rewardSid: number; roundLimit: number }>
    newUnlockProgress: Record<string, { itemType: number; target: number; item: number }>
  },
  opts: UnlockDocOptions,
): OpPlan {
  const writes: PlannedWrite[] = []
  const warnings: string[] = []
  const actions: Array<() => void> = []

  let armed = 0
  let instant = 0
  let filtered = 0
  const byType = new Map<number, number>()

  if (opts.legacy) {
    const node = getDict(root, ['图鉴', 'unlockprogress'], true)!
    const doneNode = node.get('DN')
    const doneCount = doneNode instanceof PyDict ? doneNode.size : 0

    const all = Object.entries(rules.unlockProgress)
    const targets = all.filter(([, r]) => {
      if (opts.maxRoundLimit > 0 && r.roundLimit > opts.maxRoundLimit) return false
      return true
    })
    filtered = all.length - targets.length
    armed = targets.length
    for (const [, r] of targets) {
      byType.set(r.type, (byType.get(r.type) ?? 0) + 1)
      if (r.target <= 1) instant++
    }
    const typeText = [...byType]
      .map(([t, n]) => `${t === 1 ? '武器' : '秘卷'} ${n}`)
      .join(' / ')

    writes.push({
      path: '图鉴.unlockprogress.PG',
      desc: `进度写成「目标值 − 1」（${typeText}）`,
      count: armed,
    })
    writes.push({
      path: '图鉴.unlockprogress.DN',
      desc: '清空已完成记录 —— 必须做，否则 GetWarData 不会把它们带进战斗',
      count: doneCount,
    })

    actions.push(() => {
      const pg = ensureChild(node, 'PG')
      ensureChild(node, 'DN').clear()
      for (const [sid, r] of targets) {
        pg.set(Number(sid), Math.max(0, r.target - 1))
      }
    })
  }

  if (opts.modern) {
    const node = getDict(root, ['图鉴', 'newunlockprogress'], true)!
    const doneNode = node.get('DN')
    const doneCount = doneNode instanceof PyDict ? doneNode.size : 0
    const all = Object.entries(rules.newUnlockProgress)

    writes.push({
      path: '图鉴.newunlockprogress.PV',
      desc: '进度写成「目标值 − 1」（灵魂模组 / 表情）',
      count: all.length,
    })
    writes.push({ path: '图鉴.newunlockprogress.DN', desc: '清空已完成记录', count: doneCount })

    actions.push(() => {
      const pv = ensureChild(node, 'PV')
      ensureChild(node, 'DN').clear()
      for (const [sid, r] of all) {
        pv.set(Number(sid), Math.max(0, r.target - 1))
      }
    })
    warnings.push(
      '新系统给的是账号级解锁（灵魂模组、表情），不是局内掉落，所以它这边「差一步」只是省掉最后一次条件，没有捡东西的收益。',
    )
  }

  if (opts.clearHandbook) {
    const relic = getDict(root, ['图鉴', 'relic', 'I'])
    const weapon = getDict(root, ['图鉴', 'weapon', 'I'])
    const kmi = getDict(root, ['图鉴', 'unlockprogress', 'KMI'])
    writes.push({
      path: '图鉴.relic.I / 图鉴.weapon.I / 图鉴.unlockprogress.KMI',
      desc: '清空图鉴收集记录与累计击杀统计',
      count: (relic?.size ?? 0) + (weapon?.size ?? 0) + (kmi?.size ?? 0),
    })
    actions.push(() => {
      relic?.clear()
      weapon?.clear()
      kmi?.clear()
    })
    warnings.push(
      '清图鉴会把「已收集」记录抹掉，收集进度要重新攒。老版本连这个一起清，但既然 DN 已经清空，FixData 就没有条目可遍历，也就不会拿 KMI 把进度重算回去——所以这一步其实没必要。',
    )
  }

  if (!opts.legacy && !opts.modern) {
    warnings.push('两个系统都没勾，这次不会写任何进度。')
  }
  if (filtered) {
    warnings.push(
      `按周目门槛过滤掉了 ${filtered} 条（它们的 m_RoundLimit 高于所选周目）。GetWarData 会用 iRound < m_RoundLimit 把它们挡在战斗外，写了也白写。`,
    )
  }
  if (instant) {
    warnings.push(`其中 ${instant} 条的目标值本来就是 1，差一步等于 0，进去第一次触发就掉。`)
  }
  if (armed) {
    warnings.push(
      '解锁条件基本都是击杀特定怪物（156 条里 155 条是 UNLOCK_TRIGGER_KILL），得打到对应的怪才会触发。秘卷如果落在本局的 ForbidRelic 里会被跳过，这个只有开局才知道。',
    )
  }

  return {
    title: '一键秘卷档',
    summary: armed
      ? `${armed} 条解锁卡在差一步，进游戏边打边掉`
      : opts.modern
        ? '只处理新系统'
        : '没有可写的内容',
    writes,
    warnings,
    apply: () => actions.forEach((f) => f()),
  }
}
