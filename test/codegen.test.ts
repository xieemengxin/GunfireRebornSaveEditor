import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  emitAttribute, emitBenediction, emitDice, emitNpc, emitRelic, emitS7,
  emitSpawn, emitTalent, emitTools, emitWand, emitWeapon,
} from '../src/core/codegen/emitters'
import {
  aiLevels, aiMethods, aiVaryingParams, decodeFightType, enhanceFitsWeapon,
  mulToText, resolveAiConfig, roundEnhanceMul, wandFloatingOptions,
  wandQualitiesFor, type GameRules,
} from '../src/data/gameRules'

const HERO = 268437481
const RULES: GameRules = JSON.parse(
  readFileSync(resolve(__dirname, '../public/db/gamerules.json'), 'utf-8'),
)
const err = (s: any) => s.issues.filter((i: any) => i.level === 'error')
const warn = (s: any) => s.issues.filter((i: any) => i.level === 'warn')

const baseWeapon = {
  heroId: HERO, weaponSID: 1402, weaponName: '和风', grade: 10,
  inscriptions: [] as Array<{ id: number; name: string }>,
  maxInscription: 6, enhanceMode: 'fixed' as const, enhance: null as any,
}

function enhanceOf(sid: string) {
  const r = RULES.enhance[sid]
  return {
    id: Number(sid),
    name: r.name,
    entries: Object.entries(r.attrs).map(([attr, range]) => ({
      attr, mul: range[1], add: range[3], range: range as [number, number, number, number],
    })),
  }
}

describe('gamerules.json 里的权威数值', () => {
  it('强化模组的属性和区间与反编译一致', () => {
    expect(RULES.enhance['13801'].attrs).toEqual({ Att: [3000, 4500, 0, 0] })
    expect(RULES.enhance['13803'].attrs).toEqual({ FillTime: [-4000, -2000, 0, 0] })
    // 暴击/幸运只吃加值，倍率区间是 0/0
    expect(RULES.enhance['13805'].attrs).toEqual({ CrazyEff: [0, 0, 8000, 12000] })
    expect(RULES.enhance['13807'].attrs).toEqual({ LuckyHit: [0, 0, 40, 60] })
  })

  it('灵佑全部只有 1 级，秘券有 36 个只有 1 级', () => {
    const ben = Object.values(RULES.maxLevel.benediction)
    expect(ben.length).toBeGreaterThan(100)
    expect(new Set(ben)).toEqual(new Set([1]))
    expect(Object.values(RULES.maxLevel.relic).filter((v) => v === 1).length).toBe(36)
  })

  it('倍率是增量万分比，不是乘数', () => {
    expect(mulToText(0)).toBe('不变')
    expect(mulToText(10000)).toContain('×2.00')
    expect(mulToText(90000)).toContain('×10.00')
    // 老版本以为 20000 是翻倍，其实是 3 倍
    expect(mulToText(20000)).toContain('×3.00')
  })

  it('强化倍率按 100 向下取整（负数也向下）', () => {
    expect(roundEnhanceMul(3050)).toBe(3000)
    expect(roundEnhanceMul(3000)).toBe(3000)
    expect(roundEnhanceMul(-2050)).toBe(-2100)
  })

  it('令牌浮动范围按品质分档、步长 10、且不超过 1 字节', () => {
    expect(wandFloatingOptions(RULES, 4, 0)).toEqual([180, 190, 200])
    expect(wandFloatingOptions(RULES, 1, 0)).toEqual([0, 10, 20])
    // 反向词条的高品质对应低浮动
    expect(wandFloatingOptions(RULES, 4, 1)).toEqual([0, 10, 20])
    for (const q of [1, 2, 3, 4]) {
      for (const v of wandFloatingOptions(RULES, q, 0)) expect(v).toBeLessThanOrEqual(255)
    }
  })

  it('有固定品质表的词条只认表里的品质', () => {
    expect(wandQualitiesFor(RULES.wandAbility['51257'])).toEqual([2, 3, 4])
    expect(wandQualitiesFor(RULES.wandAbility['51266'])).toEqual([4])
    expect(wandQualitiesFor(RULES.wandAbility['51251'])).toEqual([1, 2, 3, 4])
  })

  it('强化的适配判定走 CategoryLabel 而不是 WeaponType', () => {
    // 13803 灵巧 排除标签 6；带标签 6 的武器装不上
    expect(enhanceFitsWeapon(RULES.enhance['13803'], 9999, [5, 16, 26])).toBe(true)
    expect(enhanceFitsWeapon(RULES.enhance['13803'], 9999, [6, 16])).toBe(false)
    // 13808 元素 限定标签 4
    expect(enhanceFitsWeapon(RULES.enhance['13808'], 9999, [4, 9])).toBe(true)
    expect(enhanceFitsWeapon(RULES.enhance['13808'], 9999, [5, 16])).toBe(false)
    // 按武器 SID 排除
    expect(enhanceFitsWeapon(RULES.enhance['13801'], 1202, [5])).toBe(false)
  })

  it('周目和轮回是两个不同的上限', () => {
    expect(RULES.misc.ROUND_MAX).toBe(3)
    expect(RULES.misc.CYCLE_MAX).toBe(10)
    expect(RULES.misc.MAX_ENHANCE_NUM).toBe(1)
    expect(RULES.misc.MAX_INSCRIPTION_NUM).toBe(6)
  })
})

