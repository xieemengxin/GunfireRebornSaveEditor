// 游戏数据服务
class GameDataService {
  constructor() {
    this.weapons = []
    this.talents = []
    this.inscriptions = []
    this.relics = []
    this.benedictions = []
    this.npcs = []
    this.heroes = []
    this.wands = []
    this.wandComps = []
    this.wandAbilities = []
    this.loaded = false
  }

  // 加载所有游戏数据
  async loadAllData() {
    if (this.loaded) return

    try {
      // 从db文件夹加载数据
      await Promise.all([
        this.loadWeapons(),
        this.loadTalents(),
        this.loadInscriptions(),
        this.loadRelics(),
        this.loadBenedictions(),
        this.loadNPCs(),
        this.loadHeroes(),
        this.loadWands(),
        this.loadWandComps(),
        this.loadWandAbilities()
      ])
      
      this.loaded = true
      console.log('游戏数据加载完成')
    } catch (error) {
      console.error('加载游戏数据失败:', error)
      // 加载失败时使用示例数据
      this.loadSampleData()
    }
  }

  // 加载武器数据
  async loadWeapons() {
    try {
      const response = await fetch('/db/武器_ITEM.json')
      if (response.ok) {
        const data = await response.json()
        this.weapons = this.processWeapons(data)
      }
    } catch (error) {
      console.warn('无法加载武器数据:', error)
    }
  }

  // 加载天赋数据
  async loadTalents() {
    try {
      const response = await fetch('/db/天赋.json')
      if (response.ok) {
        const data = await response.json()
        this.talents = this.processTalents(data)
      }
    } catch (error) {
      console.warn('无法加载天赋数据:', error)
    }
  }

  // 加载铭刻数据
  async loadInscriptions() {
    try {
      const response = await fetch('/db/铭刻.json')
      if (response.ok) {
        const data = await response.json()
        this.inscriptions = this.processInscriptions(data)
      }
    } catch (error) {
      console.warn('无法加载铭刻数据:', error)
    }
  }

  // 加载秘券数据
  async loadRelics() {
    try {
      const response = await fetch('/db/秘券.json')
      if (response.ok) {
        const data = await response.json()
        this.relics = this.processRelics(data)
      }
    } catch (error) {
      console.warn('无法加载秘券数据:', error)
    }
  }

  // 加载灵佑数据
  async loadBenedictions() {
    try {
      const response = await fetch('/db/灵佑.json')
      if (response.ok) {
        const data = await response.json()
        this.benedictions = this.processBenedictions(data)
      }
    } catch (error) {
      console.warn('无法加载灵佑数据:', error)
    }
  }

  // 加载NPC数据
  async loadNPCs() {
    try {
      const response = await fetch('/db/FightNpcData.json')
      if (response.ok) {
        const data = await response.json()
        this.npcs = this.processFightNPCs(data)
      }
    } catch (error) {
      console.warn('无法加载NPC数据:', error)
    }
  }

  // 加载英雄数据
  async loadHeroes() {
    try {
      const response = await fetch('/db/英雄.json')
      if (response.ok) {
        const data = await response.json()
        this.heroes = this.processHeroes(data)
      }
    } catch (error) {
      console.warn('无法加载英雄数据:', error)
    }
  }

  // 加载令牌数据
  async loadWands() {
    try {
      const response = await fetch('/db/S5_Wand.json')
      if (response.ok) {
        const data = await response.json()
        this.wands = this.processWands(data)
      }
    } catch (error) {
      console.warn('无法加载令牌数据:', error)
    }
  }

  // 加载魂玉数据
  async loadWandComps() {
    try {
      const response = await fetch('/db/S5_WandComp.json')
      if (response.ok) {
        const data = await response.json()
        this.wandComps = this.processWandComps(data)
      }
    } catch (error) {
      console.warn('无法加载魂玉数据:', error)
    }
  }

  // 加载令牌词条数据
  async loadWandAbilities() {
    try {
      const response = await fetch('/db/S5_WandAbilityData.json')
      if (response.ok) {
        const data = await response.json()
        this.wandAbilities = this.processWandAbilities(data)
      }
    } catch (error) {
      console.warn('无法加载令牌词条数据:', error)
    }
  }

