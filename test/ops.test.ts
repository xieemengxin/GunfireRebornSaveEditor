import { describe, expect, it } from 'vitest'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { decodeArchive, encodeArchive } from '../src/core/save/archive'
import { PyDict, PyTuple, canonKey } from '../src/core/marshal/types'
import {
  inscriptionFits,
  inscriptionWeight,
  validateStoreWeapon,
} from '../src/data/gameRules'
import {
  buildShopIndex, getDict, newSeasonReward, planClaimRewards, planCompleteTasks,
  planSetHeroGrade, planSetSeasonLevel, planUnlockCosmetics, planUnlockDoc, seasonKey,
} from '../src/core/save/ops'
import { diffTrees } from '../src/core/save/diff'
import type { Catalog } from '../src/data/gameData'

const SAMPLE = resolve(__dirname, 'golden/user_1.dat')
const hasSample = existsSync(SAMPLE)
const load = () => new Uint8Array(readFileSync(SAMPLE))

/** 用真实 db 数据构一个最小 catalog，只放这些操作会用到的部分 */
function fakeCatalog(): Catalog {
  const db = (n: string) =>
    JSON.parse(readFileSync(resolve(__dirname, '../public/db/', n), 'utf-8').replace(/^﻿/, ''))
  const ent = (raw: any, nameKey = 'Name') =>
    Object.entries(raw).map(([id, v]: any) => ({
      id: Number(id), idText: id, name: String(v?.[nameKey] ?? ''), desc: '',
      type: v?.Type, award: v?.Award,
    }))
  return {
    weaponSkins: ent(db('武器皮肤.json'), 'SkinName'),
    emotions: ent(db('表情.json')),
    borders: ent(db('边框.json')),
    standbyActions: ent(db('候场动作.json'), 'ActionName'),
    seasonShop: ent(db('赛季商店.json')),
  } as unknown as Catalog
}

