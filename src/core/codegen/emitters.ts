import { alignTrailingComments, pyDict, pyList, pyNum, pyStr, pyTuple } from './python'
import type { GeneratedScript, ScriptBlock } from './types'

type Issue = { level: 'error' | 'warn'; message: string }

function heroLine(heroId: number, issues: Issue[]): string {
  if (!Number.isFinite(heroId) || heroId <= 0) {
    issues.push({ level: 'error', message: '英雄 ID 未填写。游戏内 GM 面板可以读到，也可以用 ?heroId=xxx 传进本页面。' })
  }
  return `heroId = ${pyNum(heroId || 0)}`
}

function script(
  fileName: string,
  usedApis: string[],
  issues: Issue[],
  blocks: ScriptBlock[],
): GeneratedScript {
  return {
    fileName,
    usedApis,
    issues,
    blocks: blocks.map((b) => ({
      ...b,
      // Every card can be copied and run on its own, so every block imports
      // its dependency instead of relying on a name left in shared globals.
      code: alignTrailingComments(`from Utils import Utils\n\n${b.code.trimEnd()}`),
    })),
  }
}

// ────────────────────────────────────────────────────────── 武器

/** 一条强化属性的取值 + 它在游戏里的合法区间（来自 m_EnhanceAttr） */
export interface EnhanceAttrValue {
  attr: string
  mul: number
  add: number
  /** [倍率下限, 倍率上限, 加值下限, 加值上限] */
  range: [number, number, number, number]
}

export type EnhanceMode = 'fixed' | 'random' | 'none'

export interface WeaponEnhance {
  id: number
  name: string
  entries: EnhanceAttrValue[]
}

export interface WeaponConfig {
  heroId: number
  weaponSID: number
  weaponName: string
  grade: number
  inscriptions: Array<{ id: number; name: string }>
  enhanceMode: EnhanceMode
  enhance: WeaponEnhance | null
  /** MAX_INSCRIPTION_NUM，来自 cominscription.py */
  maxInscription: number
}

export function emitWeapon(cfg: WeaponConfig): GeneratedScript {
  const issues: Issue[] = []
  const apis = ['Utils.addWeapon']
  const lines: string[] = [heroLine(cfg.heroId, issues), '']

  if (!cfg.weaponSID) issues.push({ level: 'error', message: '没有选择武器。' })
  if (cfg.grade < 1) issues.push({ level: 'warn', message: '武器等级小于 1，游戏里可能显示异常。' })
  if (cfg.inscriptions.length > cfg.maxInscription) {
    issues.push({
      level: 'warn',
      message: `选了 ${cfg.inscriptions.length} 条铭刻，游戏只有 ${cfg.maxInscription} 个铭刻位（MAX_INSCRIPTION_NUM），多出的不会生效。`,
    })
  }

  lines.push(`iSID = ${pyNum(cfg.weaponSID)} # ${cfg.weaponName || '武器 SID'}`)
  lines.push(`iGrade = ${pyNum(cfg.grade)} # 武器等级`)
  lines.push('')

  if (cfg.inscriptions.length) {
    lines.push(`# 铭刻（最多 ${cfg.maxInscription} 个位置，顺序即装配顺序）`)
    for (const i of cfg.inscriptions) lines.push(`#   ${i.id} ${i.name}`)
    lines.push('# 没填满的位置会被 AddInscription 用随机铭刻补齐')
  }
  lines.push(`inscriptionList = ${pyList(cfg.inscriptions.map((i) => pyNum(i.id)))}`)
  lines.push('')

  const e = cfg.enhance
  if (cfg.enhanceMode === 'fixed' && e) {
    for (const it of e.entries) {
      const [mulMin, mulMax, addMin, addMax] = it.range
      const hasMul = mulMin !== mulMax || mulMin !== 0
      const hasAdd = addMin !== addMax || addMin !== 0
      if (hasMul && (it.mul < mulMin || it.mul > mulMax)) {
        issues.push({
          level: 'warn',
          message: `${e.name} 的 ${it.attr} 倍率 ${it.mul} 超出游戏区间 [${mulMin}, ${mulMax}]，掉落出来的不会有这个值。`,
        })
      }
      if (hasAdd && (it.add < addMin || it.add > addMax)) {
        issues.push({
          level: 'warn',
          message: `${e.name} 的 ${it.attr} 加值 ${it.add} 超出游戏区间 [${addMin}, ${addMax}]。`,
        })
      }
      if (!hasMul && it.mul !== 0) {
        issues.push({
          level: 'warn',
          message: `${e.name} 的 ${it.attr} 只吃加值（游戏区间是 ${mulMin}/${mulMax}），倍率填了也白填，应该填在加值那一栏。`,
        })
      }
      if (!hasAdd && it.add !== 0) {
        issues.push({
          level: 'warn',
          message: `${e.name} 的 ${it.attr} 只吃倍率，加值填了也白填。`,
        })
      }
      if (it.mul % 100 !== 0) {
        issues.push({
          level: 'warn',
          message: `${e.name} 的 ${it.attr} 倍率 ${it.mul} 不是 100 的倍数；游戏自己掷出来的值会被 // 100 * 100 取整。`,
        })
      }
    }

    lines.push(`# 强化模组：${e.name}`)
    lines.push(`# 属性区间来自 cl_perform/weaponenhance 的 m_EnhanceAttr：`)
    for (const it of e.entries) {
      const [a, b, c, d] = it.range
      lines.push(`#   ${it.attr}  倍率 [${a}, ${b}]  加值 [${c}, ${d}]`)
    }
    lines.push('# 倍率是增量万分比：3000 = 该属性 +30%；加值是直接加的绝对值')
    const attrDict = pyDict(
      e.entries.map((it) => [pyStr(it.attr), pyTuple([pyNum(it.mul), pyNum(it.add)])] as [string, string]),
    )
    lines.push(`m_Enhance = ${pyDict([[pyNum(e.id), attrDict]])}`)
    lines.push('')
    lines.push('oItem = Utils.addWeapon(heroId, iSID, iGrade, inscriptionList, m_Enhance)')
    lines.push('')
    lines.push('# Utils.addWeapon 内部的 AddEnhance(1) 在 m_Enhance 已经有一项时是空转')
    lines.push('#   iNum = min(1, MAX_ENHANCE_NUM - len(m_Enhance)) = min(1, 1-1) = 0')
    lines.push('# 结果是强化只存进了数据、没走 AttrChange，属性本局不生效（重新读档才会）。')
    lines.push('# 所以这里显式补一次 _ApplyEnhance，它才是真正应用属性的那条路径。')
    lines.push("oEnhanceCom = oItem.GetComponent('Enhance')")
    lines.push('for iEnhanceSID in list(m_Enhance):')
    lines.push('    oEnhanceCom._ApplyEnhance(iEnhanceSID)')
    lines.push("oItem.GS2CItemPropChange('Enhance', oEnhanceCom.GetAllEnhance())")
    apis.push('CEnhanceComponent._ApplyEnhance')
  } else if (cfg.enhanceMode === 'random') {
    lines.push('# 传空 dict：AddEnhance(1) 会按权重随机抽一个能装在这把武器上的强化模组')
    lines.push('m_Enhance = {}')
    lines.push('oItem = Utils.addWeapon(heroId, iSID, iGrade, inscriptionList, m_Enhance)')
  } else {
    lines.push('# 不要强化。注意不能传 None——Utils.addWeapon 会对它调 len()，直接 TypeError。')
    lines.push('# 只能先让它随机装一个，再摘掉。')
    lines.push('oItem = Utils.addWeapon(heroId, iSID, iGrade, inscriptionList, {})')
    lines.push("oItem.GetComponent('Enhance').RemoveEnhance(1)")
    apis.push('CEnhanceComponent.RemoveEnhance')
  }

  return script(`weapon_${cfg.weaponSID}`, apis, issues, [
    { title: '添加武器', code: lines.join('\n') },
  ])
}

