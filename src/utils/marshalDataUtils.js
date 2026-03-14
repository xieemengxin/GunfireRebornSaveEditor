/**
 * Marshal数据格式处理工具
 * 处理真实Marshal数据与前端显示格式之间的转换
 */

/**
 * 将JSON转换后的tuple格式转换为真实的marshal格式
 * @param {any} value - 需要转换的值
 * @returns {any} - 转换后的值
 */
export function convertToMarshalFormat(value) {
  if (Array.isArray(value)) {
    return value.map(item => convertToMarshalFormat(item))
  } else if (value && typeof value === 'object') {
    // 处理JSON转换后的tuple格式
    if (value.__type__ === 'tuple' && Array.isArray(value.data)) {
      return value.data.map(item => convertToMarshalFormat(item))
    }

    // 处理普通对象
    const result = {}
    for (const [key, val] of Object.entries(value)) {
      // 处理JSON转换后的tuple键
      if (key.startsWith('__tuple__')) {
        // 从 "__tuple__(4, 1003334715)" 提取为 "(4, 1003334715)"
        const tupleMatch = key.match(/^__tuple__\((.+)\)$/)
        if (tupleMatch) {
          const newKey = `(${tupleMatch[1]})`
          result[newKey] = convertToMarshalFormat(val)
        } else {
          result[key] = convertToMarshalFormat(val)
        }
      } else {
        result[key] = convertToMarshalFormat(val)
      }
    }
    return result
  }
  return value
}

/**
 * 将真实的marshal格式转换为前端显示格式
 * @param {any} value - 需要转换的值
 * @returns {any} - 转换后的值
 */
export function convertFromMarshalFormat(value) {
  if (Array.isArray(value)) {
    // 检查是否是tuple数据（简单启发式：小数组且都是数字）
    if (value.length <= 4 && value.every(item => typeof item === 'number')) {
      return {
        __type__: 'tuple',
        data: value
      }
    }
    return value.map(item => convertFromMarshalFormat(item))
  } else if (value && typeof value === 'object') {
    const result = {}
    for (const [key, val] of Object.entries(value)) {
      // 处理tuple键格式
      if (key.match(/^\(.+\)$/)) {
        // 从 "(4, 1003334715)" 转换为 "__tuple__(4, 1003334715)"
        const tupleContent = key.slice(1, -1) // 移除括号
        const newKey = `__tuple__(${tupleContent})`
        result[newKey] = convertFromMarshalFormat(val)
      } else {
        result[key] = convertFromMarshalFormat(val)
      }
    }
    return result
  }
  return value
}

/**
 * 创建赛季数据的键
 * @param {number} seasonId - 赛季ID
 * @param {number} playerId - 玩家ID
 * @returns {string} - marshal格式的键
 */
export function createSeasonKey(seasonId, playerId) {
  return `(${seasonId}, ${playerId})`
}

/**
 * 解析赛季数据的键
 * @param {string} key - 键字符串
 * @returns {object|null} - {seasonId, playerId} 或 null
 */
export function parseSeasonKey(key) {
  const match = key.match(/^\((\d+),\s*(\d+)\)$/)
  if (match) {
    return {
      seasonId: parseInt(match[1]),
      playerId: parseInt(match[2])
    }
  }
  return null
}

/**
 * 创建tuple值（用于API调用）
 * @param {...any} values - tuple的值
 * @returns {Array} - 数组格式（后端会转换为tuple）
 */
export function createTuple(...values) {
  return values
}

/**
 * 获取tuple值
 * @param {any} tupleData - tuple数据
 * @returns {Array} - 解析后的数组
 */
export function getTupleValue(tupleData) {
  if (Array.isArray(tupleData)) {
    return tupleData
  } else if (tupleData && typeof tupleData === 'object' && tupleData.__type__ === 'tuple') {
    return tupleData.data || []
  }
  return []
}