  // 处理武器数据
  processWeapons(rawData) {
    const processed = []
    for (const [id, item] of Object.entries(rawData)) {
      processed.push({
        id,
        name: item.Name || '未知武器',
        desc: item.Desc || '无描述',
        shape: item.Shape,
        iconID: item.IconID,
        itemType: item.ItemType,
        maxCnt: item.MaxCnt
      })
    }
    return processed
  }

  // 处理天赋数据
  processTalents(rawData) {
    const processed = []
    for (const [id, item] of Object.entries(rawData)) {
      processed.push({
        id,
        name: item.Name || '未知天赋',
        desc: item.Desc || '无描述',
        career: item.Career?.toString() || '0',
        rare: item.Rare?.toString() || '0',
        upLevel: (item.UpLevel || 0) + 1, // 默认至少1级
        type: item.Type || 1,
        iconID: item.IconID,
        talentDescDic: item.TalentDescDic || {}  // 添加等级描述信息
      })
    }
    return processed
  }

  // 处理铭刻数据
  processInscriptions(rawData) {
    const processed = []
    for (const [id, item] of Object.entries(rawData)) {
      processed.push({
        id,
        name: item.Name || '未知铭刻',
        desc: item.Desc?.replace(/#NT#/g, '') || '无描述',
        weight: item.Weight || 0,
        itemType: item.ItemType || 1,
        hurtType: item.HurtType || '',
        limitWeapon: item.LimitWeapon || [],
        excludeWeapon: item.ExcludeWeapon || []
      })
    }
    return processed
  }

  // 处理秘券数据
  processRelics(rawData) {
    const processed = []
    for (const [id, item] of Object.entries(rawData)) {
      // 从ShopInfo中提取ItemQuality
      let quality = 'UNKNOWN'
      if (item.ShopInfo && item.ShopInfo['0'] && item.ShopInfo['0'].ItemQuality) {
        quality = item.ShopInfo['0'].ItemQuality
      }
      
      processed.push({
        id,
        name: item.Name || '未知秘券',
        desc: item.Desc || '无描述',
        quality: quality, // 品质字段
        iconID: item.IconID,
        type: item.Type || 1,
        relicDescInfo: item.RelicDescInfo || {},
        shopInfo: item.ShopInfo || {},
        relicType: item.RelicType
      })
    }
    return processed
  }

  // 处理灵佑数据
  processBenedictions(rawData) {
    const processed = []
    for (const [id, item] of Object.entries(rawData)) {
      processed.push({
        id,
        name: item.Name || '未知灵佑',
        desc: item.Desc || '无描述',
        useHero: item.UseHero?.toString() || '0', // 添加useHero字段
        type: item.Type?.toString() || '1',
        iconID: item.IconID,
        rare: item.Rare?.toString() || '0',
        price: item.Price || 0,
        showHandBook: item.ShowHandBook || 0
      })
    }
    return processed
  }

  // 处理战斗NPC数据 (FightNpcData.json)
  processFightNPCs(rawData) {
    const processed = []
    for (const [categoryId, category] of Object.entries(rawData)) {
      for (const [npcId, npc] of Object.entries(category)) {
        // 根据名称判断NPC类型
        let type = '其他'
        const name = npc.Name || '未知NPC'
        
        if (name.includes('商店') || name.includes('铁匠') || name.includes('工匠')) {
          type = '商店/服务'
        } else if (name.includes('宝箱') || name.includes('金爵') || name.includes('魔盒')) {
          type = '宝箱'
        } else if (name.includes('传送') || name.includes('电梯')) {
          type = '传送'
        } else if (name.includes('挑战') || name.includes('试炼')) {
          type = '挑战'
        } else if (name.includes('护送') || name.includes('目标')) {
          type = '任务'
        }
        
        processed.push({
          id: npcId,
          categoryId,
          name,
          type,
          description: `类别: ${categoryId} - ${name}`
        })
      }
    }
    return processed
  }

  // 处理英雄数据
  processHeroes(rawData) {
    const processed = []
    for (const [id, item] of Object.entries(rawData)) {
      // 确保Career字段正确转换为字符串
      const careerStr = item.Career ? item.Career.toString() : '0'
      
      processed.push({
        id,
        name: item.Name || '未知英雄',
        career: careerStr,
        iconID: item.IconID,
        desc: item.Desc || '无描述',
        shape: item.Shape,
        heroGradeInfo: item.HeroGradeInfo || {}
      })
      
      // 调试输出
      if (item.Name && item.Career) {
        console.log(`英雄: ${item.Name}, 职业ID: ${careerStr}`)
      }
    }
    return processed
  }

  // 处理令牌数据
  processWands(rawData) {
    const processed = []
    for (const [id, item] of Object.entries(rawData)) {
      processed.push({
        id,
        name: item.Name || '未知令牌',
        desc: item.Desc || '无描述',
        iconID: item.IconID,
        isAvailable: item.IsAvailable || 0,
        wandLevelDict: item.WandLevelDict || {},  // 添加等级信息
        tagLst: item.TagLst || [],
        approach: item.Approach || [],
        canDiscard: item.CanDiscard || 0,
        canRecycle: item.CanRecycle || 0
      })
    }
    return processed
  }

  // 处理魂玉数据
  processWandComps(rawData) {
    const processed = []
    for (const [id, item] of Object.entries(rawData)) {
      processed.push({
        id,
        name: item.Name || '未知魂玉',
        desc: item.Desc || '无描述',
        iconID: item.IconID,
        type: item.Type?.toString() || '0',
        compLevelDict: item.CompLevelDict || {},  // 添加等级字典
        tagLst: item.TagLst || [],
        unLock: item.UnLock || 0,
        deployLst: item.DeployLst || [],
        canDiscard: item.CanDiscard || 0,
        canRecycle: item.CanRecycle || 0,
        maxCount: item.MaxCount || 0,
        sortPriority: item.SortPriority || 0
      })
    }
    return processed
  }

  // 处理令牌词条数据
  processWandAbilities(rawData) {
    const processed = []
    for (const [id, item] of Object.entries(rawData)) {
      processed.push({
        id,
        name: item.Name || '未知词条',
        desc: item.Desc || '无描述',
        abilityType: item.AbilityType || 'ABILITY_TYPE_POSITIVE',
        isAvailable: item.IsAvailable || 0
      })
    }
    return processed
  }

  // 分页搜索武器
  searchWeapons(query = '', page = 1, pageSize = 10) {
    let results = this.weapons
    
    if (query) {
      const searchTerm = query.toLowerCase()
      results = results.filter(weapon =>
        weapon.name.toLowerCase().includes(searchTerm) ||
        weapon.id.includes(query) ||
        weapon.desc.toLowerCase().includes(searchTerm)
      )
    }
    
    const total = results.length
    const start = (page - 1) * pageSize
    const end = start + pageSize
    
    return {
      data: results.slice(start, end),
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize)
    }
  }