// ────────────────────────────────────────────────────────── 天赋

export interface TalentConfig {
  heroId: number
  talents: Array<{ id: number; name: string; level: number; maxLevel: number }>
}

export function emitTalent(cfg: TalentConfig): GeneratedScript {
  const issues: Issue[] = []
  if (!cfg.talents.length) issues.push({ level: 'error', message: '没有选择天赋。' })

  for (const t of cfg.talents) {
    if (t.level < 1 || t.level > t.maxLevel) {
      issues.push({
        level: 'warn',
        message: `天赋「${t.name}」的等级上限是 ${t.maxLevel}，填 ${t.level} 会被游戏打一条 err 日志并夹回 ${t.maxLevel}；如果这个天赋已经在身上，SetLevel 会直接放弃，等级根本不变。`,
      })
    }
  }

  const byLevel = new Map<number, Array<{ id: number; name: string }>>()
  for (const t of cfg.talents) {
    if (!byLevel.has(t.level)) byLevel.set(t.level, [])
    byLevel.get(t.level)!.push(t)
  }

  const lines: string[] = [heroLine(cfg.heroId, issues), '']
  lines.push('# Utils.addTalents(heroId, 等级, [天赋SID...]) 一次只能用一个等级，所以按等级分了组。')
  lines.push('# 等级上限来自各天赋 perform 类的 m_MaxLevel（多数是 3，少数是 1）。')
  for (const [level, list] of [...byLevel.entries()].sort((a, b) => a[0] - b[0])) {
    lines.push('')
    lines.push(`# 等级 ${level}`)
    for (const t of list) lines.push(`#   ${t.id} ${t.name}`)
    lines.push(`Utils.addTalents(heroId, ${pyNum(level)}, ${pyList(list.map((t) => pyNum(t.id)))})`)
  }

  return script('talent', ['Utils.addTalents'], issues, [
    { title: '添加天赋', code: lines.join('\n') },
  ])
}

// ────────────────────────────────────────────────────────── 秘券

export interface RelicConfig {
  heroId: number
  relics: Array<{ id: number; name: string; level: number; maxLevel: number }>
}

