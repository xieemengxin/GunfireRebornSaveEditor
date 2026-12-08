import { loadJson } from './loader'

/**
 * 从反编译的游戏代码里抽出来的权威数值，由 tools/extract_gamerules.py 生成。
 *
 * db 下的 JSON 是给客户端做展示用的，很多关键约束根本不在里面：
 *   - 强化模组改哪个属性、取值区间多少 → cl_perform/weaponenhance 里 p138xx.py 的 m_EnhanceAttr
 *   - 灵佑/秘券/天赋能到几级        → cl_platformdata/pc/<类别>/pXXXX.py 的 m_MaxLevel
 *   - 令牌词条的浮动区间            → cl_wardata/wm3001.py 的 CWandElement 配置
 *   - 属性倍率的基数与硬边界        → cl_object/baseattr.py
 * 所以这些一律以本文件为准。
 */

export interface EnhanceRule {
  name: string
  /** {属性名: [倍率下限, 倍率上限, 加值下限, 加值上限]} */
  attrs: Record<string, [number, number, number, number]>
  /** 排除的武器 CategoryLabel 标签 */
  excludeCategory: number[]
  /** 排除的武器 SID */
  excludeWeapon: number[]
  /** 限定的武器 CategoryLabel 标签 */
  limitCategory: number[]
}

export interface WandAbilityRule {
  name: string
  /** 1=负面 2=正面 3=专属 */
  abilityType: number
  baseValue: number
  /** 1 表示反向浮动（数值越低越好） */
  reverse: number
  /** 非空时该词条不参与浮动，且只有列出的品质可用 */
  qualityValue: Record<string, number>
}

export interface S7ModuleRule {
  name: string
  qualities: number[]
  pointMax: Record<string, number>
  defaultPoint: number
  equipNumMax: number
  thresholds: Record<string, Record<string, [number, number]>>
}

export interface S7CrystalRule {
  name: string
  maxPoint: number
  /** CreateCrystal 会检查 TP 必须在这里面，空数组表示这个符能压根造不出来 */
  canChoosePoint: number[]
  canRotate: boolean
  crystalType: number | string
}

export interface LevelSet {
  name: string
  /** 该条目实际存在的等级档；不在里面游戏会拒绝 */
  levels: number[]
}

export interface MonsterMeta {
  /** MONSTER_CLASSIFY_* 名称 -> 值 */
  classify: Record<string, number>
  /** WARRIOR_* / SIDE_TYPE_* / MONSTERAI_TYPE_* */
  flags: Record<string, number>
}

export interface AiRules {
  /** g_AITempParam：{AI类型: {参数档位: {参数名: 值}}} */
  tempParam: Record<string, Record<string, Record<string, any>>>
  /** 参数名 -> 中文名（来自 CAgent.m_ConfigKey 的反查） */
  label: Record<string, string>
  /** CAgent.m_DefaultConfig */
  default: Record<string, any>
  /** 这些参数填的是时间，agent 会再 Time2Frame 转成帧 */
  timeParam: string[]
  /** PARAM_LEVEL_* */
  paramLevel: Record<string, number>
  /** MONSTERAI_TYPE_* */
  method: Record<string, number>
}

export interface InscriptionRule {
  name: string
  /** 1 普通 / 2 稀有 / 3 双子 / 4 专属 */
  type: number
  /** 这些标签必须**全部**命中武器的 classifyTag */
  limitTag: number[]
  /** 非空时只能装在这些武器上 */
  limitWeapon: number[]
  /** 非空时武器至少要命中其中**一个**标签 */
  anyTag: number[]
  /** 命中任意一个就不能装 */
  excludeTag: number[]
  /** 已装的铭刻里有这些就不能装 */
  excludeInscription: number[]
  /** 这些武器不能装 */
  excludeWeapon: number[]
}

export interface WeaponRule {
  name: string
  /** EQUIP_* 掩码 */
  type: number
  /** 铭刻适配比对的就是它 */
  classifyTag: number[]
}

export interface UnlockProgressRule {
  /** 1 武器 / 2 秘卷（PROGRESSUNLOCK_*） */
  type: number
  /** m_TargetValue：进度到这个数就算完成 */
  target: number
  roundLimit: number
  rewardSid: number
  trigger: number
  monsterBase: number[]
}

