<template>
  <div class="s7-module-generator">
    <el-row :gutter="20">
      <!-- 左侧：符石和符能列表 -->
      <el-col :span="8">
        <!-- 符石列表 -->
        <el-card class="module-card">
          <template #header>
            <div class="card-header">
              <span>符石列表</span>
              <el-input
                v-model="moduleSearchText"
                placeholder="搜索符石"
                clearable
                style="width: 200px;"
              />
            </div>
          </template>
          <div class="item-list">
            <div
              v-for="module in filteredModules"
              :key="module.id"
              class="list-item module-item"
              draggable="true"
              @dragstart="handleModuleDragStart($event, module)"
            >
              <div class="item-info">
                <el-tag type="primary" size="small">{{ module.id }}</el-tag>
                <span class="item-name">{{ module.name }}</span>
              </div>
              <div class="item-levels">
                <el-tag
                  v-for="(level, idx) in module.levels"
                  :key="idx"
                  size="small"
                  :type="getLevelTagType(idx)"
                  style="margin-right: 3px;"
                >
                  Lv{{ level.level }}: {{ level.minPoint }}能量
                </el-tag>
              </div>
            </div>
          </div>
        </el-card>

        <!-- 符能列表 -->
        <el-card class="crystal-card" style="margin-top: 20px;">
          <template #header>
            <div class="card-header">
              <span>符能列表</span>
              <el-input
                v-model="crystalSearchText"
                placeholder="搜索符能"
                clearable
                style="width: 200px;"
              />
            </div>
          </template>
          <div class="item-list">
            <div
              v-for="crystal in filteredCrystals"
              :key="crystal.id"
              class="list-item crystal-item"
              draggable="true"
              @dragstart="handleCrystalDragStart($event, crystal)"
            >
              <div class="item-info">
                <el-tag type="success" size="small">{{ crystal.id }}</el-tag>
                <span class="item-name">{{ crystal.name }}</span>
                <el-tag v-if="crystal.canRotate" type="warning" size="small">可旋转</el-tag>
              </div>
              <div class="crystal-energy">
                <span v-for="(pos, idx) in crystal.positions" :key="idx" class="energy-info">
                  ({{ pos.x }},{{ pos.y }}): {{ pos.minPoint }}-{{ pos.maxPoint }}
                </span>
              </div>
            </div>
          </div>
        </el-card>
      </el-col>

      <!-- 右侧：4x4预览方格 -->
      <el-col :span="16">
        <el-card class="grid-card">
          <template #header>
            <div class="card-header">
              <span>符石符能预览 (4x4)</span>
              <el-space>
                <el-button size="small" @click="clearGrid">清空方格</el-button>
                <el-button size="small" type="primary" @click="generateScript">生成脚本</el-button>
              </el-space>
            </div>
          </template>

          <div class="grid-container">
            <!-- 4x4 方格 -->
            <div class="grid">
              <div
                v-for="(cell, index) in grid"
                :key="index"
                class="grid-cell"
                :class="getCellClass(cell)"
                :style="getCellStyle(cell)"
                @dragover.prevent
                @drop="handleDrop($event, index)"
                @click="handleCellClick(index)"
              >
                <!-- 符能显示 -->
                <div
                  v-if="cell.crystal"
                  class="cell-crystal"
                  draggable="true"
                  @dragstart.stop="handleCellCrystalDragStart($event, index)"
                >
                  <div class="crystal-name">{{ cell.crystal.name }}</div>
                  <div class="crystal-rotation">
                    旋转: {{ cell.rotation }}°
                  </div>
                  <el-button
                    size="small"
                    type="danger"
                    circle
                    class="remove-btn"
                    @click.stop="removeCrystal(index)"
                  >
                    ×
                  </el-button>
                  <el-button
                    v-if="cell.crystal.canRotate"
                    size="small"
                    type="warning"
                    circle
                    class="rotate-btn"
                    @click.stop="rotateCrystal(index)"
                  >
                    ↻
                  </el-button>
                </div>

                <!-- 符石显示 -->
                <div
                  v-if="cell.module"
                  class="cell-module"
                  draggable="true"
                  @dragstart.stop="handleCellModuleDragStart($event, index)"
                >
                  <div class="module-name">{{ cell.module.name }}</div>
                  <div
                    class="module-level"
                    :style="{ color: getModuleLevelColor(getModuleActiveLevel(cell)) }"
                  >
                    Lv{{ getModuleActiveLevel(cell) }}
                  </div>
                  <el-button
                    size="small"
                    type="danger"
                    circle
                    class="remove-btn"
                    @click.stop="removeModule(index)"
                  >
                    ×
                  </el-button>
                </div>

                <!-- 能量显示 -->
                <div class="cell-energy">
                  <span v-if="cell.energy > 0" class="energy-value">
                    {{ cell.energy }}
                  </span>
                </div>

                <!-- 坐标显示 -->
                <div class="cell-coord">
                  {{ getCellCoord(index) }}
                </div>
              </div>
            </div>

            <!-- 统计信息 -->
            <el-card style="margin-top: 20px;">
              <template #header>统计信息</template>
              <el-descriptions :column="2" border>
                <el-descriptions-item label="符能数量">{{ crystalCount }}</el-descriptions-item>
                <el-descriptions-item label="符石数量">{{ moduleCount }}</el-descriptions-item>
                <el-descriptions-item label="总能量">{{ totalEnergy }}</el-descriptions-item>
                <el-descriptions-item label="激活等级">{{ activeModuleLevels }}</el-descriptions-item>
              </el-descriptions>
            </el-card>

            <!-- 能量等级色阶 -->
            <el-card style="margin-top: 20px;">
              <template #header>
                <span>能量等级色阶</span>
              </template>
              <div class="energy-legend">
                <div
                  v-for="level in 11"
                  :key="level - 1"
                  class="energy-legend-item"
                  :style="{ backgroundColor: getEnergyColor(level - 1) }"
                >
                  <span class="energy-legend-label">{{ level - 1 }}</span>
                </div>
              </div>
            </el-card>
          </div>
        </el-card>
      </el-col>
    </el-row>

    <!-- 脚本生成对话框 -->
    <el-dialog v-model="showScriptDialog" title="生成的脚本" width="800px">
      <el-form :model="scriptParams" label-width="120px" style="margin-bottom: 20px;">
        <el-form-item label="英雄ID" required>
          <el-input
            v-model.number="scriptParams.heroId"
            placeholder="请输入英雄ID"
            type="number"
          />
        </el-form-item>
        <el-form-item label="符石起始点数" required>
          <el-input-number
            v-model="scriptParams.defaultSP"
            :min="0"
            :max="30"
            placeholder="0-30"
          />
          <span style="margin-left: 10px; color: #909399;">有效范围: 0-30</span>
        </el-form-item>

        <el-divider content-position="left">符能配置</el-divider>

        <el-form-item label="突破点数限制">
          <el-switch
            v-model="scriptParams.breakLimit"
            active-text="开启"
            inactive-text="关闭"
          />
          <span style="margin-left: 10px; color: #909399;">
            {{ scriptParams.breakLimit ? '突破模式：可设置更高点数' : '普通模式：3-8点' }}
          </span>
        </el-form-item>

        <el-form-item label="符能总点数" required>
          <el-input-number
            v-model="scriptParams.defaultTP"
            :min="scriptParams.breakLimit ? 3 : 3"
            :max="scriptParams.breakLimit ? 999 : 8"
            placeholder="3-8"
          />
          <span style="margin-left: 10px; color: #909399;">
            {{ scriptParams.breakLimit ? '有效范围: 3-999' : '有效范围: 3-8' }}
          </span>
        </el-form-item>

        <el-form-item v-if="scriptParams.breakLimit" label="最大点数上限">
          <el-input-number
            v-model="scriptParams.targetMaxPoint"
            :min="1"
            :max="9999"
            placeholder="默认 999"
          />
          <span style="margin-left: 10px; color: #909399;">
            突破模式下的点数上限 (默认 999)
          </span>
        </el-form-item>

        <el-form-item>
          <el-button type="primary" @click="updateGeneratedScript">生成脚本</el-button>
        </el-form-item>
      </el-form>

      <el-input
        v-model="generatedScript"
        type="textarea"
        :rows="15"
        readonly
      />
      <template #footer>
        <el-button @click="showScriptDialog = false">关闭</el-button>
        <el-button type="primary" @click="copyScript">复制脚本</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import gameDataService from '@/services/gameData'