export function emitRelic(cfg: RelicConfig): GeneratedScript {
  const issues: Issue[] = []
  if (!cfg.relics.length) issues.push({ level: 'error', message: '没有选择秘券。' })

  for (const r of cfg.relics) {
    if (r.level > r.maxLevel) {
      issues.push({
        level: 'warn',
        message: `秘券「${r.name}」只有 ${r.maxLevel} 级（m_MaxLevel），填 ${r.level} 会被夹回去。`,
      })
    }
  }

  const byLevel = new Map<number, Array<{ id: number; name: string }>>()
  for (const r of cfg.relics) {
    const lv = Math.min(r.level, r.maxLevel)
    if (!byLevel.has(lv)) byLevel.set(lv, [])
    byLevel.get(lv)!.push(r)
  }

  const lines: string[] = [heroLine(cfg.heroId, issues), '']
  lines.push('# 1 = 普通效果，2 = 强化效果。但不是所有秘券都有 2 级——')
  lines.push('# 242 个秘券里有 36 个 m_MaxLevel 就是 1，给它们填 2 是无效的。')
  for (const [level, list] of [...byLevel.entries()].sort((a, b) => a[0] - b[0])) {
    lines.push('')
    lines.push(`# 等级 ${level}`)
    for (const r of list) lines.push(`#   ${r.id} ${r.name}`)
    lines.push(`Utils.addRelics(heroId, ${pyList(list.map((r) => pyNum(r.id)))}, ${pyNum(level)})`)
  }

  return script('relic', ['Utils.addRelics'], issues, [
    { title: '添加秘券', code: lines.join('\n') },
  ])
}

// ────────────────────────────────────────────────────────── 灵佑

export interface BenedictionConfig {
  heroId: number
  items: Array<{ id: number; name: string; level: number; maxLevel: number }>
}

export function emitBenediction(cfg: BenedictionConfig): GeneratedScript {
  const issues: Issue[] = []
  if (!cfg.items.length) issues.push({ level: 'error', message: '没有选择灵佑。' })

  for (const b of cfg.items) {
    if (b.level > b.maxLevel) {
      issues.push({
        level: 'warn',
        message: `灵佑「${b.name}」的 m_MaxLevel 是 ${b.maxLevel}，填 ${b.level} 只会触发一条 err 日志然后被夹回去。`,
      })
    }
  }

  const byLevel = new Map<number, Array<{ id: number; name: string }>>()
  for (const b of cfg.items) {
    const lv = Math.min(b.level, b.maxLevel)
    if (!byLevel.has(lv)) byLevel.set(lv, [])
    byLevel.get(lv)!.push(b)
  }

  const lines: string[] = [heroLine(cfg.heroId, issues), '']
  lines.push('# 全部 123 个灵佑的 m_MaxLevel 都是 1，所以等级只能填 1。')
  lines.push('# 老脚本里那个 benGrade = 99 是错的：首次添加会打 err 日志再夹到 1，')
  lines.push('# 如果这个灵佑已经在身上，SetLevel(99) 越界会直接 return，等级纹丝不动。')
  for (const [level, list] of [...byLevel.entries()].sort((a, b) => a[0] - b[0])) {
    lines.push('')
    for (const b of list) lines.push(`#   ${b.id} ${b.name}`)
    lines.push(
      `Utils.addBenedictions(heroId, ${pyList(list.map((b) => pyNum(b.id)))}, ${pyNum(level)})`,
    )
  }

  return script('benediction', ['Utils.addBenedictions'], issues, [
    { title: '添加灵佑', code: lines.join('\n') },
  ])
}

// ────────────────────────────────────────────────────────── 令牌（S5）

export interface WandAbilityPick {
  id: number
  name: string
  quality: number
  floating: number
  /** 该词条允许的品质；有固定品质表时只有表里的能用 */
  allowedQualities: number[]
  /** 该品质下浮动范围的合法取值（10 的倍数） */
  floatingOptions: number[]
  /** 有固定品质表的词条不参与浮动 */
  fixedValue: boolean
}

export interface WandConfig {
  heroId: number
  /** levels 来自 m_LevelInfo 的键 */
  wand: { id: number; name: string; level: number; levels: number[] } | null
  /** levels 来自 m_ActionInfo 的键；ValidAddComp 不认其他等级 */
  comps: Array<{ id: number; name: string; level: number; count: number; levels: number[] }>
  abilities: WandAbilityPick[]
  /** COMP_ONELEVEL_MAX */
  compMax: number
}