export interface NewUnlockRule {
  item: number
  /** VIRTUAL_ITEM_* / REWARD_UNLOCK_*，118 表情、120 灵魂模组 */
  itemType: number
  target: number
  playMode: number[]
}

export interface GameRules {
  /** 老解锁系统（图鉴.unlockprogress）：秘卷 + 武器 */
  unlockProgress: Record<string, UnlockProgressRule>
  /** 新解锁系统（图鉴.newunlockprogress）：灵魂模组 + 表情 */
  newUnlockProgress: Record<string, NewUnlockRule>
  /** 335 条铭刻的完整限制规则，JSON 里只有其中 4 段 */
  inscription: Record<string, InscriptionRule>
  /** {类型: {铭刻SID: 权重}}，权重 0 的读档时会被拒收 */
  inscriptionLib: Record<string, Record<string, number>>
  /** {武器SID: 投放状态}，0 或缺失的武器进不了仓库 */
  weaponPut: Record<string, number>
  weapon: Record<string, WeaponRule>
  ai: AiRules
  monster: MonsterMeta
  /** 令牌本体的可用等级（m_LevelInfo 的键），多数是 1-3，初始令牌只有 1 */
  wand: Record<string, LevelSet>
  /** 魂玉的可用等级（m_ActionInfo 的键），逐个不同：只有 1、只有 2、只有 3、1-3 都有…… */
  wandComp: Record<string, LevelSet>
  enhance: Record<string, EnhanceRule>
  maxLevel: {
    talent: Record<string, number>
    relic: Record<string, number>
    benediction: Record<string, number>
    inscription: Record<string, number>
  }
  wandAbility: Record<string, WandAbilityRule>
  wandFloating: {
    normal: Record<string, [number, number]>
    reverse: Record<string, [number, number]>
    qualityWeight: Record<string, any>
  }
  dice: { tempPointRange: Record<string, Record<string, number[]>> }
  s7Module: Record<string, S7ModuleRule>
  s7Crystal: Record<string, S7CrystalRule>
  attrLimit: Record<string, [number, number]>
  misc: Record<string, any>
}

let cache: Promise<GameRules> | null = null

export function loadGameRules(): Promise<GameRules> {
  if (!cache) cache = loadJson<GameRules>('gamerules.json')
  return cache
}

// ───────────────────────────── 从规则派生出来的算法，全部照抄游戏实现

/**
 * 属性最终值：`iVal * (10000 + iMul) // 10000`（cl_object/baseattr.py）。
 * 所以 iMul 是**增量**万分比：0 = 不变，10000 = 翻倍，-10000 = 归零。
 */
export const ATTR_MUL_BASE = 10000

/** iMul 小于 -10000 会被游戏夹到 -10000，并且触发一条 err 告警 */
export const ATTR_MUL_MIN = -10000

export function mulToText(mul: number): string {
  if (mul === 0) return '不变'
  const times = (ATTR_MUL_BASE + mul) / ATTR_MUL_BASE
  const sign = mul > 0 ? '+' : ''
  return `${sign}${(mul / 100).toFixed(mul % 100 === 0 ? 0 : 2)}% (×${times.toFixed(2)})`
}

/**
 * 强化的倍率会被游戏取整到 100 的倍数：
 * `iMul = oGame.Random(...) + iMulMin; iMul = iMul // 100 * 100`
 * 注意 Python 的 // 是向下取整，负数要跟着走（-2050 -> -2100）。
 */
export function roundEnhanceMul(v: number): number {
  return Math.floor(v / 100) * 100
}

/** 某个强化模组在某个属性上的推荐值：直接取上限，等价于游戏的 iMaxAttr=1 */
export function enhanceMaxValues(rule: EnhanceRule) {
  const out: Record<string, { mul: number; add: number }> = {}
  for (const [attr, [, mulMax, , addMax]] of Object.entries(rule.attrs)) {
    out[attr] = { mul: mulMax, add: addMax }
  }
  return out
}

/** 强化能不能装在这把武器上（照 CheckValidItem 的 Limit/Exclude 规则） */
export function enhanceFitsWeapon(rule: EnhanceRule, weaponId: number, categoryLabel: number[]) {
  if (rule.excludeWeapon.includes(weaponId)) return false
  if (rule.limitCategory.length && !rule.limitCategory.some((t) => categoryLabel.includes(t))) {
    return false
  }
  if (rule.excludeCategory.some((t) => categoryLabel.includes(t))) return false
  return true
}