  // 分页搜索天赋
  searchTalents(query = '', careerFilter = '', page = 1, pageSize = 10) {
    let results = this.talents
    
    if (careerFilter) {
      results = results.filter(talent => talent.career === careerFilter)
    }
    
    if (query) {
      const searchTerm = query.toLowerCase()
      results = results.filter(talent =>
        talent.name.toLowerCase().includes(searchTerm) ||
        talent.id.includes(query) ||
        talent.desc.toLowerCase().includes(searchTerm)
      )
    }
    
    const total = results.length
    const start = (page - 1) * pageSize
    const end = start + pageSize
    
    return {
      data: results.slice(start, end),
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize)
    }
  }

  // 分页搜索铭刻
  searchInscriptions(query = '', page = 1, pageSize = 10) {
    let results = this.inscriptions
    
    if (query) {
      const searchTerm = query.toLowerCase()
      results = results.filter(inscription =>
        inscription.name.toLowerCase().includes(searchTerm) ||
        inscription.id.includes(query) ||
        inscription.desc.toLowerCase().includes(searchTerm)
      )
    }
    
    const total = results.length
    const start = (page - 1) * pageSize
    const end = start + pageSize
    
    return {
      data: results.slice(start, end),
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize)
    }
  }

  // 分页搜索秘券
  searchRelics(query = '', rareFilter = '', page = 1, pageSize = 10) {
    let results = this.relics
    
    if (rareFilter) {
      results = results.filter(relic => relic.rare === rareFilter)
    }
    
    if (query) {
      const searchTerm = query.toLowerCase()
      results = results.filter(relic =>
        relic.name.toLowerCase().includes(searchTerm) ||
        relic.id.includes(query) ||
        relic.desc.toLowerCase().includes(searchTerm)
      )
    }
    
    const total = results.length
    const start = (page - 1) * pageSize
    const end = start + pageSize
    
    return {
      data: results.slice(start, end),
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize)
    }
  }

  // 分页搜索灵佑
  searchBenedictions(query = '', typeFilter = '', page = 1, pageSize = 10) {
    let results = this.benedictions
    
    if (typeFilter) {
      results = results.filter(benediction => benediction.type === typeFilter)
    }
    
    if (query) {
      const searchTerm = query.toLowerCase()
      results = results.filter(benediction =>
        benediction.name.toLowerCase().includes(searchTerm) ||
        benediction.id.includes(query) ||
        benediction.desc.toLowerCase().includes(searchTerm)
      )
    }
    
    const total = results.length
    const start = (page - 1) * pageSize
    const end = start + pageSize
    
    return {
      data: results.slice(start, end),
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize)
    }
  }

  // 分页搜索NPC
  searchNPCs(query = '', page = 1, pageSize = 10) {
    let results = this.npcs
    
    if (query) {
      const searchTerm = query.toLowerCase()
      results = results.filter(npc =>
        npc.name.toLowerCase().includes(searchTerm) ||
        npc.id.includes(query) ||
        npc.categoryId.includes(query)
      )
    }
    
    const total = results.length
    const start = (page - 1) * pageSize
    const end = start + pageSize
    
    return {
      data: results.slice(start, end),
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize)
    }
  }

  // 加载示例数据（用于演示）
  loadSampleData() {
    this.weapons = [
      { id: '1002', name: '铁骑', desc: '三连发，且三连发的第三发子弹必定暴击', shape: 1002, iconID: 1002, itemType: 69633 },
      { id: '1010', name: '突击步枪', desc: '标准突击步枪，平衡的伤害和射速', shape: 1010, iconID: 1010, itemType: 69633 },
      { id: '1402', name: '狙击步枪', desc: '高伤害远程武器', shape: 1402, iconID: 1402, itemType: 69633 }
    ]

    this.talents = [
      { id: '2025', name: '双持大师', desc: '双持期间，增加武器伤害和弹药消耗', career: '101', rare: '0', upLevel: 2 },
      { id: '2026', name: '终末余辉', desc: '弹夹弹药不高于30%（或1发）时，武器伤害增加40%', career: '101', rare: '0', upLevel: 2 }
    ]

    this.inscriptions = [
      { id: '4800', name: '猛攻', desc: '武器基础伤害增加15%', weight: 0, itemType: 1 },
      { id: '4801', name: '神射手', desc: '暴击倍率+0.4x', weight: 10, itemType: 1 }
    ]

    this.relics = [
      { id: '3001', name: '血腥收割', desc: '击杀敌人时恢复生命值', rare: '1' },
      { id: '3002', name: '弹药专家', desc: '增加弹药容量', rare: '0' }
    ]

    this.benedictions = [
      { id: '5001', name: '战神之佑', desc: '增加攻击力和暴击率', type: '1' },
      { id: '5002', name: '守护之光', desc: '提供护盾和伤害减免', type: '2' }
    ]

    this.npcs = [
      { id: '10221', categoryId: '3001', name: '纯血木桩', modelID: 3083, iconID: 6006, dataSID: 1022 },
      { id: '10231', categoryId: '3001', name: '护盾木桩', modelID: 3083, iconID: 6006, dataSID: 1023 }
    ]

    this.loaded = true
  }

  // 获取所有数据的统计信息
  getStats() {
    return {
      weapons: this.weapons.length,
      talents: this.talents.length,
      inscriptions: this.inscriptions.length,
      relics: this.relics.length,
      benedictions: this.benedictions.length,
      npcs: this.npcs.length,
      heroes: this.heroes.length,
      wands: this.wands.length,
      wandComps: this.wandComps.length,
      wandAbilities: this.wandAbilities.length,
      loaded: this.loaded
    }
  }
}

// 创建单例实例
const gameDataService = new GameDataService()

export default gameDataService