// 数据
const moduleSearchText = ref('')
const crystalSearchText = ref('')
const showScriptDialog = ref(false)
const generatedScript = ref('')

// 脚本生成参数
const scriptParams = ref({
  heroId: null,
  defaultSP: 0,        // 符石起始点数，默认0
  defaultTP: 5,        // 符能总点数，默认5
  breakLimit: false,   // 是否突破符能点数限制
  targetMaxPoint: 999  // 突破限制时的目标最大点数
})

// 符石和符能数据
const modules = ref([])
const crystals = ref([])

// 4x4方格数据
const grid = ref(Array(16).fill(null).map(() => ({
  crystal: null,     // 符能
  module: null,      // 符石
  energy: 0,         // 能量值
  rotation: 0        // 旋转角度 (0, 90, 180, 270)
})))

// 拖拽状态
const draggedItem = ref(null)
const draggedType = ref(null) // 'module' or 'crystal'
const draggedFromIndex = ref(null) // 记录从哪个格子拖出的

// 过滤后的数据
const filteredModules = computed(() => {
  if (!moduleSearchText.value) return modules.value
  const search = moduleSearchText.value.toLowerCase()
  return modules.value.filter(m =>
    m.name.toLowerCase().includes(search) ||
    m.id.toString().includes(search)
  )
})