describe('Python 代码生成', () => {
  it('武器：默认取区间上限，而且会显式补 _ApplyEnhance', () => {
    const s = emitWeapon({
      ...baseWeapon,
      inscriptions: [{ id: 13051, name: '铭刻A' }, { id: 4820, name: '铭刻B' }],
      enhance: enhanceOf('13804'),
    })
    const code = s.blocks[0].code
    expect(code).toContain('inscriptionList = [13051, 4820]')
    expect(code).toContain("m_Enhance = {13804: {'AttSpeed': (3000, 0)}}")
    // 光靠 Utils.addWeapon 属性不会生效，必须补这一步
    expect(code).toContain('_ApplyEnhance(iEnhanceSID)')
    expect(code).toContain("oItem.GS2CItemPropChange('Enhance', oEnhanceCom.GetAllEnhance())")
    expect(code).not.toContain('GMP.')
    expect(code).not.toContain('local ')
    expect(err(s)).toHaveLength(0)
    expect(warn(s)).toHaveLength(0)
  })

  it('武器：暴击的值写在加值位，不是倍率位', () => {
    const s = emitWeapon({ ...baseWeapon, enhance: enhanceOf('13805') })
    expect(s.blocks[0].code).toContain("{13805: {'CrazyEff': (0, 12000)}}")
    expect(warn(s)).toHaveLength(0)
  })

  it('武器：把值填错位置会被指出来', () => {
    const s = emitWeapon({
      ...baseWeapon,
      enhance: {
        id: 13805, name: '暴击',
        entries: [{ attr: 'CrazyEff', mul: 3000, add: 0, range: [0, 0, 8000, 12000] }],
      },
    })
    expect(warn(s).some((i: any) => i.message.includes('只吃加值'))).toBe(true)
  })

  it('武器：倍率越界和不是 100 的倍数都会警告', () => {
    const s = emitWeapon({
      ...baseWeapon,
      enhance: {
        id: 13802, name: '扩容',
        entries: [{ attr: 'MaxBullet', mul: 3050, add: 0, range: [4000, 6000, 0, 0] }],
      },
    })
    expect(warn(s).some((i: any) => i.message.includes('[4000, 6000]'))).toBe(true)
    expect(warn(s).some((i: any) => i.message.includes('100 的倍数'))).toBe(true)
  })

  it('武器：不要强化时不能传 None，得先随机再摘掉', () => {
    const s = emitWeapon({ ...baseWeapon, enhanceMode: 'none', enhance: null })
    const code = s.blocks[0].code
    expect(code).toContain('Utils.addWeapon(heroId, iSID, iGrade, inscriptionList, {})')
    expect(code).toContain("RemoveEnhance(1)")
    expect(code).not.toMatch(/m_Enhance\s*=\s*None/)
  })

  it('武器：铭刻超过 MAX_INSCRIPTION_NUM 会警告', () => {
    const s = emitWeapon({
      ...baseWeapon,
      inscriptions: Array.from({ length: 7 }, (_, i) => ({ id: i + 1, name: `x${i}` })),
      enhance: enhanceOf('13804'),
    })
    expect(warn(s).some((i: any) => i.message.includes('MAX_INSCRIPTION_NUM'))).toBe(true)
  })

  it('灵佑：等级 1 正常，99 会被指出是无效的', () => {
    const ok = emitBenediction({
      heroId: HERO, items: [{ id: 13501, name: '百战伤疤', level: 1, maxLevel: 1 }],
    })
    expect(ok.blocks[0].code).toContain('Utils.addBenedictions(heroId, [13501], 1)')
    expect(warn(ok)).toHaveLength(0)

    const bad = emitBenediction({
      heroId: HERO, items: [{ id: 13501, name: '百战伤疤', level: 99, maxLevel: 1 }],
    })
    expect(warn(bad).some((i: any) => i.message.includes('m_MaxLevel'))).toBe(true)
    // 越界的会被夹回上限再生成
    expect(bad.blocks[0].code).toContain('Utils.addBenedictions(heroId, [13501], 1)')
  })

  it('秘券：按每张券自己的上限分组', () => {
    const s = emitRelic({
      heroId: HERO,
      relics: [
        { id: 15701, name: '挥金如土', level: 2, maxLevel: 2 },
        { id: 15704, name: '铁毛公鸡', level: 2, maxLevel: 1 },
      ],
    })
    expect(s.blocks[0].code).toContain('Utils.addRelics(heroId, [15704], 1)')
    expect(s.blocks[0].code).toContain('Utils.addRelics(heroId, [15701], 2)')
    expect(warn(s).some((i: any) => i.message.includes('铁毛公鸡'))).toBe(true)
  })

  it('天赋：按等级分组并校验上限', () => {
    const s = emitTalent({
      heroId: HERO,
      talents: [
        { id: 1301, name: 'A', level: 3, maxLevel: 3 },
        { id: 1302, name: 'B', level: 5, maxLevel: 3 },
        { id: 1303, name: 'C', level: 3, maxLevel: 3 },
      ],
    })
    expect(s.blocks[0].code).toContain('Utils.addTalents(heroId, 3, [1301, 1303])')
    expect(warn(s).some((i: any) => i.message.includes('上限是 3'))).toBe(true)
  })

  it('令牌词条：品质和浮动逐条独立，9999 会被判死', () => {
    const s = emitWand({
      heroId: HERO, wand: null, comps: [], compMax: 99,
      abilities: [
        {
          id: 51251, name: '法杖冷却', quality: 4, floating: 200,
          allowedQualities: [1, 2, 3, 4], floatingOptions: [180, 190, 200], fixedValue: false,
        },
        {
          id: 51252, name: '词条增幅', quality: 4, floating: 9999,
          allowedQualities: [1, 2, 3, 4], floatingOptions: [180, 190, 200], fixedValue: false,
        },
      ],
    })
    expect(s.blocks[0].code).toContain(
      "Master.m_WandCon.AddWandAbility(iWand, 51251, 4, 200, 'GM')",
    )
    expect(err(s).some((i: any) => i.message.includes('1 个字节'))).toBe(true)
  })

  it('令牌词条：品质不在允许列表里直接判 error', () => {
    const s = emitWand({
      heroId: HERO, wand: null, comps: [], compMax: 99,
      abilities: [{
        id: 51266, name: '爆射令牌专属词条', quality: 2, floating: 0,
        allowedQualities: [4], floatingOptions: [0], fixedValue: true,
      }],
    })
    expect(err(s).some((i: any) => i.message.includes('ValidAddWandAbility'))).toBe(true)
  })

  it('S7：符石品质不合法、符能点数不可选，都判 error', () => {
    const s = emitS7({
      heroId: HERO,
      modules: [{
        id: 2001, name: '暴击', quality: 3, startPoint: 40,
        qualities: [1], pointMax: 4, defaultPoint: 0,
      }],
      crystals: [{
        id: 1001, name: '素材水晶', totalPoint: 99,
        canChoosePoint: [1, 2, 3], maxPoint: 16, breakLimit: false, targetMaxPoint: 999,
      }],
    })
    expect(err(s).some((i: any) => i.message.includes('CreateModule'))).toBe(true)
    expect(err(s).some((i: any) => i.message.includes('CreateCrystal'))).toBe(true)
    expect(warn(s).some((i: any) => i.message.includes('m_PointMax'))).toBe(true)
  })

  it('S7：m_CanChoosePoint 为空的符能会被点名', () => {
    const s = emitS7({
      heroId: HERO, modules: [],
      crystals: [{
        id: 1065, name: '二方水晶1-15', totalPoint: 8,
        canChoosePoint: [], maxPoint: 8, breakLimit: false, targetMaxPoint: 8,
      }],
    })
    expect(err(s).some((i: any) => i.message.includes('永远返回 None'))).toBe(true)
  })

  it('属性：注释写的是正确的倍率含义', () => {
    const s = emitAttribute({
      heroId: HERO,
      hero: [{ attr: 'Att', label: '攻击力', mul: 90000, add: 0, limit: [100, 100000000] }],
      weapon: [],
    })
    const code = s.blocks[0].code
    expect(code).toContain('(10000 + 倍率) // 10000')
    expect(code).toContain('10000 = 翻倍')
    expect(code).toContain('90000 = 十倍')
    expect(code).toContain("Utils.setHeroAttr(heroId, 'Att', 90000, 0)")
  })

  it('属性：倍率低于 -10000 判 error', () => {
    const s = emitAttribute({
      heroId: HERO,
      hero: [{ attr: 'Att', label: '攻击力', mul: -20000, add: 0, limit: null }],
      weapon: [],
    })
    expect(err(s).some((i: any) => i.message.includes('-10000'))).toBe(true)
  })

  it('工具：周目限 1-3，轮回单独一个字段', () => {
    const s = emitTools({
      heroId: HERO, relife: false, gsCash: null, warCash: null, relicRollNum: null,
      warNum: null, round: 3, cycle: 7, roundMax: 3, cycleMax: 10,
      cycleByRound: { 1: 0, 2: 0, 3: 10 },
    })
    expect(s.blocks[0].code).toContain('Utils.setRound(3)')
    expect(s.blocks[0].code).toContain('噩梦')
    expect(s.blocks[0].code).toContain('Utils.setCycle(7)')
    expect(err(s)).toHaveLength(0)

    const bad = emitTools({
      heroId: HERO, relife: false, gsCash: null, warCash: null, relicRollNum: null,
      warNum: null, round: 8, cycle: 99, roundMax: 3, cycleMax: 10,
      cycleByRound: { 1: 0, 2: 0, 3: 10 },
    })
    expect(err(bad).some((i: any) => i.message.includes('ROUND_MAX'))).toBe(true)
    expect(err(bad).some((i: any) => i.message.includes('CYCLE_MAX'))).toBe(true)
  })

  it('骰子：锚定点数超出真实点数域会警告', () => {
    const s = emitDice({
      heroId: HERO, dice: [], anchorPoints: 40, energy: null, pointBounds: [1, 18],
    })
    expect(warn(s).some((i: any) => i.message.includes('1~18'))).toBe(true)
  })

  it('NPC：多个用循环', () => {
    const s = emitNpc({ heroId: HERO, npcs: [{ id: 5001, name: '宝箱', autoAction: true, count: 3 }] })
    expect(s.blocks[0].code).toContain('for _ in range(3):')
  })

  it('英雄 ID 为空时报错', () => {
    const s = emitWeapon({ ...baseWeapon, heroId: 0, enhance: enhanceOf('13801') })
    expect(err(s).some((i: any) => i.message.includes('英雄 ID'))).toBe(true)
  })
})