export function emitWand(cfg: WandConfig): GeneratedScript {
  const issues: Issue[] = []
  const blocks: ScriptBlock[] = []
  const apis = new Set<string>(['Utils.getMaster'])
  const head = [heroLine(cfg.heroId, issues), 'Master = Utils.getMaster(heroId)', ''].join('\n')

  if (cfg.wand) {
    if (cfg.wand.levels.length && !cfg.wand.levels.includes(cfg.wand.level)) {
      issues.push({
        level: 'error',
        message: `令牌「${cfg.wand.name}」只有 ${cfg.wand.levels.join(' / ')} 这几个等级（m_LevelInfo），填 ${cfg.wand.level} 加不上。`,
      })
    }
    apis.add('Master.m_WandCon.AddWand')
    blocks.push({
      title: '第一步 · 添加令牌',
      note: '令牌进背包后才能装魂玉和词条',
      code: [
        head,
        `wandId = ${pyNum(cfg.wand.id)} # ${cfg.wand.name}`,
        `wandLevel = ${pyNum(cfg.wand.level)} # 令牌等级`,
        `Master.m_WandCon.AddWand(wandId, wandLevel, 'GM')`,
      ].join('\n'),
    })
  }

  if (cfg.comps.length) {
    for (const c of cfg.comps) {
      if (!c.levels.length) {
        issues.push({ level: 'error', message: `魂玉「${c.name}」没有任何可用等级档，加不上。` })
      } else if (!c.levels.includes(c.level)) {
        issues.push({
          level: 'error',
          message: `魂玉「${c.name}」只有 ${c.levels.join(' / ')} 级（m_ActionInfo），填 ${c.level} 会让 ValidAddComp 返回 0。`,
        })
      }
      if (c.count > cfg.compMax) {
        issues.push({
          level: 'warn',
          message: `魂玉「${c.name}」单个等级最多持有 ${cfg.compMax} 个（COMP_ONELEVEL_MAX），超过的部分加不进去。`,
        })
      }
    }
    apis.add('Master.m_WandCon.AddBagComp')
    const body = cfg.comps
      .map(
        (c) =>
          `Master.m_WandCon.AddBagComp(${pyNum(c.id)}, ${pyNum(c.level)}, ${pyNum(c.count)}, 'GM') # ${c.name}`,
      )
      .join('\n')
    blocks.push({
      title: '第二步 · 添加魂玉',
      note: `参数依次是 魂玉SID、等级、数量；等级必须在该魂玉的 m_ActionInfo 里，单档上限 ${cfg.compMax}`,
      code: [head, body].join('\n'),
    })
  }

  if (cfg.abilities.length) {
    apis.add('Master.m_WandCon.AddWandAbility')
    for (const a of cfg.abilities) {
      if (!a.allowedQualities.includes(a.quality)) {
        issues.push({
          level: 'error',
          message: `词条「${a.name}」不接受品质 ${a.quality}。ValidAddWandAbility 会直接返回 0，这条加不上。可选品质：${a.allowedQualities.join(' / ')}。`,
        })
      }
      if (a.fixedValue) {
        if (a.floating !== 0) {
          issues.push({
            level: 'warn',
            message: `词条「${a.name}」有固定品质数值表，不参与浮动，浮动值填了也不生效（会被存下来但 Enable 时走的是查表）。`,
          })
        }
      } else if (!a.floatingOptions.includes(a.floating)) {
        const lo = a.floatingOptions[0]
        const hi = a.floatingOptions[a.floatingOptions.length - 1]
        issues.push({
          level: 'warn',
          message: `词条「${a.name}」在品质 ${a.quality} 下的浮动范围是 ${lo}~${hi}（步长 10），填 ${a.floating} 不是游戏能掷出来的值。`,
        })
      }
      if (a.floating > 255 || a.floating < 0) {
        issues.push({
          level: 'error',
          message: `浮动值 ${a.floating} 超出 0-255。联机同步时 PacketAddI(iFloatingRange, 1) 只写 1 个字节，会溢出。`,
        })
      }
    }

    const body = [
      'iWand = Master.m_WandCon.m_CurWand # 当前手持的令牌',
      '',
      '# AddWandAbility 的参数是 (令牌, 词条SID, 品质, 浮动值, 来源)，品质和浮动是逐条独立的。',
      '# 词条最终值 = m_BaseValue * (100 + 浮动值) / 100。',
      ...cfg.abilities.map((a) => {
        const note = a.fixedValue ? `${a.name}（固定品质表，浮动无效）` : a.name
        return `Master.m_WandCon.AddWandAbility(iWand, ${pyNum(a.id)}, ${pyNum(a.quality)}, ${pyNum(a.floating)}, 'GM') # ${note}`
      }),
    ].join('\n')
    blocks.push({
      title: '第三步 · 添加令牌词条',
      note: '令牌必须是传说品质且拿在手上，否则 ValidAddWandAbility 直接返回 0',
      code: [head, body].join('\n'),
    })
  }

  if (!blocks.length) issues.push({ level: 'error', message: '令牌、魂玉、词条都没有配置。' })
  return script('wand', [...apis], issues, blocks)
}

// ────────────────────────────────────────────────────────── 骰子（S6）

export interface DiceConfig {
  heroId: number
  dice: Array<{ id: number; name: string; quality: number; qualities: number[] }>
  anchorPoints: number | null
  energy: number | null
  /** 骰子点数的全局取值范围，来自 CDiceElement 的 TempPointRange */
  pointBounds: [number, number]
}

export function emitDice(cfg: DiceConfig): GeneratedScript {
  const issues: Issue[] = []
  const apis: string[] = []
  const lines: string[] = [heroLine(cfg.heroId, issues), '']

  for (const d of cfg.dice) {
    if (d.qualities.length && !d.qualities.includes(d.quality)) {
      issues.push({
        level: 'warn',
        message: `骰面「${d.name}」没有品质 ${d.quality} 的配置（可用：${d.qualities.join(' / ')}）。`,
      })
    }
  }
  if (cfg.anchorPoints !== null) {
    const [lo, hi] = cfg.pointBounds
    if (cfg.anchorPoints < 0 || cfg.anchorPoints > hi) {
      issues.push({
        level: 'warn',
        message: `锚定点数是骰子的"点数总和"，游戏里的取值范围是 ${lo}~${hi}（按周目和品质分档），填 ${cfg.anchorPoints} 超出了。`,
      })
    }
  }

  if (cfg.dice.length) {
    apis.push('Utils.AddDice')
    lines.push('# 加骰子：参数是 骰面SID 和 品质')
    for (const d of cfg.dice) {
      lines.push(`Utils.AddDice(heroId, ${pyNum(d.id)}, ${pyNum(d.quality)}) # ${d.name}`)
    }
    lines.push('')
  }
  if (cfg.anchorPoints !== null) {
    apis.push('Utils.SetDiceAnchorPoints')
    lines.push(
      `Utils.SetDiceAnchorPoints(heroId, ${pyNum(cfg.anchorPoints)}) # 锚定点数，roll 的下限是 max(锚定, 上次生效点数) + 1`,
    )
  }
  if (cfg.energy !== null) {
    apis.push('Utils.SetDiceEnergy')
    lines.push(`Utils.SetDiceEnergy(heroId, ${pyNum(cfg.energy)}) # 骰子货币`)
  }
  if (!apis.length) issues.push({ level: 'error', message: '没有配置任何骰子操作。' })

  return script('dice', apis, issues, [{ title: '骰子配置', code: lines.join('\n') }])
}