const filteredCrystals = computed(() => {
  if (!crystalSearchText.value) return crystals.value
  const search = crystalSearchText.value.toLowerCase()
  return crystals.value.filter(c =>
    c.name.toLowerCase().includes(search) ||
    c.id.toString().includes(search)
  )
})

// 统计信息
const crystalCount = computed(() => {
  return grid.value.filter(cell => cell.crystal !== null).length
})

const moduleCount = computed(() => {
  return grid.value.filter(cell => cell.module !== null).length
})

const totalEnergy = computed(() => {
  return grid.value.reduce((sum, cell) => sum + cell.energy, 0)
})

const activeModuleLevels = computed(() => {
  const levels = grid.value
    .filter(cell => cell.module !== null)
    .map(cell => getModuleActiveLevel(cell))
  return levels.join(', ') || '无'
})

// 生命周期
onMounted(async () => {
  await loadData()
})

// 加载数据
const loadData = async () => {
  try {
    await gameDataService.loadS7Data()
    modules.value = gameDataService.s7Modules
    crystals.value = gameDataService.s7Crystals
    console.log('S7数据加载完成:', {
      modules: modules.value.length,
      crystals: crystals.value.length
    })
  } catch (error) {
    console.error('加载S7数据失败:', error)
    ElMessage.error('加载S7数据失败')
  }
}

// 拖拽处理
const handleModuleDragStart = (event, module) => {
  draggedItem.value = module
  draggedType.value = 'module'
  draggedFromIndex.value = null
  event.dataTransfer.effectAllowed = 'copy'
}

const handleCrystalDragStart = (event, crystal) => {
  draggedItem.value = crystal
  draggedType.value = 'crystal'
  draggedFromIndex.value = null
  event.dataTransfer.effectAllowed = 'copy'
}

// 从格子中拖动符石
const handleCellModuleDragStart = (event, index) => {
  const cell = grid.value[index]
  if (!cell.module) return

  draggedItem.value = cell.module
  draggedType.value = 'module-from-grid'
  draggedFromIndex.value = index
  event.dataTransfer.effectAllowed = 'move'
}

// 从格子中拖动符能
const handleCellCrystalDragStart = (event, index) => {
  const cell = grid.value[index]
  if (!cell.crystal) return

  draggedItem.value = cell.crystal
  draggedType.value = 'crystal-from-grid'
  draggedFromIndex.value = index
  event.dataTransfer.effectAllowed = 'move'
}