describe.runIf(hasSample)('存档批量操作', () => {
  it('解锁外观：写的是整数键，不是字符串键', async () => {
    const a = await decodeArchive(load())
    const cat = fakeCatalog()
    const plan = planUnlockCosmetics(a.root, a.accountId, cat, {
      kinds: ['weaponSkin', 'emotion', 'border', 'standbyAction'],
      replace: false,
      markShopSource: true,
    })
    expect(plan.writes.length).toBe(5)
    plan.apply()

    const acc = Number(a.accountId)
    const skin = getDict(a.root, ['图鉴', 'weaponskincon', acc, 'UL'])!
    expect(skin.size).toBeGreaterThan(0)
    for (const k of skin.keys()) {
      expect(typeof k, `键 ${String(k)} 不是数字`).toBe('number')
    }
    // 顺带验证值的约定
    expect(skin.get(1004)).toBe(1) // 初始皮肤，ID < 10000
    const big = skin.keys().find((k) => Number(k) >= 10000)!
    expect([2, 'string']).toContain(typeof skin.get(big) === 'string' ? 'string' : skin.get(big))

    const emo = getDict(a.root, ['图鉴', 'emotion', 'RD', acc, 'RU'])!
    for (const k of emo.keys()) expect(typeof k).toBe('number')

    const ul = getDict(a.root, ['图鉴', 'cheek', 'UL'])!
    for (const k of ul.keys()) expect(typeof k).toBe('number')
    // 新增的头像框写成 (12, accountId) 元组
    const added = ul.entries().find(([, v]) => v instanceof PyTuple && (v as PyTuple).items[0] === 12)
    expect(added).toBeTruthy()
  })

  it('解锁外观：增量模式不会抹掉原有的默认解锁', async () => {
    const a = await decodeArchive(load())
    const acc = Number(a.accountId)
    const before = getDict(a.root, ['图鉴', 'cheek', 'UL'])!.entries().length
    planUnlockCosmetics(a.root, a.accountId, fakeCatalog(), {
      kinds: ['border'], replace: false, markShopSource: true,
    }).apply()
    const after = getDict(a.root, ['图鉴', 'cheek', 'UL'])!
    // 原本 (0,0) 的默认框保持原样
    expect(after.get(1001)).toBeInstanceOf(PyTuple)
    expect((after.get(1001) as PyTuple).items).toEqual([0, 0])
    expect(after.size).toBeGreaterThanOrEqual(before)
  })

  it('赛季键是真元组，四种字符串拼法一个都不匹配', async () => {
    const a = await decodeArchive(load())
    const reward = a.root.getPath(['其他3', 'SeasonReward']) as PyDict
    const k = seasonKey(6, a.accountId)
    expect(reward.get(k)).toBeInstanceOf(PyDict)
    for (const bad of ['(6, 886393608)', '__tuple__(6, 886393608)', '(6,886393608)', '[6, 886393608]']) {
      expect(reward.get(bad), `字符串键 ${bad} 不该命中`).toBeUndefined()
    }
    expect(canonKey(k)).toBe('t:(i:6,i:886393608)')
  })

  it('设置赛季等级只动 SG / CE，不会造出该赛季没有的键', async () => {
    const a = await decodeArchive(load())
    const before = await decodeArchive(load())
    planSetSeasonLevel(a.root, a.accountId, 6, 500, 123, 65000).apply()
    const d = diffTrees(before.root, a.root)
    expect(d.changes.map((c) => c.path.split('.').pop()).sort()).toEqual(['CE', 'SG'])
  })

  it('为缺失赛季新建数据时，字段集按赛季走', () => {
    expect(newSeasonReward(1).keys().sort()).toEqual(['CE', 'RC', 'SG'])
    expect(newSeasonReward(3).keys().sort()).toEqual(['CE', 'RC', 'RG', 'SG', 'SGC'])
    expect(newSeasonReward(6).keys().sort()).toEqual(['CE', 'RC', 'RG', 'SG', 'SGC', 'SSG'])
    expect(newSeasonReward(7).keys().sort()).toEqual(['CE', 'RC', 'RG', 'SG', 'SGC', 'SSG'])
  })

  it('完成任务：写进 DT 并从 UNT 移除，键是整数', async () => {
    const a = await decodeArchive(load())
    const ts = 1700000000
    planCompleteTasks(a.root, a.accountId, 3, [1010, 1015], ts).apply()
    const node = (a.root.getPath(['其他3', 'SeasonTask']) as PyDict).get(
      seasonKey(3, a.accountId),
    ) as PyDict
    const dt = node.get('DT') as PyDict
    const unt = node.get('UNT') as PyDict
    expect(dt.get(1010)).toBe(ts)
    expect(dt.get(1015)).toBe(ts)
    expect(unt.has(1010)).toBe(false)
    for (const k of dt.keys()) expect(typeof k).toBe('number')
  })

  it('领取奖励写 RC，取消领取会删键', async () => {
    const a = await decodeArchive(load())
    planClaimRewards(a.root, a.accountId, 6, [1001, 1002], true).apply()
    const rc = ((a.root.getPath(['其他3', 'SeasonReward']) as PyDict).get(
      seasonKey(6, a.accountId),
    ) as PyDict).get('RC') as PyDict
    expect(rc.get(1001)).toBe(1)
    planClaimRewards(a.root, a.accountId, 6, [1001], false).apply()
    expect(rc.has(1001)).toBe(false)
    expect(rc.has(1002)).toBe(true)
  })

  it('英雄等级：只改存档里已有的英雄，缺的会警告而不是凭空造', async () => {
    const a = await decodeArchive(load())
    const plan = planSetHeroGrade(a.root, [207, 999999], 7)
    expect(plan.warnings.join()).toContain('999999')
    plan.apply()
    const item = a.root.getPath(['英雄', 'Hero', 'Item']) as PyDict
    expect((item.get(207) as PyDict).get('HG')).toBe(7)
    expect(item.has(999999)).toBe(false)
  })

  it('赛季商店索引按类型分桶', () => {
    const idx = buildShopIndex(fakeCatalog())
    const total = idx.weaponSkin.size + idx.emotion.size + idx.cheek.size + idx.standbyAction.size
    expect(total).toBeGreaterThan(0)
  })

  it('批量改完之后仍然能编码 + 解码，加密字段照样验签通过', async () => {
    const a = await decodeArchive(load())
    planUnlockCosmetics(a.root, a.accountId, fakeCatalog(), {
      kinds: ['weaponSkin', 'emotion', 'border', 'standbyAction'],
      replace: false, markShopSource: true,
    }).apply()
    planSetSeasonLevel(a.root, a.accountId, 6, 65000, 0, 65000).apply()
    planCompleteTasks(a.root, a.accountId, 6, [1001, 1002, 1003], 1700000000).apply()

    // 顺手往武器仓库塞一把配好铭刻和强化的武器，走的是面板同一套结构
    const ws = a.root.getPath(['基础', 'WeaponStore']) as PyDict
    ws.set(
      3,
      new PyDict([
        ['SID', 1002],
        [
          'Com',
          new PyDict([
            [
              'Enhance',
              new PyDict([
                ['EH', new PyDict([[13805, new PyDict([['CrazyEff', new PyTuple([0, 12000])]])]])],
                ['TEHI', new PyDict()],
              ]),
            ],
            [
              'Inscription',
              new PyDict([
                ['Inscription', [4801, 4802, 4803, 4804, 4806, 4816]],
                ['SealedIns', []],
              ]),
            ],
          ]),
        ],
      ]),
    )

    const enc = await encodeArchive(a)
    const b = await decodeArchive(enc.bytes)
    for (const f of b.desFields) {
      expect(f.error).toBeUndefined()
      expect(f.signatureValid).toBe(true)
    }
    const reward = (b.root.getPath(['其他3', 'SeasonReward']) as PyDict).get(
      seasonKey(6, b.accountId),
    ) as PyDict
    expect(reward.get('SG')).toBe(65000)

    // 新武器要能原样读回来，而且过 CheckWeapon
    const slot3 = (b.root.getPath(['基础', 'WeaponStore']) as PyDict).get(3) as PyDict
    expect(slot3.get('SID')).toBe(1002)
    const com3 = slot3.get('Com') as PyDict
    expect((com3.get('Inscription') as PyDict).get('Inscription')).toEqual([
      4801, 4802, 4803, 4804, 4806, 4816,
    ])
    const eh3 = (com3.get('Enhance') as PyDict).get('EH') as PyDict
    expect(((eh3.get(13805) as PyDict).get('CrazyEff') as PyTuple).items).toEqual([0, 12000])
    const RULES2 = JSON.parse(readFileSync(resolve(__dirname, '../public/db/gamerules.json'), 'utf-8'))
    expect(
      validateStoreWeapon(RULES2, {
        sid: 1002,
        inscriptions: [4801, 4802, 4803, 4804, 4806, 4816],
        enhance: { '13805': { CrazyEff: [0, 12000] } },
      }).filter((i) => i.level === 'error'),
    ).toEqual([])

    writeFileSync(resolve(__dirname, 'golden/js_modified.dat'), enc.bytes)
  })
})