// ────────────────────────────────────────────────────────── 符石 / 符能（S7）

export interface S7ModulePick {
  id: number
  name: string
  quality: number
  startPoint: number
  /** m_QualityConfig 的键；不在里面 CreateModule 直接返回 None */
  qualities: number[]
  /** m_PointMax[quality]，这个品质下点数的有效上限 */
  pointMax: number
  defaultPoint: number
}

export interface S7CrystalPick {
  id: number
  name: string
  totalPoint: number
  /** m_CanChoosePoint 的键；不在里面 CreateCrystal 直接返回 None */
  canChoosePoint: number[]
  maxPoint: number
  breakLimit: boolean
  targetMaxPoint: number
}

export interface S7Config {
  heroId: number
  modules: S7ModulePick[]
  crystals: S7CrystalPick[]
}

export function emitS7(cfg: S7Config): GeneratedScript {
  const issues: Issue[] = []
  const apis: string[] = []
  const lines: string[] = [heroLine(cfg.heroId, issues), '']

  for (const m of cfg.modules) {
    if (!m.qualities.includes(m.quality)) {
      issues.push({
        level: 'error',
        message: `符石「${m.name}」没有品质 ${m.quality} 的配置，CreateModule 会返回 None。可用品质：${m.qualities.join(' / ') || '无'}。`,
      })
    }
    if (m.pointMax && m.startPoint > m.pointMax) {
      issues.push({
        level: 'warn',
        message: `符石「${m.name}」在品质 ${m.quality} 下的点数上限是 ${m.pointMax}（m_PointMax），填 ${m.startPoint} 多出来的部分不会解锁更多词条。`,
      })
    }
    if (m.startPoint < 0) {
      issues.push({ level: 'error', message: `符石「${m.name}」的点数不能是负数。` })
    }
  }
  for (const c of cfg.crystals) {
    if (!c.canChoosePoint.length) {
      issues.push({
        level: 'error',
        message: `符能「${c.name}」的 m_CanChoosePoint 是空的，CreateCrystal 对它永远返回 None，GM 造不出来。`,
      })
    } else if (!c.canChoosePoint.includes(c.totalPoint)) {
      const lo = c.canChoosePoint[0]
      const hi = c.canChoosePoint[c.canChoosePoint.length - 1]
      issues.push({
        level: 'error',
        message: `符能「${c.name}」的总点数只能取 ${lo}~${hi} 里的值，填 ${c.totalPoint} 会让 CreateCrystal 返回 None。`,
      })
    }
  }

  if (cfg.modules.length) {
    apis.push('Utils.AddS7Module')
    lines.push('# 符石：SID / 品质 / 点数')
    lines.push('# 品质必须是该符石 m_QualityConfig 里的键，否则 CreateModule 返回 None。')
    lines.push('# 点数存进 SP，实际生效点数 = SP + DP(m_DefaultPoint)，各品质的上限见 m_PointMax。')
    for (const m of cfg.modules) {
      const cap = m.pointMax ? `，上限 ${m.pointMax}` : ''
      const dp = m.defaultPoint ? `，自带 ${m.defaultPoint} 点` : ''
      lines.push(
        `Utils.AddS7Module(heroId, ${pyNum(m.id)}, ${pyNum(m.quality)}, ${pyNum(m.startPoint)}) # ${m.name}${cap}${dp}`,
      )
    }
    lines.push('')
  }
  if (cfg.crystals.length) {
    apis.push('Utils.AddS7Crystal')
    lines.push('# 符能：SID / 总点数 / 是否突破上限 / 突破后的上限')
    lines.push('# 总点数必须落在该符能的 m_CanChoosePoint 里，逐个符能都不一样。')
    for (const c of cfg.crystals) {
      const lo = c.canChoosePoint[0]
      const hi = c.canChoosePoint[c.canChoosePoint.length - 1]
      const note = c.canChoosePoint.length ? `可选 ${lo}~${hi}` : '不可创建'
      lines.push(
        `Utils.AddS7Crystal(heroId, ${pyNum(c.id)}, ${pyNum(c.totalPoint)}, ${c.breakLimit ? 'True' : 'False'}, ${pyNum(c.targetMaxPoint)}) # ${c.name}（${note}）`,
      )
    }
  }
  if (!apis.length) issues.push({ level: 'error', message: '没有配置符石或符能。' })

  return script('season7', apis, issues, [{ title: 'S7 符石 / 符能', code: lines.join('\n') }])
}

// ────────────────────────────────────────────────────────── 属性

export interface AttributeEntry {
  attr: string
  label: string
  mul: number
  add: number
  /** g_LimitInfo 里的硬边界，没有就是 null */
  limit: [number, number] | null
}

export interface AttributeConfig {
  heroId: number
  hero: AttributeEntry[]
  weapon: AttributeEntry[]
}