/** 令牌词条的合法品质。有固定品质表的只认表里的，其余认 1-4 */
export function wandQualitiesFor(rule: WandAbilityRule | undefined): number[] {
  if (rule && Object.keys(rule.qualityValue).length) {
    return Object.keys(rule.qualityValue).map(Number).sort((a, b) => a - b)
  }
  return [1, 2, 3, 4]
}

/**
 * 某品质下浮动范围的合法取值。游戏只在 [min, max] 里按 10 的步长随机，
 * 而且这个值在联机协议里只占 1 字节，超过 255 会溢出。
 */
export function wandFloatingOptions(
  rules: GameRules,
  quality: number,
  reverse: number,
): number[] {
  const table = reverse ? rules.wandFloating.reverse : rules.wandFloating.normal
  const range = table?.[String(quality)]
  if (!range) return [0]
  const [min, max] = range
  const out: number[] = []
  for (let v = min; v <= max; v += 10) out.push(v)
  return out
}

/** 词条最终值：baseValue * (100 + floating) / 100；有固定品质表的直接查表 */
export function wandFinalValue(rule: WandAbilityRule, quality: number, floating: number): number {
  const fixed = rule.qualityValue?.[String(quality)]
  if (fixed !== undefined) return fixed
  if (rule.abilityType === 1 || rule.abilityType === 3) return rule.baseValue
  return (rule.baseValue * (100 + floating)) / 100
}

/** 骰子在某周目下能出的品质 */
export function diceQualitiesForRound(rules: GameRules, round: number): number[] {
  const t = rules.dice.tempPointRange?.[String(round)]
  return t ? Object.keys(t).map(Number).sort((a, b) => a - b) : []
}

/** 骰子点数的全局取值范围，用来给"锚定点数"定界 */
export function dicePointBounds(rules: GameRules): [number, number] {
  let min = Infinity
  let max = -Infinity
  for (const byQuality of Object.values(rules.dice.tempPointRange ?? {})) {
    for (const pts of Object.values(byQuality)) {
      for (const p of pts) {
        if (p < min) min = p
        if (p > max) max = p
      }
    }
  }
  return Number.isFinite(min) ? [min, max] : [0, 0]
}

// ───────────────────────────── 怪物 FightType 解码

/** MONSTER_CLASSIFY_* 的中文名。原始枚举只有英文缩写，游戏内没有对应文案。 */
const CLASSIFY_LABEL: Record<string, string> = {
  BADGER: '獾类',
  SMANEAR: '小型近战',
  SMAFAR: '小型远程',
  MEDNEAR: '中型近战',
  MEDFAR: '中型远程',
  HEVNEAR: '重型近战',
  HEVFAR: '重型远程',
  THROW: '投掷',
  SNIPE: '狙击',
  MAGIC: '法术',
  FOOT: '步行',
  FLY: '飞行',
  BOSS: '首领',
  DART: '飞镖',
  BATTERY: '炮台',
  PETROCHEMICAL: '石化',
  BOXMONSTER: '宝箱怪',
  LARGESUMMON: '大型召唤',
  RIDE: '骑乘',
  CANNONFODDER: '炮灰',
  PART: '部件',
  DURABILITY: '耐久',
}

const CLASSIFY_MASK = 255

export interface MonsterKind {
  /** 普通 / 精英 / BOSS / 其他 */
  kind: string
  classify: number
  classifyKey: string
  classifyName: string
}

export function decodeFightType(rules: GameRules | null, fightType: number): MonsterKind {
  const f = rules?.monster?.flags ?? {}
  const ELITE = f.WARRIOR_ELITE ?? 134225920
  const BOSS = f.WARRIOR_BOSS ?? 134234112
  const NORMAL = f.WARRIOR_NORMAL ?? 134221824

  let kind = '其他'
  if ((fightType & BOSS) === BOSS) kind = 'BOSS'
  else if ((fightType & ELITE) === ELITE) kind = '精英'
  else if ((fightType & NORMAL) === NORMAL) kind = '普通'

  const classify = fightType & CLASSIFY_MASK
  let classifyKey = ''
  for (const [name, val] of Object.entries(rules?.monster?.classify ?? {})) {
    if (val === classify) {
      classifyKey = name
      break
    }
  }
  return {
    kind,
    classify,
    classifyKey,
    classifyName: CLASSIFY_LABEL[classifyKey] ?? (classifyKey || `分类${classify}`),
  }
}