const handleDrop = (event, index) => {
  event.preventDefault()

  if (!draggedItem.value || !draggedType.value) return

  const cell = grid.value[index]

  // 处理符能拖动
  if (draggedType.value === 'crystal') {
    // 从列表拖入新符能
    if (cell.crystal) {
      ElMessage.warning('该格子已有符能')
      return
    }
    cell.crystal = { ...draggedItem.value }
    cell.rotation = 0
    recalculateEnergy()
  } else if (draggedType.value === 'crystal-from-grid') {
    // 从格子移动符能
    if (draggedFromIndex.value === index) {
      // 拖回原位置，不做任何操作
      draggedItem.value = null
      draggedType.value = null
      draggedFromIndex.value = null
      return
    }

    if (cell.crystal) {
      ElMessage.warning('该格子已有符能，无法移动到此处')
      draggedItem.value = null
      draggedType.value = null
      draggedFromIndex.value = null
      return
    }

    // 移动符能到新位置
    const fromCell = grid.value[draggedFromIndex.value]
    cell.crystal = fromCell.crystal
    cell.rotation = fromCell.rotation

    // 清空原位置
    fromCell.crystal = null
    fromCell.rotation = 0

    recalculateEnergy()
  } else if (draggedType.value === 'module') {
    // 从列表拖入新符石
    if (cell.module) {
      ElMessage.warning('该格子已有符石')
      return
    }
    cell.module = { ...draggedItem.value }
  } else if (draggedType.value === 'module-from-grid') {
    // 从格子移动符石
    if (draggedFromIndex.value === index) {
      // 拖回原位置，不做任何操作
      draggedItem.value = null
      draggedType.value = null
      draggedFromIndex.value = null
      return
    }

    if (cell.module) {
      // 交换两个符石的位置
      const fromCell = grid.value[draggedFromIndex.value]
      const tempModule = cell.module
      cell.module = fromCell.module
      fromCell.module = tempModule
      ElMessage.success('符石已交换位置')
    } else {
      // 移动符石到新位置
      const fromCell = grid.value[draggedFromIndex.value]
      cell.module = fromCell.module
      fromCell.module = null
      ElMessage.success('符石已移动')
    }
  }

  draggedItem.value = null
  draggedType.value = null
  draggedFromIndex.value = null
}

const handleCellClick = (index) => {
  // 点击空白处或已有内容的格子时的处理
  console.log('Clicked cell:', index, grid.value[index])
}

// 移除符能
const removeCrystal = (index) => {
  grid.value[index].crystal = null
  grid.value[index].rotation = 0
  recalculateEnergy()
}

// 移除符石
const removeModule = (index) => {
  grid.value[index].module = null
}

// 旋转符能
const rotateCrystal = (index) => {
  const cell = grid.value[index]
  if (!cell.crystal || !cell.crystal.canRotate) return

  cell.rotation = (cell.rotation + 90) % 360
  recalculateEnergy()
}

// 清空方格
const clearGrid = () => {
  grid.value = Array(16).fill(null).map(() => ({
    crystal: null,
    module: null,
    energy: 0,
    rotation: 0
  }))
}

// 重新计算能量分布
const recalculateEnergy = () => {
  // 先清空所有能量
  grid.value.forEach(cell => {
    cell.energy = 0
  })

  // 遍历每个有符能的格子
  grid.value.forEach((cell, index) => {
    if (!cell.crystal) return

    const baseX = index % 4
    const baseY = Math.floor(index / 4)

    // 根据旋转角度调整坐标
    cell.crystal.positions.forEach(pos => {
      const rotatedPos = rotatePosition(pos.x, pos.y, cell.rotation)
      const targetX = baseX + rotatedPos.x
      const targetY = baseY + rotatedPos.y

      // 检查目标位置是否在4x4范围内
      if (targetX >= 0 && targetX < 4 && targetY >= 0 && targetY < 4) {
        const targetIndex = targetY * 4 + targetX
        // 使用MaxPoint作为能量值（简化版，可以根据需要调整）
        grid.value[targetIndex].energy += pos.maxPoint
      }
    })
  })
}