describe.runIf(hasSample)('武器仓库校验（照游戏的 CheckWeapon）', () => {
  const RULES = JSON.parse(
    readFileSync(resolve(__dirname, '../public/db/gamerules.json'), 'utf-8'),
  )
  const errs = (w: any) => validateStoreWeapon(RULES, w).filter((i) => i.level === 'error')

  it('真实存档里的四条记录全部合规', async () => {
    const a = await decodeArchive(load())
    const ws = a.root.getPath(['基础', 'WeaponStore']) as PyDict
    expect(ws.size).toBe(4)
    for (const slot of ws.keys()) {
      const node = ws.get(slot) as PyDict
      const com = node.get('Com') as PyDict
      const insc = (com.get('Inscription') as PyDict).get('Inscription') as number[]
      const eh = (com.get('Enhance') as PyDict).get('EH') as PyDict
      const enhance: Record<string, Record<string, [number, number]>> = {}
      for (const [sid, attrs] of eh.entries()) {
        const a2: Record<string, [number, number]> = {}
        for (const [n, t] of (attrs as PyDict).entries()) {
          a2[String(n)] = [(t as PyTuple).items[0] as number, (t as PyTuple).items[1] as number]
        }
        enhance[String(sid)] = a2
      }
      const bad = errs({ sid: Number(node.get('SID')), inscriptions: insc, enhance })
      expect(bad.map((b) => b.message), `槽位 ${String(slot)}`).toEqual([])
    }
  })

  it('真实存档的强化值正好落在 m_EnhanceAttr 区间里', async () => {
    const a = await decodeArchive(load())
    const ws = a.root.getPath(['基础', 'WeaponStore']) as PyDict
    const seen: string[] = []
    for (const slot of ws.keys()) {
      const eh = ((ws.get(slot) as PyDict).get('Com') as PyDict).get('Enhance') as PyDict
      for (const [sid, attrs] of (eh.get('EH') as PyDict).entries()) {
        for (const [name, tup] of (attrs as PyDict).entries()) {
          const [mul, add] = (tup as PyTuple).items as number[]
          const range = RULES.enhance[String(sid)].attrs[String(name)]
          expect(mul).toBeGreaterThanOrEqual(range[0])
          expect(mul).toBeLessThanOrEqual(range[1])
          expect(add).toBeGreaterThanOrEqual(range[2])
          expect(add).toBeLessThanOrEqual(range[3])
          seen.push(`${sid}:${String(name)}=(${mul},${add})`)
        }
      }
    }
    // 幸运的值就在加值位，正是之前修掉的那个错
    expect(seen).toContain('13807:LuckyHit=(0,58)')
    expect(seen).toContain('13804:AttSpeed=(2800,0)')
  })

  it('不在投放池的武器整条会被丢掉', () => {
    const notPut = Object.entries(RULES.weaponPut).find(([, v]) => !v)![0]
    const bad = errs({ sid: Number(notPut), inscriptions: [], enhance: {} })
    expect(bad.some((b) => b.message.includes('投放池'))).toBe(true)
  })

  it('强化数值越界会被 CheckEnhance 丢掉', () => {
    const bad = errs({
      sid: 1002, inscriptions: [],
      enhance: { '13804': { AttSpeed: [9999, 0] } },
    })
    expect(bad.some((b) => b.message.includes('越界'))).toBe(true)
  })

  it('强化属性名不对也会被丢掉', () => {
    const bad = errs({ sid: 1002, inscriptions: [], enhance: { '13804': { Att: [2500, 0] } } })
    expect(bad.some((b) => b.message.includes('没有属性 Att'))).toBe(true)
  })

  it('权重 0 的铭刻会被剔除', () => {
    // 4800 猛攻（不投放）在铭刻库里权重就是 0
    expect(inscriptionWeight(RULES, 4800)).toBe(0)
    const bad = errs({ sid: 1002, inscriptions: [4800], enhance: {} })
    expect(bad.some((b) => b.message.includes('权重是 0'))).toBe(true)
  })

  it('铭刻超 6 个 / 双子超 1 个都会让铭刻全清', () => {
    const many = errs({ sid: 1002, inscriptions: [4801, 4802, 4803, 4804, 4806, 4816, 4819], enhance: {} })
    expect(many.some((b) => b.message.includes('超过上限 6'))).toBe(true)

    const geminis = Object.entries(RULES.inscription)
      .filter(([, r]: any) => r.type === 3)
      .map(([sid]) => Number(sid))
      .slice(0, 2)
    expect(geminis.length).toBe(2)
    const g = validateStoreWeapon(RULES, { sid: 1701, inscriptions: geminis, enhance: {} })
    // 要么因为不适配被剔除、要么因为双子超标，总之不会静悄悄通过
    expect(g.length).toBeGreaterThan(0)
  })

  it('铭刻限制是三元组：limitTag 全部命中、anyTag 命中其一、还有铭刻互斥', () => {
    // 13077 法杖专属词条1 要求同时有标签 23 和 24
    const r = RULES.inscription['13077']
    expect(r.limitTag).toEqual([23, 24])
    expect(inscriptionFits(r, 1002, [23], [])).toBe(false) // 只有 23，不够
    expect(inscriptionFits(r, 1002, [23, 24], [])).toBe(true)

    // 4866 异常扩散 要求至少命中 4 或 23 之一
    const any = RULES.inscription['4866']
    expect(any.anyTag).toEqual([4, 23])
    expect(inscriptionFits(any, 1002, [5, 16], [])).toBe(false)
    expect(inscriptionFits(any, 1002, [4], [])).toBe(true)

    // 13043 / 13044 织云互斥；它同时还 limitWeapon 到 1214
    const a = RULES.inscription['13043']
    expect(a.excludeInscription).toContain(13044)
    expect(a.limitWeapon).toEqual([1214])
    expect(inscriptionFits(a, 1214, [], [])).toBe(true)
    expect(inscriptionFits(a, 1214, [], [13044])).toBe(false) // 互斥生效
    expect(inscriptionFits(a, 1002, [5, 16, 26], [])).toBe(false) // limitWeapon 不匹配
  })

  it('铭刻库和武器投放池的规模与反编译一致', () => {
    const libTotal = Object.values(RULES.inscriptionLib).reduce(
      (n: number, byType: any) => n + Object.keys(byType).length, 0,
    )
    expect(libTotal).toBe(330)
    expect(Object.keys(RULES.inscription).length).toBe(335)
    expect(Object.keys(RULES.weaponPut).length).toBe(116)
    expect(Object.values(RULES.weaponPut).filter(Boolean).length).toBe(73)
    expect(RULES.misc.GEMINI_NUM).toBe(1)
    expect(RULES.misc.EXCLUSIVE_NUM).toBe(3)
  })
})