// ───────────────────────────── 怪物 AI

/** AI 强度档位。名字是「距离档 × 强度档」两维合一。 */
export interface AiLevel {
  value: number
  key: string
  distance: string
  power: string
  label: string
}

const DIST_LABEL: Record<string, string> = { CLOSE: '近距离', MEDIUM: '中距离', FAR: '远距离' }
const POWER_LABEL: Record<string, string> = { LOW: '弱', HIGH: '强' }

/**
 * 能用的 AI 强度档。
 *
 * PARAM_LEVEL_CUSTOM(0) 和 PARAM_LEVEL_DEF(4) 不在 g_AITempParam 里，
 * 而 GetAIConfParam 对 HATESEARCH 是直接下标取值、不兜底，传进去会 KeyError，
 * 所以这里只列表里真实存在的那几档。
 */
export function aiLevels(rules: GameRules | null): AiLevel[] {
  const hate = rules?.ai?.tempParam?.['32'] ?? {}
  const byValue = new Map<number, string>()
  for (const [key, val] of Object.entries(rules?.ai?.paramLevel ?? {})) byValue.set(val, key)

  return Object.keys(hate)
    .map(Number)
    .sort((a, b) => a - b)
    .map((value) => {
      const key = byValue.get(value) ?? String(value)
      const [dist, power] = key.split('_')
      return {
        value,
        key,
        distance: DIST_LABEL[dist] ?? dist,
        power: POWER_LABEL[power] ?? power ?? '',
        label: `${DIST_LABEL[dist] ?? dist} · ${POWER_LABEL[power] ?? power ?? ''}`,
      }
    })
}

/** 行为位掩码的可选项 */
const METHOD_LABEL: Record<string, string> = {
  DEFAULT: '默认',
  GUERRILLA: '游击',
  AREAMOVE: '区域移动',
  GUARDIAN: '守卫',
  HIDE: '躲藏',
  FUZZY: '模糊攻击',
  HATESEARCH: '仇恨搜索',
  SURVIVORCATCH: '幸存者追击',
  SURVIVORAREAMOVE: '幸存者区域移动',
}

export function aiMethods(rules: GameRules | null) {
  return Object.entries(rules?.ai?.method ?? {})
    .filter(([, v]) => v > 0)
    .sort((a, b) => a[1] - b[1])
    .map(([key, value]) => ({ key, value, label: METHOD_LABEL[key] ?? key }))
}

/**
 * 按游戏的写法把最终 AI 配置算出来，用于 UI 预览。
 * 顺序必须和 Utils.buildMonsterAI 一致：默认表(可选) -> 仇恨搜索表 -> 覆盖项。
 */
export function resolveAiConfig(
  rules: GameRules | null,
  level: number,
  method: number,
  aggressive: boolean,
  override: Record<string, any> = {},
): Record<string, any> {
  const t = rules?.ai?.tempParam ?? {}
  const out: Record<string, any> = { AIParamLv: level, AIMethod: method }
  if (aggressive) Object.assign(out, t['0']?.[String(level)] ?? {})
  Object.assign(out, t['32']?.[String(level)] ?? {})
  Object.assign(out, override)
  return out
}

function isEmptyValue(v: any) {
  if (v === null || v === undefined) return true
  if (Array.isArray(v)) return v.length === 0
  if (typeof v === 'object') return Object.keys(v).length === 0
  return false
}

/**
 * 各档之间真正有差异的参数——用来告诉用户"调这个到底改了什么"。
 *
 * 会跳过那些"差异只是 [] 和 None"的项（SceneAttentionArea / ShowPosID 就是这样），
 * 两者都是空、行为没区别，标成"随档位变"只会误导。
 */