// 旋转坐标
const rotatePosition = (x, y, rotation) => {
  switch (rotation) {
    case 0:
      return { x, y }
    case 90:
      return { x: -y, y: x }
    case 180:
      return { x: -x, y: -y }
    case 270:
      return { x: y, y: -x }
    default:
      return { x, y }
  }
}

// 获取符石激活等级
const getModuleActiveLevel = (cell) => {
  if (!cell.module) return 0

  const energy = cell.energy
  const levels = cell.module.levels || []

  let activeLevel = 0
  for (const level of levels) {
    if (energy >= level.minPoint) {
      activeLevel = level.level
    } else {
      break
    }
  }

  return activeLevel
}

// 获取符石等级对应的颜色
const getModuleLevelColor = (level) => {
  const colors = {
    0: '#909399',   // 灰色 - 未激活
    1: '#409eff',   // 蓝色 - 1级
    2: '#67c23a',   // 绿色 - 2级
    3: '#e6a23c',   // 橙色 - 3级
    4: '#f56c6c',   // 红色 - 4级
    5: '#c71585'    // 深红/紫红 - 5级及以上
  }

  // 5级及以上使用同一颜色
  if (level >= 5) {
    return colors[5]
  }

  return colors[level] || colors[0]
}

// 获取能量对应的颜色
const getEnergyColor = (energy) => {
  const colors = {
    0: '#f5f5f5',   // 灰白 - 无能量
    1: '#e3f2fd',   // 极浅蓝
    2: '#bbdefb',   // 浅蓝
    3: '#90caf9',   // 蓝色
    4: '#64b5f6',   // 中蓝
    5: '#42a5f5',   // 亮蓝
    6: '#26c6da',   // 青色
    7: '#66bb6a',   // 绿色
    8: '#ffa726',   // 橙色
    9: '#ff7043',   // 深橙
    10: '#f44336'   // 红色
  }

  // 如果能量超过10，使用更深的红色
  if (energy > 10) {
    return '#d32f2f'
  }

  return colors[energy] || colors[0]
}

// 获取格子样式类
const getCellClass = (cell) => {
  const classes = []
  if (cell.crystal) classes.push('has-crystal')
  if (cell.module) classes.push('has-module')
  if (cell.energy > 0) classes.push('has-energy')
  return classes.join(' ')
}

// 获取格子的内联样式（用于能量颜色）
const getCellStyle = (cell) => {
  if (cell.energy > 0) {
    return {
      backgroundColor: getEnergyColor(cell.energy)
    }
  }
  return {}
}

// 获取格子坐标
const getCellCoord = (index) => {
  const x = index % 4
  const y = Math.floor(index / 4)
  return `(${x},${y})`
}

// 获取等级标签类型
const getLevelTagType = (levelIndex) => {
  const types = ['info', 'success', 'warning', 'danger', 'primary']
  return types[levelIndex % types.length]
}

// 生成脚本
const generateScript = () => {
  // 检查是否有符石或符能
  const hasModules = grid.value.some(cell => cell.module !== null)
  const hasCrystals = grid.value.some(cell => cell.crystal !== null)

  if (!hasModules && !hasCrystals) {
    ElMessage.warning('请先配置符石或符能')
    return
  }

  // 打开对话框并生成初始脚本
  showScriptDialog.value = true
  updateGeneratedScript()
}