describe('令牌与魂玉的等级档', () => {
  it('令牌等级不在 m_LevelInfo 里会判 error', () => {
    const s = emitWand({
      heroId: HERO, compMax: 99, comps: [], abilities: [],
      wand: { id: 1001, name: '初始令牌', level: 3, levels: [1] },
    })
    expect(err(s).some((i: any) => i.message.includes('m_LevelInfo'))).toBe(true)
  })

  it('魂玉等级不在 m_ActionInfo 里会判 error', () => {
    const s = emitWand({
      heroId: HERO, compMax: 99, wand: null, abilities: [],
      comps: [{ id: 1001, name: '次要技能', level: 3, count: 99, levels: [1] }],
    })
    expect(err(s).some((i: any) => i.message.includes('ValidAddComp'))).toBe(true)
  })

  it('魂玉数量超过 COMP_ONELEVEL_MAX 会警告', () => {
    const s = emitWand({
      heroId: HERO, compMax: 99, wand: null, abilities: [],
      comps: [{ id: 1001, name: '次要技能', level: 1, count: 500, levels: [1] }],
    })
    expect(warn(s).some((i: any) => i.message.includes('COMP_ONELEVEL_MAX'))).toBe(true)
  })

  it('gamerules 里的令牌/魂玉等级档与反编译一致', () => {
    expect(RULES.wand['1001'].levels).toEqual([1])
    expect(RULES.wand['1002'].levels).toEqual([1, 2, 3])
    expect(RULES.wandComp['1001'].levels).toEqual([1])
    expect(RULES.misc.COMP_ONELEVEL_MAX).toBe(99)
    const dist = new Map<string, number>()
    for (const v of Object.values(RULES.wandComp)) {
      const k = v.levels.join(',')
      dist.set(k, (dist.get(k) ?? 0) + 1)
    }
    // 只有 19 个魂玉是 1/2/3 全有，写死 3 级对另外 86 个是无效的
    expect(dist.get('1,2,3')).toBe(19)
    expect((dist.get('1') ?? 0) + (dist.get('2') ?? 0) + (dist.get('1,2') ?? 0)).toBe(86)
  })
})