export function emitAttribute(cfg: AttributeConfig): GeneratedScript {
  const issues: Issue[] = []
  const apis: string[] = []
  const lines: string[] = [heroLine(cfg.heroId, issues), '']

  for (const a of [...cfg.hero, ...cfg.weapon]) {
    if (a.mul < -10000) {
      issues.push({
        level: 'error',
        message: `${a.label} 的倍率 ${a.mul} 小于 -10000。游戏会发一条 err 告警并把它夹到 -10000（也就是把这一项归零）。`,
      })
    }
    if (a.limit && a.add > 0 && a.add > a.limit[1]) {
      issues.push({
        level: 'warn',
        message: `${a.label} 的加值 ${a.add} 超过了 g_LimitInfo 给 ${a.attr} 的上限 ${a.limit[1]}，最终值会被夹回去。`,
      })
    }
  }

  lines.push('# AttrChange(属性名, 倍率, 加值, 来源)')
  lines.push('# 最终值 = 基础值 * (10000 + 倍率) // 10000 + 加值   （cl_object/baseattr.py）')
  lines.push('# 所以倍率是**增量**万分比，不是乘数本身：')
  lines.push('#     0 = 不变     3000 = +30%     10000 = 翻倍     90000 = 十倍')
  lines.push('#     -10000 = 归零，比这更小会被游戏夹住并告警')
  lines.push('')

  if (cfg.hero.length) {
    apis.push('Utils.setHeroAttr')
    lines.push('# 角色属性')
    for (const a of cfg.hero) {
      const lim = a.limit ? `，硬上限 ${a.limit[1]}` : ''
      lines.push(
        `Utils.setHeroAttr(heroId, ${pyStr(a.attr)}, ${pyNum(a.mul)}, ${pyNum(a.add)}) # ${a.label}${lim}`,
      )
    }
    lines.push('')
  }
  if (cfg.weapon.length) {
    apis.push('Utils.setHoldWeaponAttr')
    lines.push('# 手持武器属性（作用于当前拿着的那把）')
    for (const a of cfg.weapon) {
      const lim = a.limit ? `，硬上限 ${a.limit[1]}` : ''
      lines.push(
        `Utils.setHoldWeaponAttr(heroId, ${pyStr(a.attr)}, ${pyNum(a.mul)}, ${pyNum(a.add)}) # ${a.label}${lim}`,
      )
    }
  }
  if (!apis.length) issues.push({ level: 'error', message: '没有配置任何属性修改。' })

  return script('attribute', apis, issues, [{ title: '属性修改', code: lines.join('\n') }])
}

// ────────────────────────────────────────────────────────── NPC

export interface NpcConfig {
  heroId: number
  npcs: Array<{ id: number; name: string; autoAction: boolean; count: number }>
}

export function emitNpc(cfg: NpcConfig): GeneratedScript {
  const issues: Issue[] = []
  if (!cfg.npcs.length) issues.push({ level: 'error', message: '没有选择要生成的 NPC。' })
  const lines: string[] = [heroLine(cfg.heroId, issues), '']
  lines.push('# 在玩家正前方 3 米处生成，落点会先用 Scene_GetSpace 校正到可站立的位置')
  lines.push('# iAutoAction=1 时生成后立刻触发它自己的 m_ActionFunc')
  lines.push('')
  for (const n of cfg.npcs) {
    const call = `Utils.CloneNpc(heroId, ${pyNum(n.id)}, ${n.autoAction ? 1 : 0})`
    if (n.count > 1) {
      lines.push(`for _ in range(${pyNum(n.count)}): # ${n.name} x${n.count}`)
      lines.push(`    ${call}`)
    } else {
      lines.push(`${call} # ${n.name}`)
    }
  }
  return script('npc', ['Utils.CloneNpc'], issues, [{ title: '生成 NPC', code: lines.join('\n') }])
}

// ────────────────────────────────────────────────────────── 杂项工具

export interface ToolsConfig {
  heroId: number
  relife: boolean
  gsCash: number | null
  warCash: number | null
  relicRollNum: number | null
  warNum: number | null
  round: number | null
  cycle: number | null
  roundMax: number
  cycleMax: number
  /** MAX_CYCLE：{周目: 该周目下的轮回上限}。周目 1/2 是 0，只有噩梦才能开轮回 */
  cycleByRound: Record<string, number>
}

const ROUND_LABEL: Record<number, string> = { 1: '普通', 2: '精英', 3: '噩梦' }