/**
 * 检查值是否为tuple格式
 * @param {any} value - 要检查的值
 * @returns {boolean} - 是否为tuple
 */
export function isTupleFormat(value) {
  return value && typeof value === 'object' && value.__type__ === 'tuple' && Array.isArray(value.data)
}

/**
 * 为特定字段创建正确的API操作
 * @param {string} operation - 操作类型 (set/add/delete)
 * @param {string} path - 字段路径
 * @param {any} value - 值
 * @returns {object} - API操作对象
 */
export function createApiOperation(operation, path, value) {
  // 修正路径中的键格式
  const correctedPath = path.replace(/__tuple__\(([^)]+)\)/g, '($1)')

  // 转换值为marshal格式
  const marshalValue = convertToMarshalFormat(value)

  return {
    operation,
    path: correctedPath,
    value: marshalValue
  }
}

/**
 * 武器强化数据处理
 */
export const WeaponEnhanceUtils = {
  /**
   * 创建强化配置
   * @param {number} enhanceId - 强化ID
   * @param {string} attrName - 属性名
   * @param {number} value - 数值
   * @param {number} secondary - 次要值（通常为0）
   * @returns {object} - 强化配置对象
   */
  createEnhance(enhanceId, attrName, value, secondary = 0) {
    return {
      [enhanceId]: {
        [attrName]: createTuple(value, secondary)
      }
    }
  },

  /**
   * 获取强化数值
   * @param {object} enhanceData - 强化数据
   * @returns {number} - 强化数值
   */
  getEnhanceValue(enhanceData) {
    if (!enhanceData) return 0

    for (const [enhanceId, enhanceConfig] of Object.entries(enhanceData)) {
      for (const [attrName, attrValue] of Object.entries(enhanceConfig)) {
        const tupleValue = getTupleValue(attrValue)
        return tupleValue[0] || 0
      }
    }
    return 0
  }
}

/**
 * 令牌数据处理
 */
export const WandUtils = {
  /**
   * 创建令牌配置
   * @param {number} wandSID - 令牌SID
   * @param {Array} components - 组件列表 [[slot, compId], ...]
   * @param {Array} heroes - 适用英雄列表
   * @returns {object} - 令牌配置对象
   */
  createWandConfig(wandSID, components = [], heroes = []) {
    return {
      Idx: 1,
      WandSID: wandSID,
      WandComp: components.map(comp => createTuple(comp[0], comp[1])),
      lstHero: heroes
    }
  },

  /**
   * 创建令牌能力
   * @param {number} abilityId - 能力ID
   * @param {number} quality - 品质
   * @param {number} value - 数值
   * @returns {Array} - 能力tuple
   */
  createWandAbility(abilityId, quality, value) {
    return createTuple(abilityId, quality, value)
  }
}

/**
 * 赛季数据处理
 */
export const SeasonUtils = {
  /**
   * 创建赛季奖励数据
   * @param {number} seasonGrade - 赛季等级
   * @param {number} currentExp - 当前经验
   * @param {object} rewardCollection - 奖励收集状态
   * @returns {object} - 赛季奖励对象
   */
  createSeasonReward(seasonGrade = 0, currentExp = 0, rewardCollection = {}) {
    return {
      RC: rewardCollection,
      SG: seasonGrade,
      SGC: seasonGrade,
      CE: currentExp,
      RG: seasonGrade
    }
  },

  /**
   * 创建赛季任务数据
   * @param {object} completedTasks - 已完成任务 {taskId: timestamp}
   * @param {object} uncompletedTasks - 未完成任务
   * @param {object} taskItems - 任务物品
   * @returns {object} - 赛季任务对象
   */
  createSeasonTask(completedTasks = {}, uncompletedTasks = {}, taskItems = {}) {
    return {
      UNT: uncompletedTasks,
      DT: completedTasks,
      WDT: {},
      TI: taskItems,
      CT: {}
    }
  }
}