// 更新生成的脚本
const updateGeneratedScript = () => {
  const { heroId, defaultSP, defaultTP, breakLimit, targetMaxPoint } = scriptParams.value

  // 验证参数
  if (!heroId) {
    generatedScript.value = '-- 请先填写英雄ID'
    return
  }

  if (defaultSP < 0 || defaultSP > 30) {
    generatedScript.value = '-- 符石起始点数范围必须在 0-30 之间'
    return
  }

  // 根据是否突破限制验证 TP 范围
  if (breakLimit) {
    if (defaultTP < 3 || defaultTP > 999) {
      generatedScript.value = '-- 突破模式下符能总点数范围必须在 3-999 之间'
      return
    }
    if (targetMaxPoint < 1 || targetMaxPoint > 9999) {
      generatedScript.value = '-- 最大点数上限范围必须在 1-9999 之间'
      return
    }
  } else {
    if (defaultTP < 3 || defaultTP > 8) {
      generatedScript.value = '-- 普通模式下符能总点数范围必须在 3-8 之间'
      return
    }
  }

  let script = '-- S7 符石符能配置脚本\n'
  script += `-- 生成时间: ${new Date().toLocaleString()}\n`
  script += breakLimit ? '-- 模式: 突破限制模式\n\n' : '-- 模式: 普通模式\n\n'
  script += 'require("Utils")\n\n'

  // 收集所有符能和符石
  const crystals = []
  const modules = []

  grid.value.forEach((cell, index) => {
    if (cell.crystal) {
      crystals.push({
        id: cell.crystal.id,
        name: cell.crystal.name,
        index,
        rotation: cell.rotation
      })
    }
    if (cell.module) {
      modules.push({
        id: cell.module.id,
        name: cell.module.name,
        index,
        energy: cell.energy,
        level: getModuleActiveLevel(cell)
      })
    }
  })

  // 生成符能配置
  if (crystals.length > 0) {
    script += '-- ========== 符能配置 ==========\n'
    script += `-- 共 ${crystals.length} 个符能\n`
    if (breakLimit) {
      script += `-- 突破模式: TP=${defaultTP}, 最大上限=${targetMaxPoint}\n\n`
    } else {
      script += `-- 普通模式: TP=${defaultTP} (3-8)\n\n`
    }

    crystals.forEach(crystal => {
      const x = crystal.index % 4
      const y = Math.floor(crystal.index / 4)
      script += `-- ${crystal.name} - 位置(${x},${y}), 旋转${crystal.rotation}°\n`

      if (breakLimit) {
        script += `Utils.AddS7Crystal(${heroId}, ${crystal.id}, ${defaultTP}, true, ${targetMaxPoint})\n\n`
      } else {
        script += `Utils.AddS7Crystal(${heroId}, ${crystal.id}, ${defaultTP})\n\n`
      }
    })
  }

  // 生成符石配置
  if (modules.length > 0) {
    script += '-- ========== 符石配置 ==========\n'
    script += `-- 共 ${modules.length} 个符石\n\n`

    modules.forEach(module => {
      const x = module.index % 4
      const y = Math.floor(module.index / 4)
      script += `-- ${module.name} - 位置(${x},${y}), 当前能量:${module.energy}, 激活等级:Lv${module.level}\n`
      script += `Utils.AddS7Module(${heroId}, ${module.id}, 1, ${defaultSP})\n\n`
    })
  }

  script += '-- ========== 参数说明 ==========\n'
  script += '-- Utils.AddS7Module(heroId, iModuleSID, iQuality, iStartPoint)\n'
  script += '--   iModuleSID: 符石ID\n'
  script += '--   iQuality: 品质，固定为1\n'
  script += '--   iStartPoint: 起始点数，有效范围 0-30\n\n'
  script += '-- Utils.AddS7Crystal(heroId, iCrystalSID, iTotalPoint, bBreakLimit, iTargetMaxPoint)\n'
  script += '--   iCrystalSID: 符能ID\n'
  script += '--   iTotalPoint: 总点数\n'
  script += '--   bBreakLimit: 是否突破限制 (可选，默认 false)\n'
  script += '--   iTargetMaxPoint: 突破限制时的最大点数 (可选，默认 999)\n'
  script += '--   普通模式: iTotalPoint 范围 3-8\n'
  script += '--   突破模式: iTotalPoint 可达 999，需设置 bBreakLimit=true\n'

  generatedScript.value = script
}