export function emitTools(cfg: ToolsConfig): GeneratedScript {
  const issues: Issue[] = []
  const apis: string[] = []
  const lines: string[] = [heroLine(cfg.heroId, issues), '']

  if (cfg.round !== null && (cfg.round < 1 || cfg.round > cfg.roundMax)) {
    issues.push({
      level: 'error',
      message: `周目只能是 1~${cfg.roundMax}（ROUND_MAX），分别对应 普通 / 精英 / 噩梦。轮回难度是另一个字段 m_Cycle。`,
    })
  }
  if (cfg.cycle !== null && (cfg.cycle < 0 || cfg.cycle > cfg.cycleMax)) {
    issues.push({ level: 'error', message: `轮回只能是 0~${cfg.cycleMax}（CYCLE_MAX）。` })
  }
  if (cfg.cycle !== null && cfg.cycle > 0) {
    // MAX_CYCLE = {1: 0, 2: 0, 3: CYCLE_MAX}：普通和精英周目下轮回上限就是 0
    const r = cfg.round ?? 1
    const cap = cfg.cycleByRound?.[String(r)] ?? 0
    if (cap <= 0) {
      issues.push({
        level: 'warn',
        message: `轮回只在噩梦周目（3）下才有意义。MAX_CYCLE 里周目 ${r} 的轮回上限是 0，${cfg.round === null ? '而且这次脚本没设周目' : ''}这样设出来游戏里未必认。`,
      })
    } else if (cfg.cycle > cap) {
      issues.push({
        level: 'error',
        message: `周目 ${r} 下的轮回上限是 ${cap}（MAX_CYCLE），填 ${cfg.cycle} 超出了。`,
      })
    }
  }

  if (cfg.relife) {
    apis.push('Utils.relife')
    lines.push('Utils.relife(heroId) # 原地复活')
  }
  if (cfg.gsCash !== null) {
    apis.push('Utils.addGSCash')
    lines.push(`Utils.addGSCash(heroId, ${pyNum(cfg.gsCash)}) # 精魄（局外货币）`)
  }
  if (cfg.warCash !== null) {
    apis.push('Utils.addWarCash')
    lines.push(`Utils.addWarCash(heroId, ${pyNum(cfg.warCash)}) # 铜币（局内货币）`)
  }
  if (cfg.relicRollNum !== null) {
    apis.push('Utils.AddMaxRelicRollNum')
    lines.push(`Utils.AddMaxRelicRollNum(heroId, ${pyNum(cfg.relicRollNum)}) # 秘券刷新次数上限`)
  }
  if (cfg.warNum !== null) {
    apis.push('Utils.setWarNum')
    lines.push(`Utils.setWarNum(${pyNum(cfg.warNum)}) # 战场人数，影响怪物数量、血量和掉落`)
  }
  if (cfg.round !== null) {
    apis.push('Utils.setRound')
    const label = ROUND_LABEL[cfg.round] ?? '越界'
    lines.push(`Utils.setRound(${pyNum(cfg.round)}) # 周目：1 普通 / 2 精英 / 3 噩梦 —— 当前选的是${label}`)
  }
  if (cfg.cycle !== null) {
    apis.push('Utils.setCycle')
    lines.push(
      `Utils.setCycle(${pyNum(cfg.cycle)}) # 轮回难度。MAX_CYCLE 只在噩梦周目(3)下给到 ${cfg.cycleMax}，周目 1/2 是 0`,
    )
  }
  if (!apis.length) issues.push({ level: 'error', message: '没有勾选任何操作。' })

  return script('tools', apis, issues, [{ title: '实用工具', code: lines.join('\n') }])
}

// ────────────────────────────────────────────────────────── 刷怪

export interface SpawnPick {
  id: number
  name: string
  /** 怪物所属战场（怪物.json 的顶层键），跨战场刷不出来 */
  battlefield: string
  classifyName: string
  /** 普通 / 精英 / BOSS */
  kind: string
  count: number
  grade: number
  radius: number
  /** AIParamLv；null 表示跟随全局设置 */
  aiLevel: number | null
}

export interface SpawnAiConfig {
  /** AIParamLv，就是「AI 强度」。只有 1/2/3/5/6/7 在 g_AITempParam 里 */
  level: number
  /** AIMethod 位掩码 */
  method: number
  /** 再叠一层 MONSTERAI_TYPE_DEFAULT 的参数表（游击/走位会明显更活跃） */
  aggressive: boolean
  /** 逐参数覆盖 */
  override: Record<string, number>
  /** 档位的可读名，只用于生成注释 */
  levelLabels: Record<string, string>
  /** 时间类参数（会被 Time2Frame 转帧），用于生成注释 */
  timeParams: string[]
}

export interface SpawnConfig {
  heroId: number
  monsters: SpawnPick[]
  /** 先清场再刷 */
  clearFirst: boolean
  /** 只清场，不刷 */
  clearOnly: boolean
  /** 清场时只杀这一种；0 表示全清 */
  killSid: number
  /** 不配 AI 就走怪物自己的默认行为 */
  useAi: boolean
  ai: SpawnAiConfig
}

/** g_AITempParam 里真实存在的档位，其余会让 GetAIConfParam 抛 KeyError */
const VALID_AI_LEVELS = [1, 2, 3, 5, 6, 7]