export function aiVaryingParams(rules: GameRules | null, aggressive: boolean): string[] {
  const t = rules?.ai?.tempParam ?? {}
  const tables = aggressive ? ['0', '32'] : ['32']
  const varying = new Set<string>()
  for (const tid of tables) {
    const byLevel = t[tid] ?? {}
    const levels = Object.keys(byLevel)
    if (levels.length < 2) continue
    const keys = new Set<string>()
    for (const lv of levels) for (const k of Object.keys(byLevel[lv] ?? {})) keys.add(k)
    for (const k of keys) {
      const values = levels.map((lv) => byLevel[lv]?.[k])
      const seen = new Set(values.map((v) => JSON.stringify(v)))
      if (seen.size < 2) continue
      if (values.every(isEmptyValue)) continue
      varying.add(k)
    }
  }
  return [...varying].sort()
}

// ───────────────────────────── 武器仓库的校验

/**
 * 铭刻能不能装在这把武器上。
 *
 * 完全照 cl_perform/inscription 的 CheckValidItemByWeapon +
 * CheckValidItemByInscription 来，一共六条：
 *   1. limitWeapon 非空 -> 武器 SID 必须在里面
 *   2. limitTag 里的标签必须**全部**命中（是 AND，不是 OR）
 *   3. excludeTag 命中任意一个就不行
 *   4. 武器 SID 在 excludeWeapon 里就不行
 *   5. anyTag 非空 -> 至少命中其中一个
 *   6. 已装的铭刻里出现 excludeInscription 里的就不行
 */
export function inscriptionFits(
  rule: InscriptionRule | undefined,
  weaponSid: number,
  classifyTag: number[],
  alreadyPicked: number[] = [],
): boolean {
  if (!rule) return false
  if (rule.limitWeapon.length && !rule.limitWeapon.includes(weaponSid)) return false
  for (const t of rule.limitTag) if (!classifyTag.includes(t)) return false
  for (const t of rule.excludeTag) if (classifyTag.includes(t)) return false
  if (rule.excludeWeapon.includes(weaponSid)) return false
  if (rule.anyTag.length && !rule.anyTag.some((t) => classifyTag.includes(t))) return false
  for (const sid of alreadyPicked) if (rule.excludeInscription.includes(sid)) return false
  return true
}

/** 铭刻在库里的权重。0 或缺失 = 不投放，读档时会被 CheckInscription 拒收 */
export function inscriptionWeight(rules: GameRules | null, sid: number): number {
  for (const byType of Object.values(rules?.inscriptionLib ?? {})) {
    const w = byType[String(sid)]
    if (w !== undefined) return w
  }
  return 0
}

export const INSCRIPTION_TYPE_LABEL: Record<number, string> = {
  1: '普通',
  2: '稀有',
  3: '双子',
  4: '专属',
}

export interface StoreIssue {
  level: 'error' | 'warn'
  message: string
}

export interface StoreWeapon {
  sid: number
  inscriptions: number[]
  /** {强化SID: {属性名: [倍率, 加值]}} */
  enhance: Record<string, Record<string, [number, number]>>
}

/**
 * 按游戏读档时的 CheckWeapon 校验一条仓库条目。
 *
 * 这些不是"建议"——游戏 LoadEquip 会真的把不合规的部分丢掉：
 * 武器不在投放池 -> 整条没了；铭刻超 6 个或双子/专属超标 -> 铭刻全清；
 * 强化数值越界 -> 那个强化被丢掉。
 */