describe('轮回只在噩梦周目下有效', () => {
  it('周目 1 开轮回会被警告', () => {
    const s = emitTools({
      heroId: HERO, relife: false, gsCash: null, warCash: null, relicRollNum: null,
      warNum: null, round: 1, cycle: 5, roundMax: 3, cycleMax: 10,
      cycleByRound: RULES.misc.MAX_CYCLE,
    })
    expect(warn(s).some((i: any) => i.message.includes('MAX_CYCLE'))).toBe(true)
  })

  it('噩梦周目下 5 轮回是合法的', () => {
    const s = emitTools({
      heroId: HERO, relife: false, gsCash: null, warCash: null, relicRollNum: null,
      warNum: null, round: 3, cycle: 5, roundMax: 3, cycleMax: 10,
      cycleByRound: RULES.misc.MAX_CYCLE,
    })
    expect(err(s)).toHaveLength(0)
    expect(warn(s)).toHaveLength(0)
  })

  it('MAX_CYCLE 与反编译一致', () => {
    expect(RULES.misc.MAX_CYCLE).toEqual({ '1': 0, '2': 0, '3': 10 })
    expect(RULES.misc.MAX_MEMBERNUM).toEqual({ '1002': 4 })
  })
})

describe('刷怪', () => {
  const mob = (over: any = {}) => ({
    id: 20011, name: '木灵', battlefield: '3001', classifyName: '小型近战',
    kind: '普通', count: 5, grade: 0, radius: 5, aiLevel: null, ...over,
  })

  it('正常刷怪：每种一行，注释带类型和分类', () => {
    const s = emitSpawn({
      heroId: HERO, clearFirst: false, clearOnly: false, killSid: 0,
      useAi: false,
          ai: { level: 2, method: 0, aggressive: false, override: {}, levelLabels: {}, timeParams: [] },
      monsters: [mob(), mob({ id: 20021, name: '飞蛾', kind: '精英', count: 3 })],
    })
    const code = s.blocks[0].code
    expect(code).toContain('Utils.spawnMonsters(heroId, 20011, 5, 5, 0)')
    expect(code).toContain('Utils.spawnMonsters(heroId, 20021, 3, 5, 0)')
    expect(code).toContain('普通 · 小型近战')
    expect(err(s)).toHaveLength(0)
    expect(warn(s)).toHaveLength(0)
  })

  it('跨战场选怪直接判 error', () => {
    const s = emitSpawn({
      heroId: HERO, clearFirst: false, clearOnly: false, killSid: 0,
      useAi: false,
          ai: { level: 2, method: 0, aggressive: false, override: {}, levelLabels: {}, timeParams: [] },
      monsters: [mob(), mob({ id: 30011, battlefield: '3004' })],
    })
    expect(err(s).some((i: any) => i.message.includes('未配置怪物'))).toBe(true)
  })

  it('BOSS 刷多只会警告', () => {
    const s = emitSpawn({
      heroId: HERO, clearFirst: false, clearOnly: false, killSid: 0,
      useAi: false,
          ai: { level: 2, method: 0, aggressive: false, override: {}, levelLabels: {}, timeParams: [] },
      monsters: [mob({ kind: 'BOSS', count: 4 })],
    })
    expect(warn(s).some((i: any) => i.message.includes('BOSS'))).toBe(true)
  })

  it('半径过小、数量过大都会警告', () => {
    const s = emitSpawn({
      heroId: HERO, clearFirst: false, clearOnly: false, killSid: 0,
      useAi: false,
          ai: { level: 2, method: 0, aggressive: false, override: {}, levelLabels: {}, timeParams: [] },
      monsters: [mob({ radius: 1, count: 40 })],
    })
    expect(warn(s).some((i: any) => i.message.includes('半径'))).toBe(true)
    expect(warn(s).some((i: any) => i.message.includes('帧率'))).toBe(true)
  })

  it('先清场再刷', () => {
    const s = emitSpawn({
      heroId: HERO, clearFirst: true, clearOnly: false, killSid: 0,
      useAi: false,
          ai: { level: 2, method: 0, aggressive: false, override: {}, levelLabels: {}, timeParams: [] }, monsters: [mob()],
    })
    const code = s.blocks[0].code
    expect(code.indexOf('killAllMonsters')).toBeLessThan(code.indexOf('spawnMonsters'))
  })

  it('只清场：全清与只杀一种', () => {
    const all = emitSpawn({
      heroId: HERO, clearFirst: false, clearOnly: true, killSid: 0,
      useAi: false,
          ai: { level: 2, method: 0, aggressive: false, override: {}, levelLabels: {}, timeParams: [] }, monsters: [],
    })
    expect(all.blocks[0].code).toContain('Utils.killAllMonsters(heroId)')
    expect(all.blocks[0].code).toContain('CKillGroupTrigger')
    expect(err(all)).toHaveLength(0)

    const one = emitSpawn({
      heroId: HERO, clearFirst: false, clearOnly: true, killSid: 20011,
      useAi: false,
          ai: { level: 2, method: 0, aggressive: false, override: {}, levelLabels: {}, timeParams: [] }, monsters: [],
    })
    expect(one.blocks[0].code).toContain('Utils.killAllMonsters(heroId, 20011)')
  })

  it('什么都没选要报错', () => {
    const s = emitSpawn({
      heroId: HERO, clearFirst: false, clearOnly: false, killSid: 0,
      useAi: false,
          ai: { level: 2, method: 0, aggressive: false, override: {}, levelLabels: {}, timeParams: [] }, monsters: [],
    })
    expect(err(s).some((i: any) => i.message.includes('没有选择要刷的怪物'))).toBe(true)
  })

  it('怪物分类常量与反编译一致', () => {
    const c = RULES.monster.classify
    expect(c.SMANEAR).toBe(2)
    expect(c.BOSS).toBe(13)
    expect(c.LARGESUMMON).toBe(19)
    expect(c.RIDE).toBe(20)
    expect(RULES.monster.flags.WARRIOR_MONSTER).toBe(134217728)
    expect(RULES.monster.flags.WARRIOR_ELITE).toBe(134225920)
    expect(RULES.monster.flags.WARRIOR_BOSS).toBe(134234112)
    expect(RULES.monster.flags.SIDE_TYPE_MONSTER).toBe(2)
  })

  it('FightType 能解出类型和分类', () => {
    // 纯血木桩 134225922 = WARRIOR_ELITE | classify 2
    expect(decodeFightType(RULES, 134225922)).toMatchObject({
      kind: '精英', classify: 2, classifyName: '小型近战',
    })
    // 普通怪
    expect(decodeFightType(RULES, 134221826).kind).toBe('普通')
    expect(decodeFightType(RULES, 134234112 | 13).kind).toBe('BOSS')
  })
})