export function emitSpawn(cfg: SpawnConfig): GeneratedScript {
  const issues: Issue[] = []
  const apis: string[] = []
  const lines: string[] = [heroLine(cfg.heroId, issues), '']

  if (cfg.clearOnly) {
    apis.push('Utils.killAllMonsters')
    lines.push('# 清场。走的是 Die()，会正常发 MSG_WAR_DIE，')
    lines.push('# 所以"杀光房间里的怪才开门"这类 CKillGroupTrigger 也会跟着触发。')
    lines.push(
      cfg.killSid
        ? `Utils.killAllMonsters(heroId, ${pyNum(cfg.killSid)}) # 只杀这一种`
        : 'Utils.killAllMonsters(heroId)',
    )
    return script('spawn', apis, issues, [{ title: '清场', code: lines.join('\n') }])
  }

  if (!cfg.monsters.length) {
    issues.push({ level: 'error', message: '没有选择要刷的怪物。' })
  }

  const fields = new Set(cfg.monsters.map((m) => m.battlefield))
  if (fields.size > 1) {
    issues.push({
      level: 'error',
      message: `选的怪来自 ${fields.size} 个不同战场（${[...fields].join(' / ')}）。CreateMonster 只认当前战场配了的怪，跨战场那部分会报"战场X未配置怪物"并返回 None。`,
    })
  }

  for (const m of cfg.monsters) {
    if (m.kind === 'BOSS' && m.count > 1) {
      issues.push({
        level: 'warn',
        message: `${m.name} 是 BOSS，一次刷 ${m.count} 只多半会把这一关搞崩（掉落、过关判定都按单 BOSS 设计）。`,
      })
    }
    if (m.count > 30) {
      issues.push({ level: 'warn', message: `${m.name} 一次刷 ${m.count} 只，注意帧率。` })
    }
    if (m.radius < 2) {
      issues.push({
        level: 'warn',
        message: `${m.name} 的半径 ${m.radius} 米太小，怪会叠在一起甚至卡进玩家模型。`,
      })
    }
    if (m.grade < 0) {
      issues.push({ level: 'warn', message: `${m.name} 的等级增量是负数，会被 max(1, …) 兜住。` })
    }
  }

  if (cfg.clearFirst) {
    apis.push('Utils.killAllMonsters')
    lines.push('# 先清掉场上现有的怪，免得叠在一起分不清')
    lines.push('Utils.killAllMonsters(heroId)')
    lines.push('')
  }

  // 用到的 AI 档位：全局的 + 每只怪自己覆盖的
  const usedLevels = new Set<number>()
  if (cfg.useAi) {
    usedLevels.add(cfg.ai.level)
    for (const m of cfg.monsters) if (m.aiLevel !== null) usedLevels.add(m.aiLevel)
    for (const lv of usedLevels) {
      if (!VALID_AI_LEVELS.includes(lv)) {
        issues.push({
          level: 'error',
          message: `AI 强度档 ${lv} 不在 g_AITempParam 里（只有 ${VALID_AI_LEVELS.join('/')}）。GetAIConfParam 对仇恨搜索表是直接下标取值、不兜底，会直接 KeyError。`,
        })
      }
    }
    for (const [k, v] of Object.entries(cfg.ai.override)) {
      if (!Number.isFinite(v)) {
        issues.push({ level: 'warn', message: `AI 参数 ${k} 的值不是数字，会被忽略。` })
      }
    }
  }

  if (cfg.monsters.length) {
    apis.push('Utils.spawnMonsters')
    const bf = [...fields][0]
    lines.push(`# 战场 ${bf} 的怪。CreateMonster 会先 GetMonsterData(SID)，`)
    lines.push('# 当前不在这个战场的话会直接报"未配置怪物"。')
    lines.push('# 等级是**增量**：0 = 跟当前关卡同级，正数才是加强。')
    lines.push('')

    /** 每个用到的档位拼一个 dAI 变量 */
    const varOf = new Map<number, string>()
    if (cfg.useAi) {
      apis.push('Utils.buildMonsterAI')
      lines.push('# AI 配置。AIParamLv 就是"AI 强度"，名字是 距离档 × 强度档 两维合一。')
      lines.push('# 强度这维在仇恨搜索表里只体现为 DodgeMaxTimes（闪避次数 强2/弱1），')
      lines.push('# 距离这维体现为 NearDis。ViewR/GuardDis/SearchDis 六档全是 99.0，')
      lines.push('# 也就是说视野这维实际不变，别指望调它能让怪看不见你。')
      if (cfg.ai.aggressive) {
        lines.push('# 已叠加默认行为表：游击间隔、游击概率、模糊攻击间隔、远程走位半径都跟着档位变，')
        lines.push('# 怪会明显更活跃。游戏自己在这些调用点没叠这一层。')
      }
      if (cfg.ai.method) {
        lines.push(`# AIMethod = ${cfg.ai.method}（MONSTERAI_TYPE_* 的位掩码）`)
      }
      const overrideEntries = Object.entries(cfg.ai.override)
      if (overrideEntries.length) {
        lines.push('# 逐参数覆盖：')
        for (const [k, v] of overrideEntries) {
          const t = cfg.ai.timeParams.includes(k) ? '，时间值，agent 会 Time2Frame 转帧' : ''
          lines.push(`#   ${k} = ${v}${t}`)
        }
      }
      const overrideLiteral = overrideEntries.length
        ? pyDict(overrideEntries.map(([k, v]) => [pyStr(k), pyNum(v)] as [string, string]))
        : 'None'

      const sorted = [...usedLevels].sort((a, b) => a - b)
      sorted.forEach((lv, i) => {
        const name = sorted.length === 1 ? 'dAI' : `dAI_${lv}`
        varOf.set(lv, name)
        const label = cfg.ai.levelLabels[String(lv)] ?? `档位 ${lv}`
        lines.push(
          `${name} = Utils.buildMonsterAI(${pyNum(lv)}, ${pyNum(cfg.ai.method)}, ${cfg.ai.aggressive ? 'True' : 'False'}, ${overrideLiteral}) # ${label}`,
        )
        if (i === sorted.length - 1) lines.push('')
      })
    }

    for (const m of cfg.monsters) {
      const tag = `${m.kind} · ${m.classifyName}`
      const args = [
        'heroId',
        pyNum(m.id),
        pyNum(m.count),
        pyNum(m.radius),
        pyNum(m.grade),
      ]
      if (cfg.useAi) {
        const lv = m.aiLevel ?? cfg.ai.level
        args.push(`dAI=${varOf.get(lv) ?? 'dAI'}`)
      }
      lines.push(`Utils.spawnMonsters(${args.join(', ')}) # ${m.name}（${tag}）`)
    }
  }

  return script('spawn', apis, issues, [{ title: '刷怪', code: lines.join('\n') }])
}