export function validateStoreWeapon(rules: GameRules | null, w: StoreWeapon): StoreIssue[] {
  const out: StoreIssue[] = []
  if (!rules) return out

  const geminiMax = Number(rules.misc?.GEMINI_NUM ?? 1)
  const exclusiveMax = Number(rules.misc?.EXCLUSIVE_NUM ?? 3)
  const inscMax = Number(rules.misc?.MAX_INSCRIPTION_NUM ?? 6)
  const enhMax = Number(rules.misc?.MAX_ENHANCE_NUM ?? 1)
  const fundamental = Number(rules.misc?.EQUIP_TYPE_FUNDAMENTALWEAPON ?? 0)

  const weapon = rules.weapon?.[String(w.sid)]
  const tags = weapon?.classifyTag ?? []

  if (!w.sid) {
    out.push({ level: 'error', message: '没有选武器。' })
    return out
  }
  if (!rules.weaponPut?.[String(w.sid)]) {
    out.push({
      level: 'error',
      message: `武器 ${w.sid} 不在投放池里（g_WeaponPut 里是 0 或根本没有）。读档时 CheckWeapon 会把整条仓库记录丢掉。`,
    })
  }
  if (weapon && fundamental && weapon.type === fundamental) {
    out.push({ level: 'error', message: `${weapon.name} 是基础武器，仓库不收，整条会被丢掉。` })
  }

  // 铭刻
  if (w.inscriptions.length > inscMax) {
    out.push({
      level: 'error',
      message: `铭刻 ${w.inscriptions.length} 个超过上限 ${inscMax}，读档时整串铭刻会被清空。`,
    })
  }
  const accepted: number[] = []
  let gemini = 0
  let exclusive = 0
  for (const sid of w.inscriptions) {
    const r = rules.inscription?.[String(sid)]
    if (!r) {
      out.push({ level: 'error', message: `铭刻 ${sid} 不是有效的铭刻 perform，会被剔除。` })
      continue
    }
    if (!inscriptionWeight(rules, sid)) {
      out.push({
        level: 'error',
        message: `铭刻「${r.name}」(${sid}) 在铭刻库里权重是 0（不投放），读档时会被剔除。`,
      })
      continue
    }
    if (!inscriptionFits(r, w.sid, tags, accepted)) {
      out.push({
        level: 'error',
        message: `铭刻「${r.name}」(${sid}) 装不到这把武器上（限制/排斥不满足），读档时会被剔除。`,
      })
      continue
    }
    if (r.type === 3) gemini++
    if (r.type === 4) exclusive++
    accepted.push(sid)
  }
  if (gemini > geminiMax) {
    out.push({
      level: 'error',
      message: `双子铭刻 ${gemini} 个超过上限 ${geminiMax}（GEMINI_NUM），整串铭刻会被清空。`,
    })
  }
  if (exclusive > exclusiveMax) {
    out.push({
      level: 'error',
      message: `专属铭刻 ${exclusive} 个超过上限 ${exclusiveMax}（EXCLUSIVE_NUM），整串铭刻会被清空。`,
    })
  }

  // 强化
  const enhEntries = Object.entries(w.enhance)
  if (enhEntries.length > enhMax) {
    out.push({
      level: 'error',
      message: `强化 ${enhEntries.length} 个超过上限 ${enhMax}，读档时会被全部丢掉。`,
    })
  }
  for (const [esid, attrs] of enhEntries) {
    const er = rules.enhance?.[esid]
    if (!er) {
      out.push({ level: 'error', message: `强化 ${esid} 不是有效的强化模组，会被丢掉。` })
      continue
    }
    for (const [attr, val] of Object.entries(attrs)) {
      const range = er.attrs[attr]
      if (!range) {
        out.push({
          level: 'error',
          message: `强化「${er.name}」没有属性 ${attr}，整个强化会被丢掉。可用：${Object.keys(er.attrs).join(' / ')}。`,
        })
        continue
      }
      const [mulMin, mulMax, addMin, addMax] = range
      const [mul, add] = val
      if (mul < mulMin || mul > mulMax || add < addMin || add > addMax) {
        out.push({
          level: 'error',
          message: `强化「${er.name}」的 ${attr} = (${mul}, ${add}) 越界，游戏要求倍率 [${mulMin}, ${mulMax}]、加值 [${addMin}, ${addMax}]。CheckEnhance 会把这个强化丢掉。`,
        })
      } else if (mul % 100 !== 0 && mulMin !== mulMax) {
        out.push({
          level: 'warn',
          message: `强化「${er.name}」的 ${attr} 倍率 ${mul} 不是 100 的倍数，游戏自己掷出来的值会取整到百位。`,
        })
      }
    }
  }

  return out
}

// ───────────────────────────── 解锁进度

export const UNLOCK_TYPE_LABEL: Record<number, string> = {
  1: '武器',
  2: '秘卷',
}

/** VIRTUAL_ITEM_* / REWARD_UNLOCK_* 里新解锁系统会用到的那几个 */
export const REWARD_ITEM_LABEL: Record<number, string> = {
  109: '武器',
  110: '秘卷',
  111: '英雄',
  116: '头像框',
  117: '头像',
  118: '表情',
  120: '灵魂模组',
  122: '武器皮肤',
  123: '候场动作',
}
