import { loadJson, loadJsonOptional } from './loader'
import type { Entry, HeroEntry, SeasonEntry, TaskEntry } from './types'

const num = (v: any, d = 0) => {
  const n = typeof v === 'number' ? v : parseInt(v, 10)
  return Number.isFinite(n) ? n : d
}
const str = (v: any, d = '') => (v === undefined || v === null ? d : String(v))
/** 游戏文案里混着富文本标记：#NT# 是不翻译标记，<sprite .../> 是内嵌图标 */
const clean = (s: string) =>
  s
    .replace(/#NT#/g, '')
    .replace(/#N#/g, '\n')
    .replace(/<sprite[^>]*>/gi, '')
    .replace(/<\/?[a-z][^>]*>/gi, '')
    .trim()

function mapDict<T extends Entry>(
  raw: Record<string, any>,
  fn: (id: string, item: any) => Omit<T, 'id' | 'idText'> & Partial<Pick<T, 'id'>>,
): T[] {
  const out: T[] = []
  for (const [id, item] of Object.entries(raw ?? {})) {
    const base = fn(id, item ?? {})
    out.push({ id: num(id), idText: id, ...base } as T)
  }
  return out
}

export interface RewardEntry extends Entry {
  season: number
  /** 需要达到的赛季等级 */
  level: number
  awards: Array<{ type: string; typeLabel: string; sid: number; num: number }>
  repeat: boolean
}

/** 赛季奖励 / 任务奖励里出现过的全部类型 */
const REWARD_TYPE_LABEL: Record<string, string> = {
  REWARD_GSCASH: '精魄',
  REWARD_EMOTION: '表情',
  REWARD_AVATAR: '头像',
  REWARD_FRAME: '头像框',
  REWARD_ACTION: '候场动作',
  REWARD_WEAPONSKIN: '武器皮肤',
  REWARD_SEASONPACKET: '赛季礼包',
}

export function rewardTypeLabel(t: string) {
  return REWARD_TYPE_LABEL[t] ?? t
}

export interface Catalog {
  heroes: HeroEntry[]
  weapons: Entry[]
  inscriptions: Entry[]
  enhances: Entry[]
  talents: Entry[]
  relics: Entry[]
  benedictions: Entry[]
  npcs: Entry[]
  monsters: Entry[]
  wands: Entry[]
  wandComps: Entry[]
  wandAbilities: Entry[]
  dice: Entry[]
  diceItems: Entry[]
  s7Modules: Entry[]
  s7Crystals: Entry[]
  s7Abilities: Entry[]
  pets: Entry[]
  weaponSkins: Entry[]
  emotions: Entry[]
  borders: Entry[]
  standbyActions: Entry[]
  seasons: SeasonEntry[]
  seasonTasks: Record<number, TaskEntry[]>
  seasonRewards: Record<number, RewardEntry[]>
  seasonShop: Entry[]
  seasonTalents: Entry[]
  attrEnums: Record<string, Record<string, number>>
  unlockData: Entry[]
}

const RARE_LABEL: Record<string, string> = {
  ITEM_QUALITY_WHITE: '普通',
  ITEM_QUALITY_GREEN: '优秀',
  ITEM_QUALITY_BLUE: '稀有',
  ITEM_QUALITY_PURPLE: '史诗',
  ITEM_QUALITY_ORANGE: '传说',
  ITEM_QUALITY_RED: '神话',
}

export function qualityLabel(q: string) {
  return RARE_LABEL[q] ?? q ?? '未知'
}

let catalogPromise: Promise<Catalog> | null = null

export function loadCatalog(): Promise<Catalog> {
  if (!catalogPromise) catalogPromise = build()
  return catalogPromise
}

async function build(): Promise<Catalog> {
  const [
    heroesRaw, weaponsRaw, inscRaw, enhanceRaw, talentRaw, relicRaw, benRaw,
    npcRaw, monsterRaw, wandRaw, compRaw, abilityRaw, diceRaw, diceItemRaw,
    s7ModRaw, s7CryRaw, s7AbRaw, petRaw, skinRaw, emoRaw, borderRaw, standbyRaw,
    seasonRaw, shopRaw, sTalentRaw, attrRaw, unlockRaw, itemCatRaw,
  ] = await Promise.all([
    loadJson('英雄.json'),
    loadJson('武器_ITEM.json'),
    loadJson('铭刻.json'),
    loadJsonOptional('强化.json', {}),
    loadJson('天赋.json'),
    loadJson('秘券.json'),
    loadJson('灵佑.json'),
    loadJsonOptional('FightNpcData.json', {}),
    loadJsonOptional('怪物.json', {}),
    loadJsonOptional('S5_Wand.json', {}),
    loadJsonOptional('S5_WandComp.json', {}),
    loadJsonOptional('S5_WandAbilityData.json', {}),
    loadJsonOptional('S6_DiceAbilityData.json', {}),
    loadJsonOptional('S6_DiceSpecialItemData.json', {}),
    loadJsonOptional('S7_ModuleData.json', {}),
    loadJsonOptional('S7_StoneCrystalData.json', {}),
    loadJsonOptional('S7_StoneAbilityData.json', {}),
    loadJsonOptional('PetData.json', {}),
    loadJsonOptional('武器皮肤.json', {}),
    loadJsonOptional('表情.json', {}),
    loadJsonOptional('边框.json', {}),
    loadJsonOptional('候场动作.json', {}),
    loadJson('SeasonData.json'),
    loadJsonOptional('赛季商店.json', {}),
    loadJsonOptional('赛季天赋_ALL.json', {}),
    loadJsonOptional('属性枚举.json', {}),
    loadJsonOptional('UnlockData.json', {}),
    loadJsonOptional('物品种类_ITEM.json', {}),
  ])

  // 武器的 ItemType 是个大整数码（69633…），物品种类表里有它对应的中文类别
  const itemTypeName = new Map<number, string>()
  for (const v of Object.values(itemCatRaw as Record<string, any>)) {
    const t = num((v as any).ItemType)
    if (t) itemTypeName.set(t, str((v as any).Name))
  }

  const heroes = mapDict<HeroEntry>(heroesRaw, (_id, it) => ({
    name: clean(str(it.Name, '未知英雄')),
    desc: clean(str(it.Desc)),
    career: str(it.Career, '0'),
    iconID: num(it.IconID),
    gradeInfo: it.HeroGradeInfo ?? {},
  }))

  const seasons: SeasonEntry[] = Object.entries(seasonRaw as Record<string, any>)
    .map(([dataId, it]) => ({
      season: num(it.Season),
      dataId: num(dataId),
      name: str(it.SeasonName, '未知赛季'),
      desc: clean(str(it.Desc)),
      maxLevel: num(it.MaxLevel, 999),
      heroIds: (it.HeroIDLst ?? []).map((x: any) => num(x)),
    }))
    .sort((a, b) => a.season - b.season)

  /*
   * 赛季任务有两份数据源：
   *   Season_Task.json      —— 二级结构 {赛季号: {任务ID: ...}}，7 个赛季齐全
   *   Season{N}_Task.json   —— 按赛季分片，只出到 S6
   * 老版本只读分片版，所以 S7 永远是空的。这里以合并版为准，分片版兜底。
   */
  const [mergedTasks, reward12, reward37] = await Promise.all([
    loadJsonOptional('Season_Task.json', {} as Record<string, any>),
    loadJsonOptional('Season_Reward1.json', {} as Record<string, any>),
    loadJsonOptional('Season_Reward2.json', {} as Record<string, any>),
  ])

  const toTasks = (raw: Record<string, any>, season: number) =>
    mapDict<TaskEntry>(raw, (_id, it) => ({
      name: clean(str(it.Desc, '未命名任务')),
      desc: clean(str(it.Desc, '无描述')),
      season,
      difficulty: num(it.Difficulty, 1),
      trip: num(it.Trip),
      award: it.Award ?? {},
      serialNumber: num(it.SerialNumber),
    })).sort((a, b) => a.serialNumber - b.serialNumber || a.id - b.id)

  const seasonTasks: Record<number, TaskEntry[]> = {}
  await Promise.all(
    seasons
      .filter((s) => s.season > 0)
      .map(async (s) => {
        const merged = (mergedTasks as any)[String(s.season)]
        if (merged && Object.keys(merged).length) {
          seasonTasks[s.season] = toTasks(merged, s.season)
          return
        }
        const raw = await loadJsonOptional(`Season${s.season}_Task.json`, {})
        seasonTasks[s.season] = toTasks(raw, s.season)
      }),
  )

  const seasonRewards: Record<number, RewardEntry[]> = {}
  for (const src of [reward12, reward37]) {
    for (const [sk, items] of Object.entries(src as Record<string, any>)) {
      const season = num(sk)
      seasonRewards[season] = mapDict<RewardEntry>(items ?? {}, (_id, it) => {
        const awards = Object.values(it.Award ?? {}).map((a: any) => ({
          type: str(a.Type),
          typeLabel: rewardTypeLabel(str(a.Type)),
          sid: num(a.SID),
          num: num(a.Num),
        }))
        return {
          name: clean(str(it.Desc)) || awards.map((a) => `${a.typeLabel}${a.num > 1 ? ` ×${a.num}` : ''}`).join(' + '),
          desc: clean(str(it.Desc)),
          season,
          level: num(it.Level),
          awards,
          repeat: num(it.isRepeat) === 1,
        }
      }).sort((a, b) => a.level - b.level || a.id - b.id)
    }
  }

  // 战斗 NPC 是两层结构：类别 -> NPC
  const npcs: Entry[] = []
  for (const [categoryId, category] of Object.entries(npcRaw as Record<string, any>)) {
    for (const [npcId, npc] of Object.entries(category as Record<string, any>)) {
      npcs.push({
        id: num(npcId),
        idText: npcId,
        name: clean(str((npc as any).Name, '未知NPC')),
        desc: `类别 ${categoryId}`,
        category: categoryId,
      })
    }
  }

  // 怪物也是两层：场景 -> 怪物
  const monsters: Entry[] = []
  for (const [sceneId, group] of Object.entries(monsterRaw as Record<string, any>)) {
    for (const [mid, m] of Object.entries(group as Record<string, any>)) {
      monsters.push({
        id: num(mid),
        idText: mid,
        name: clean(str((m as any).Name, '未知怪物')),
        desc: `战场 ${sceneId}`,
        scene: sceneId,
        dataSID: num((m as any).DataSID),
        // FightType 是位掩码：低 8 位是 MONSTER_CLASSIFY_*，高位带 WARRIOR_ELITE / WARRIOR_BOSS
        fightType: num((m as any).FightType),
        combatForce: num((m as any).CombatForce),
      })
    }
  }

  return {
    heroes,
    weapons: mapDict(weaponsRaw, (_id, it) => ({
      name: clean(str(it.Name, '未知武器')),
      desc: clean(str(it.Desc)),
      /** 中文类别（步枪 / 霰弹枪 / 法杖…），由 ItemType 反查 */
      category: itemTypeName.get(num(it.ItemType)) ?? `类型${num(it.ItemType)}`,
      /** 铭刻限制比对的是这组标签，不是 WeaponType */
      categoryLabel: (it.CategoryLabel ?? []).map((x: any) => num(x)),
      weaponType: num(it.WeaponType),
      itemType: num(it.ItemType, 1),
      iconID: num(it.IconID),
    })),
    inscriptions: mapDict(inscRaw, (_id, it) => ({
      name: clean(str(it.Name, '未知铭刻')),
      desc: clean(str(it.Desc)),
      itemType: num(it.ItemType, 1),
      weight: num(it.Weight),
      limitWeapon: (it.LimitWeapon ?? []).map((x: any) => num(x)),
      excludeWeapon: (it.ExcludeWeapon ?? []).map((x: any) => num(x)),
      // 这两个装的是武器的 CategoryLabel 标签值（1-26），不是 WeaponType
      limitWeaponType: (it.LimitWeaponType ?? []).map((x: any) => num(x)),
      excludeWeaponType: (it.ExcludeWeaponType ?? []).map((x: any) => num(x)),
    })),
    enhances: mapDict(enhanceRaw, (_id, it) => ({
      name: str(it.Name, '未知强化'),
      desc: Object.values(it.PropertyEnhance ?? {})
        .map((p: any) => p.AddedProperty)
        .filter(Boolean)
        .join(' / '),
      entryIDs: it.EntryIDs ?? [],
      property: Object.values(it.PropertyEnhance ?? {})[0] as any,
    })),
    talents: mapDict(talentRaw, (_id, it) => ({
      name: clean(str(it.Name, '未知天赋')),
      desc: clean(str(it.Desc)),
      career: str(it.Career, '0'),
      rare: str(it.Rare, '0'),
      maxLevel: num(it.UpLevel) + 1,
      levelDesc: it.TalentDescDic ?? {},
    })),
    relics: mapDict(relicRaw, (_id, it) => ({
      name: clean(str(it.Name, '未知秘券')),
      desc: clean(str(it.Desc)),
      quality: str(it.ShopInfo?.['0']?.ItemQuality, 'UNKNOWN'),
      levelDesc: it.RelicDescInfo ?? {},
      relicType: str(it.RelicType),
    })),
    benedictions: mapDict(benRaw, (_id, it) => ({
      name: clean(str(it.Name, '未知灵佑')),
      desc: clean(str(it.Desc)),
      /** 存的是英雄的 Career（101…），不是英雄 ID（201…） */
      useHero: str(it.UseHero, '0'),
      rare: str(it.Rare, '0'),
      price: num(it.Price),
    })),
    npcs,
    monsters,
    wands: mapDict(wandRaw, (_id, it) => ({
      name: clean(str(it.Name, '未知令牌')),
      desc: clean(str(it.Desc)),
      levelDict: it.WandLevelDict ?? {},
      isAvailable: num(it.IsAvailable),
    })),
    wandComps: mapDict(compRaw, (_id, it) => ({
      name: clean(str(it.Name, '未知魂玉')),
      desc: clean(str(it.Desc)),
      levelDict: it.CompLevelDict ?? {},
      maxCount: num(it.MaxCount),
      type: str(it.Type, '0'),
    })),
    wandAbilities: mapDict(abilityRaw, (_id, it) => ({
      name: clean(str(it.Name, '未知词条')),
      desc: clean(str(it.Desc)),
      abilityType: str(it.AbilityType, 'ABILITY_TYPE_POSITIVE'),
    })),
    dice: mapDict(diceRaw, (_id, it) => ({
      name: clean(str(it.Name, '未知骰面')),
      desc: Object.values(it.EntryInfoDict ?? {})
        .map((e: any) => clean(str(e.Desc)))
        .filter(Boolean)[0] ?? '',
      qualities: Object.keys(it.QualityInfo ?? {}).map((q) => num(q)).sort((a, b) => a - b),
      qualityInfo: it.QualityInfo ?? {},
      entryDesc: it.EntryInfoDict ?? {},
    })),
    diceItems: mapDict(diceItemRaw, (_id, it) => ({
      name: str(it.Name, '未知道具'),
      desc: clean(str(it.Desc)),
      cost: num(it.Cost),
      itemType: str(it.ItemType),
    })),
    s7Modules: mapDict(s7ModRaw, (_id, it) => ({
      name: clean(str(it.Name, '未知符石')),
      desc: clean(str(it.DetailLabel ?? it.Desc)),
      qualityInfo: it.QualityInfo ?? {},
      qualities: Object.keys(it.QualityInfo ?? {}).map((q) => num(q)).sort((a, b) => a - b),
      canEquipNum: num(it.CanEquipNum, 1),
    })),
    s7Crystals: mapDict(s7CryRaw, (_id, it) => ({
      name: clean(str(it.Name, '未知符能')),
      desc: str(it.Type),
      type: str(it.Type),
      canRotate: num(it.CanRotate),
      addition: it.AditionInfo ?? [],
    })),
    s7Abilities: mapDict(s7AbRaw, (_id, it) => ({
      name: clean(str(it.Name, '未知词条')),
      desc: clean(str(it.Desc)),
    })),
    pets: mapDict(petRaw, (_id, it) => ({
      name: clean(str(it.Name, '未知宠物')),
      desc: clean(str(it.Describe)),
      quality: str(it.Quality),
      fightType: str(it.FightType),
    })),
    weaponSkins: mapDict(skinRaw, (_id, it) => ({
      name: clean(str(it.SkinName, '未知皮肤')),
      desc: clean(str(it.Desc)),
      quality: str(it.Quality),
      weaponId: num(it.WeaponID),
      isOrigin: num(it.isOrigin),
      defaultLock: num(it.DefaultLock),
    })),
    emotions: mapDict(emoRaw, (_id, it) => ({
      name: clean(str(it.Name, '未知表情')),
      desc: clean(str(it.UnLockDesc)),
      heroId: num(it.HeroID),
      groupID: num(it.groupID),
    })),
    borders: mapDict(borderRaw, (_id, it) => ({
      name: clean(str(it.Name, '未知边框')),
      desc: clean(str(it.UnLockDesc)),
      season: num(it.WhichSeason),
      isFrame: num(it.IsFrame),
    })),
    standbyActions: mapDict(standbyRaw, (_id, it) => ({
      name: clean(str(it.ActionName, '未知动作')),
      desc: clean(str(it.UnlockDesc ?? it.Desc)),
      heroId: num(it.HeroID),
      defaultLock: num(it.DefaultLock),
    })),
    seasons,
    seasonTasks,
    seasonRewards,
    seasonShop: mapDict(shopRaw, (_id, it) => ({
      name: clean(str(it.Name, '未知商品')),
      desc: clean(str(it.Desc)),
      type: str(it.Type),
      award: it.Award ?? {},
    })),
    seasonTalents: mapDict(sTalentRaw, (_id, it) => ({
      name: clean(str(it.Describe, '赛季天赋')),
      desc: clean(str(it.Describe)),
      grade: num(it.Grade),
      belongSeason: num(it.BelongSeason),
    })),
    attrEnums: attrRaw as Record<string, Record<string, number>>,
    unlockData: mapDict(unlockRaw, (_id, it) => ({
      name: clean(str(it.UnlockDesc, '未知解锁')),
      desc: clean(str(it.UnlockDesc)),
      type: num(it.Type),
      unlockInfo: it.UnlockInfo ?? {},
    })),
  }
}