describe('刷怪的 AI 强度', () => {
  const mobA = (over: any = {}) => ({
    id: 20011, name: '木灵', battlefield: '3001', classifyName: '小型近战',
    kind: '普通', count: 5, grade: 0, radius: 5, aiLevel: null, ...over,
  })
  const aiCfg = (over: any = {}) => ({
    level: 2, method: 0, aggressive: false, override: {},
    levelLabels: { '2': '中距离 · 强', '3': '远距离 · 强', '5': '近距离 · 强' },
    timeParams: RULES.ai.timeParam,
    ...over,
  })

  it('只有 1/2/3/5/6/7 六个档在 g_AITempParam 里', () => {
    const hate = RULES.ai.tempParam['32']
    expect(Object.keys(hate).map(Number).sort((a, b) => a - b)).toEqual([1, 2, 3, 5, 6, 7])
    // CUSTOM(0) 和 DEF(4) 有常量但表里没有
    expect(RULES.ai.paramLevel.CUSTOM).toBe(0)
    expect(RULES.ai.paramLevel.DEF).toBe(4)
    expect(hate['0']).toBeUndefined()
    expect(hate['4']).toBeUndefined()
  })

  it('档位名是「距离 × 强度」两维合一', () => {
    const ls = aiLevels(RULES)
    expect(ls.map((l) => l.value)).toEqual([1, 2, 3, 5, 6, 7])
    expect(ls.find((l) => l.value === 2)).toMatchObject({
      key: 'MEDIUM_HIGH', distance: '中距离', power: '强',
    })
    expect(ls.find((l) => l.value === 7)).toMatchObject({
      key: 'FAR_LOW', distance: '远距离', power: '弱',
    })
  })

  it('强度只改 DodgeMaxTimes，距离只改 NearDis；视野六档都是 99', () => {
    const t = RULES.ai.tempParam['32']
    expect(t['2'].DodgeMaxTimes).toBe(2) // 强
    expect(t['6'].DodgeMaxTimes).toBe(1) // 弱
    expect(t['1'].NearDis).toBe(4)
    expect(t['3'].NearDis).toBe(2)
    for (const lv of ['1', '2', '3', '5', '6', '7']) {
      expect(t[lv].ViewR).toBe(99)
      expect(t[lv].GuardDis).toBe(99)
      expect(t[lv].SearchDis).toBe(99)
    }
    // 不叠默认表时真正会变的：闪避次数、近战距离、巡逻面向
    // SceneAttentionArea / ShowPosID 各档是 [] 和 None，都是空，不算差异
    expect(aiVaryingParams(RULES, false)).toEqual(['DodgeMaxTimes', 'NearDis', 'PatrolFace'])
    const t32 = RULES.ai.tempParam['32']
    expect(t32['1'].SceneAttentionArea).toEqual([])
    expect(t32['5'].SceneAttentionArea).toBeNull()
  })

  it('叠加默认行为表后，游击和走位参数才会随档位变', () => {
    const v = aiVaryingParams(RULES, true)
    for (const k of ['GuerrillaInterval', 'GuerrillaProb', 'FuzzyInterval', 'RangedPosR']) {
      expect(v, `${k} 应该随档位变`).toContain(k)
    }
    const d = RULES.ai.tempParam['0']
    expect(d['2'].GuerrillaProb).toBe(100) // 强
    expect(d['6'].GuerrillaProb).toBe(50) // 弱
    expect(d['1'].RangedPosR).toBe(10) // 近
    expect(d['3'].RangedPosR).toBe(20) // 远
  })

  it('resolveAiConfig 的合并顺序与游戏一致：默认表 -> 仇恨表 -> 覆盖', () => {
    const plain = resolveAiConfig(RULES, 2, 0, false)
    expect(plain.AIParamLv).toBe(2)
    expect(plain.DodgeMaxTimes).toBe(2)
    expect(plain.GuerrillaProb).toBeUndefined() // 没叠默认表

    const agg = resolveAiConfig(RULES, 6, 1, true)
    expect(agg.AIMethod).toBe(1)
    expect(agg.GuerrillaProb).toBe(50)
    expect(agg.DodgeMaxTimes).toBe(1)

    const ov = resolveAiConfig(RULES, 2, 0, true, { GuerrillaProb: 7, DodgeMaxTimes: 9 })
    expect(ov.GuerrillaProb).toBe(7)
    expect(ov.DodgeMaxTimes).toBe(9) // 覆盖压过仇恨表
  })

  it('生成的脚本会先拼 dAI 再传给 spawnMonsters', () => {
    const s = emitSpawn({
      heroId: HERO, clearFirst: false, clearOnly: false, killSid: 0,
      useAi: true, ai: aiCfg({ level: 3, aggressive: true, method: 33 }),
      monsters: [mobA()],
    })
    const code = s.blocks[0].code
    expect(code).toContain('dAI = Utils.buildMonsterAI(3, 33, True, None)')
    expect(code).toContain('Utils.spawnMonsters(heroId, 20011, 5, 5, 0, dAI=dAI)')
    expect(code).toContain('远距离 · 强')
    expect(s.usedApis).toContain('Utils.buildMonsterAI')
    expect(err(s)).toHaveLength(0)
  })

  it('逐怪覆盖档位时，每个档拼一个独立的 dAI', () => {
    const s = emitSpawn({
      heroId: HERO, clearFirst: false, clearOnly: false, killSid: 0,
      useAi: true, ai: aiCfg({ level: 2 }),
      monsters: [mobA(), mobA({ id: 20021, name: '飞蛾', aiLevel: 5 })],
    })
    const code = s.blocks[0].code
    expect(code).toContain('dAI_2 = Utils.buildMonsterAI(2,')
    expect(code).toContain('dAI_5 = Utils.buildMonsterAI(5,')
    expect(code).toContain('Utils.spawnMonsters(heroId, 20011, 5, 5, 0, dAI=dAI_2)')
    expect(code).toContain('Utils.spawnMonsters(heroId, 20021, 5, 5, 0, dAI=dAI_5)')
  })

  it('覆盖项会写成字面量，时间类参数带注释', () => {
    const s = emitSpawn({
      heroId: HERO, clearFirst: false, clearOnly: false, killSid: 0,
      useAi: true,
      ai: aiCfg({ override: { DodgeMaxTimes: 9, HideTime: 150 } }),
      monsters: [mobA()],
    })
    const code = s.blocks[0].code
    expect(code).toContain("{'DodgeMaxTimes': 9, 'HideTime': 150}")
    expect(code).toContain('Time2Frame 转帧')
  })

  it('用了表里没有的档位直接判 error', () => {
    for (const bad of [0, 4]) {
      const s = emitSpawn({
        heroId: HERO, clearFirst: false, clearOnly: false, killSid: 0,
        useAi: true, ai: aiCfg({ level: bad }), monsters: [mobA()],
      })
      expect(err(s).some((i: any) => i.message.includes('KeyError')), `档位 ${bad}`).toBe(true)
    }
    // 逐怪覆盖成非法档位一样要拦
    const s = emitSpawn({
      heroId: HERO, clearFirst: false, clearOnly: false, killSid: 0,
      useAi: true, ai: aiCfg(), monsters: [mobA({ aiLevel: 4 })],
    })
    expect(err(s).some((i: any) => i.message.includes('g_AITempParam'))).toBe(true)
  })

  it('关掉 AI 就不出 dAI', () => {
    const s = emitSpawn({
      heroId: HERO, clearFirst: false, clearOnly: false, killSid: 0,
      useAi: false, ai: aiCfg(), monsters: [mobA()],
    })
    expect(s.blocks[0].code).not.toContain('buildMonsterAI')
    expect(s.blocks[0].code).toContain('Utils.spawnMonsters(heroId, 20011, 5, 5, 0)')
  })

  it('AI 行为掩码与反编译一致', () => {
    expect(RULES.ai.method).toMatchObject({
      DEFAULT: 0, GUERRILLA: 1, AREAMOVE: 2, GUARDIAN: 4,
      HIDE: 8, FUZZY: 16, HATESEARCH: 32,
    })
    expect(aiMethods(RULES).map((m) => m.value)).toEqual([1, 2, 4, 8, 16, 32, 64, 128])
  })
})