describe.runIf(hasSample)('一键秘卷档', () => {
  const RULES = JSON.parse(
    readFileSync(resolve(__dirname, '../public/db/gamerules.json'), 'utf-8'),
  )
  const R = { unlockProgress: RULES.unlockProgress, newUnlockProgress: RULES.newUnlockProgress }
  const base = { legacy: true, modern: false, maxRoundLimit: 0, clearHandbook: false }

  it('解锁表规模与周目门槛分布与反编译一致', () => {
    expect(Object.keys(RULES.unlockProgress).length).toBe(156)
    const byType: Record<number, number> = {}
    const byRound: Record<number, number> = {}
    for (const r of Object.values(RULES.unlockProgress) as any[]) {
      byType[r.type] = (byType[r.type] ?? 0) + 1
      byRound[r.roundLimit] = (byRound[r.roundLimit] ?? 0) + 1
    }
    expect(byType).toEqual({ 1: 46, 2: 110 }) // 46 武器 + 110 秘卷
    expect(byRound).toEqual({ 1: 119, 2: 37 }) // 119 条普通周目就能刷
  })

  it('写的是「目标值 − 1」，不是目标值', async () => {
    const a = await decodeArchive(load())
    planUnlockDoc(a.root, R, base).apply()
    const pg = getDict(a.root, ['图鉴', 'unlockprogress', 'PG'])!
    expect(pg.size).toBe(156)
    for (const [sid, r] of Object.entries(RULES.unlockProgress) as any[]) {
      expect(pg.get(Number(sid)), `解锁 ${sid}`).toBe(Math.max(0, r.target - 1))
      // 关键：不能等于目标值，否则登录时就被判完成，局内什么都不掉
      expect(pg.get(Number(sid))).not.toBe(r.target)
    }
    for (const k of pg.keys()) expect(typeof k).toBe('number')
  })

  it('目标值为 1 的那批差一步就是 0', () => {
    const ones = Object.values(RULES.unlockProgress).filter((r: any) => r.target === 1)
    expect(ones.length).toBe(18)
  })

  it('DN 总是被清空 —— 不清的话 GetWarData 不会把它们带进战斗', async () => {
    const a = await decodeArchive(load())
    const before = getDict(a.root, ['图鉴', 'unlockprogress', 'DN'])!.size
    expect(before).toBeGreaterThan(0)
    const p = planUnlockDoc(a.root, R, base)
    expect(p.writes.some((w) => w.path.endsWith('.DN') && w.desc.includes('必须做'))).toBe(true)
    p.apply()
    expect(getDict(a.root, ['图鉴', 'unlockprogress', 'DN'])!.size).toBe(0)
  })

  it('周目门槛过滤：只写当前周目能进战斗的那些', async () => {
    const a = await decodeArchive(load())
    const p = planUnlockDoc(a.root, R, { ...base, maxRoundLimit: 1 })
    p.apply()
    const pg = getDict(a.root, ['图鉴', 'unlockprogress', 'PG'])!
    expect(pg.size).toBe(119)
    for (const [sid, r] of Object.entries(RULES.unlockProgress) as any[]) {
      if (r.roundLimit > 1) expect(pg.has(Number(sid)), `${sid} 门槛 ${r.roundLimit}`).toBe(false)
    }
    expect(p.warnings.some((w) => w.includes('m_RoundLimit'))).toBe(true)
  })

  it('图鉴默认不动，勾了才清，而且会说明其实没必要', async () => {
    const a = await decodeArchive(load())
    const relicBefore = getDict(a.root, ['图鉴', 'relic', 'I'])!.size
    expect(relicBefore).toBeGreaterThan(0)
    planUnlockDoc(a.root, R, base).apply()
    expect(getDict(a.root, ['图鉴', 'relic', 'I'])!.size).toBe(relicBefore)

    const b = await decodeArchive(load())
    const p = planUnlockDoc(b.root, R, { ...base, clearHandbook: true })
    expect(p.warnings.some((w) => w.includes('没必要'))).toBe(true)
    p.apply()
    expect(getDict(b.root, ['图鉴', 'relic', 'I'])!.size).toBe(0)
    expect(getDict(b.root, ['图鉴', 'weapon', 'I'])!.size).toBe(0)
    expect(getDict(b.root, ['图鉴', 'unlockprogress', 'KMI'])!.size).toBe(0)
  })

  it('新系统会说明它给的是账号解锁不是局内掉落', async () => {
    const a = await decodeArchive(load())
    const p = planUnlockDoc(a.root, R, { ...base, legacy: false, modern: true })
    expect(p.warnings.some((w) => w.includes('不是局内掉落'))).toBe(true)
    p.apply()
    const pv = getDict(a.root, ['图鉴', 'newunlockprogress', 'PV'])!
    expect(pv.size).toBe(81)
    for (const [sid, r] of Object.entries(RULES.newUnlockProgress) as any[]) {
      expect(pv.get(Number(sid))).toBe(Math.max(0, r.target - 1))
    }
  })

  it('写完仍然能编码解码，加密字段照常验签', async () => {
    const a = await decodeArchive(load())
    planUnlockDoc(a.root, R, base).apply()
    const enc = await encodeArchive(a)
    const b = await decodeArchive(enc.bytes)
    for (const f of b.desFields) expect(f.signatureValid).toBe(true)
    const pg = getDict(b.root, ['图鉴', 'unlockprogress', 'PG'])!
    expect(pg.size).toBe(156)
    expect(pg.get(1001)).toBe(RULES.unlockProgress['1001'].target - 1)
    expect(getDict(b.root, ['图鉴', 'unlockprogress', 'DN'])!.size).toBe(0)
  })

  it('两个系统都不勾会给出提示', async () => {
    const a = await decodeArchive(load())
    const p = planUnlockDoc(a.root, R, { ...base, legacy: false, modern: false })
    expect(p.warnings.some((w) => w.includes('都没勾'))).toBe(true)
    expect(p.writes).toHaveLength(0)
  })
})