// 复制脚本
const copyScript = async () => {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(generatedScript.value)
    } else {
      const textarea = document.createElement('textarea')
      textarea.value = generatedScript.value
      textarea.style.position = 'fixed'
      textarea.style.left = '-9999px'
      document.body.appendChild(textarea)
      textarea.select()
      document.execCommand('copy')
      document.body.removeChild(textarea)
    }
    ElMessage.success('脚本已复制到剪贴板')
  } catch (err) {
    ElMessage.error('复制失败')
  }
}
</script>

<style scoped>
.s7-module-generator {
  padding: 20px;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.item-list {
  max-height: 400px;
  overflow-y: auto;
}

.list-item {
  padding: 12px;
  margin-bottom: 8px;
  border: 1px solid #e4e7ed;
  border-radius: 4px;
  cursor: move;
  transition: all 0.3s;
}

.list-item:hover {
  border-color: #409eff;
  background-color: #f5f7fa;
}

.module-item {
  border-left: 3px solid #409eff;
}

.crystal-item {
  border-left: 3px solid #67c23a;
}

.item-info {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}

.item-name {
  font-weight: bold;
  flex: 1;
}

.item-levels, .crystal-energy {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  font-size: 12px;
  color: #606266;
}

.energy-info {
  background-color: #f0f9ff;
  padding: 2px 6px;
  border-radius: 3px;
  margin-right: 4px;
}

.grid-container {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.grid {
  display: grid;
  grid-template-columns: repeat(4, 120px);
  grid-template-rows: repeat(4, 120px);
  gap: 4px;
  margin-bottom: 20px;
}

.grid-cell {
  position: relative;
  border: 2px solid #dcdfe6;
  border-radius: 4px;
  background-color: #ffffff;
  transition: all 0.3s;
  display: flex;
  align-items: center;
  justify-content: center;
}

.grid-cell:hover {
  border-color: #409eff;
  box-shadow: 0 2px 8px rgba(64, 158, 255, 0.2);
}

.grid-cell.has-crystal {
  border: 3px solid #67c23a;
}

.grid-cell.has-module {
  border: 3px solid #409eff;
}

.grid-cell.has-energy {
  border-width: 3px;
}

.cell-crystal, .cell-module {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 8px;
  cursor: move;
  user-select: none;
}

.cell-crystal:hover, .cell-module:hover {
  opacity: 0.9;
  outline: 2px dashed rgba(64, 158, 255, 0.5);
  outline-offset: -2px;
}

.crystal-name, .module-name {
  font-size: 12px;
  font-weight: bold;
  text-align: center;
  margin-bottom: 4px;
  word-break: break-all;
}

.crystal-rotation, .module-level {
  font-size: 11px;
  color: #909399;
}

.module-level {
  font-weight: bold;
  font-size: 13px;
  text-shadow:
    -1px -1px 0 #fff,
    1px -1px 0 #fff,
    -1px 1px 0 #fff,
    1px 1px 0 #fff,
    0 0 3px rgba(255, 255, 255, 0.8),
    0 0 5px rgba(255, 255, 255, 0.6);
}

.cell-energy {
  position: absolute;
  top: 4px;
  right: 4px;
}

.energy-value {
  background-color: rgba(0, 0, 0, 0.75);
  color: white;
  font-weight: bold;
  font-size: 12px;
  padding: 2px 6px;
  border-radius: 10px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.3);
}

.cell-coord {
  position: absolute;
  bottom: 2px;
  left: 4px;
  font-size: 10px;
  color: #c0c4cc;
}

.remove-btn {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 20px;
  height: 20px;
  padding: 0;
  font-size: 14px;
  z-index: 10;
}

.rotate-btn {
  position: absolute;
  top: 2px;
  right: 26px;
  width: 20px;
  height: 20px;
  padding: 0;
  font-size: 12px;
}

.energy-legend {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  justify-content: center;
}

.energy-legend-item {
  flex: 1;
  min-width: 60px;
  height: 40px;
  border-radius: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid #dcdfe6;
  transition: transform 0.2s;
}

.energy-legend-item:hover {
  transform: scale(1.1);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
}

.energy-legend-label {
  font-weight: bold;
  font-size: 14px;
  color: #333;
  text-shadow: 0 0 2px white, 0 0 4px white;
}
</style>
