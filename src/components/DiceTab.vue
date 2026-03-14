<template>
  <div class="dice-tab">
    <!-- 功能1: 设置骰子能量 -->
    <el-card class="form-card">
      <template #header>
        <div class="card-header">
          <span>⚡ 设置骰子能量</span>
        </div>
      </template>

      <el-form :model="energyForm" label-width="120px" class="dice-form">
        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="英雄ID">
              <el-input v-model="energyForm.heroId" placeholder="请输入英雄ID" type="number" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="骰子能量">
              <el-input-number
                v-model="energyForm.energy"
                :min="0"
                :max="9999"
                :step="10"
                placeholder="骰子能量值"
                style="width: 100%"
              />
            </el-form-item>
          </el-col>
        </el-row>

        <div class="generate-btn-container">
          <el-button type="primary" @click="generateEnergyCode" size="large" class="generate-btn">
            <el-icon><Document /></el-icon>
            生成设置能量代码
          </el-button>
        </div>

        <el-card class="code-card" v-if="energyCode">
          <template #header>
            <div class="card-header">
              <span>生成的Lua代码</span>
              <div class="code-actions">
                <el-button @click="copyCode(energyCode, '能量设置')" type="success" size="small">
                  <el-icon><CopyDocument /></el-icon>
                  复制代码
                </el-button>
                <el-button @click="downloadCode(energyCode, '设置骰子能量')" type="primary" size="small">
                  <el-icon><Download /></el-icon>
                  下载文件
                </el-button>
              </div>
            </div>
          </template>
          <pre class="code-block">{{ energyCode }}</pre>
        </el-card>
      </el-form>
    </el-card>

    <!-- 功能2: 设置锚定点数 -->
    <el-card class="form-card">
      <template #header>
        <div class="card-header">
          <span>📍 设置锚定点数</span>
        </div>
      </template>

      <el-form :model="anchorForm" label-width="120px" class="dice-form">
        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="英雄ID">
              <el-input v-model="anchorForm.heroId" placeholder="请输入英雄ID" type="number" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="锚定点数">
              <el-input-number
                v-model="anchorForm.anchorPoints"
                :min="0"
                :max="99"
                placeholder="锚定点数"
                style="width: 100%"
              />
            </el-form-item>
          </el-col>
        </el-row>

        <div class="generate-btn-container">
          <el-button type="primary" @click="generateAnchorCode" size="large" class="generate-btn">
            <el-icon><Document /></el-icon>
            生成设置锚定点数代码
          </el-button>
        </div>

        <el-card class="code-card" v-if="anchorCode">
          <template #header>
            <div class="card-header">
              <span>生成的Lua代码</span>
              <div class="code-actions">
                <el-button @click="copyCode(anchorCode, '锚定点数设置')" type="success" size="small">
                  <el-icon><CopyDocument /></el-icon>
                  复制代码
                </el-button>
                <el-button @click="downloadCode(anchorCode, '设置锚定点数')" type="primary" size="small">
                  <el-icon><Download /></el-icon>
                  下载文件
                </el-button>
              </div>
            </div>
          </template>
          <pre class="code-block">{{ anchorCode }}</pre>
        </el-card>
      </el-form>
    </el-card>

    <!-- 功能3: 设置可用槽位数 -->
    <el-card class="form-card">
      <template #header>
        <div class="card-header">
          <span>🎰 设置可用槽位数</span>
        </div>
      </template>

      <el-form :model="slotForm" label-width="120px" class="dice-form">
        <el-row :gutter="20">
          <el-col :span="8">
            <el-form-item label="英雄ID">
              <el-input v-model="slotForm.heroId" placeholder="请输入英雄ID" type="number" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="槽位数量">
              <el-input-number
                v-model="slotForm.slotNum"
                :min="1"
                :max="20"
                placeholder="可用槽位数"
                style="width: 100%"
              />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="说明">
              <el-tag type="info">增加骰子装配槽位数量</el-tag>
            </el-form-item>
          </el-col>
        </el-row>

        <div class="generate-btn-container">
          <el-button type="primary" @click="generateSlotCode" size="large" class="generate-btn">
            <el-icon><Document /></el-icon>
            生成设置槽位数代码
          </el-button>
        </div>

        <el-card class="code-card" v-if="slotCode">
          <template #header>
            <div class="card-header">
              <span>生成的Lua代码</span>
              <div class="code-actions">
                <el-button @click="copyCode(slotCode, '槽位数设置')" type="success" size="small">
                  <el-icon><CopyDocument /></el-icon>
                  复制代码
                </el-button>
                <el-button @click="downloadCode(slotCode, '设置骰子槽位数')" type="primary" size="small">
                  <el-icon><Download /></el-icon>
                  下载文件
                </el-button>
              </div>
            </div>
          </template>
          <pre class="code-block">{{ slotCode }}</pre>
        </el-card>
      </el-form>
    </el-card>

    <!-- 功能4: 添加骰子 -->
    <el-card class="form-card">
      <template #header>
        <div class="card-header">
          <span>🎲 添加骰子</span>
        </div>
      </template>

      <el-form :model="diceForm" label-width="120px" class="dice-form">
        <el-row :gutter="20">
          <el-col :span="8">
            <el-form-item label="英雄ID">
              <el-input v-model="diceForm.heroId" placeholder="请输入英雄ID" type="number" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="骰子品质">
              <el-select v-model="diceForm.quality" placeholder="选择品质" style="width: 100%" @change="handleQualityChange">
                <el-option label="普通" :value="1" />
                <el-option label="稀有" :value="2" />
                <el-option label="传说" :value="3" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="已选骰子数">
              <el-tag type="success" size="large">
                已选 {{ selectedDiceList.length }} 个骰子
              </el-tag>
            </el-form-item>
          </el-col>
        </el-row>

        <!-- 骰子选择表格 -->
        <el-form-item label="选择骰子">
          <PaginatedTable
            ref="diceTableRef"
            :data="diceAbilities"
            :table-height="400"
            search-placeholder="搜索骰子名称或ID"
            :search-fields="['name', 'id']"
            @row-click="addDice"
          >
            <template #columns>
              <el-table-column prop="id" label="SID" width="100" />
              <el-table-column prop="name" label="骰子名称" width="150" />
              <el-table-column label="可用品质" width="120">
                <template #default="{ row }">
                  <el-tag
                    v-for="quality in row.qualities"
                    :key="quality"
                    size="small"
                    :type="getQualityTagType(quality)"
                    style="margin-right: 5px"
                  >
                    {{ getQualityName(quality) }}
                  </el-tag>
                </template>
              </el-table-column>
              <el-table-column label="等级效果与点数范围" min-width="600">
                <template #default="{ row }">
                  <div v-if="row.entryDescriptions && Object.keys(row.entryDescriptions).length > 0" class="level-descriptions-inline">
                    <div
                      v-for="(desc, level) in row.entryDescriptions"
                      :key="level"
                      class="level-desc-item"
                      :style="{ borderLeftColor: getLevelColor(level) }"
                    >
                      <div class="level-left-section">
                        <el-tag size="small" :color="getLevelColor(level)" class="level-tag">
                          Lv.{{ level }}
                        </el-tag>
                        <div class="point-ranges-vertical">
                          <div
                            v-for="quality in row.qualities"
                            :key="quality"
                            v-show="row.pointRanges && row.pointRanges[quality] && row.pointRanges[quality][level]"
                            class="point-range-item-vertical"
                          >
                            <el-tag
                              size="small"
                              :type="getQualityTagType(quality)"
                              effect="plain"
                              class="quality-tag-mini"
                            >
                              {{ getQualityName(quality) }}
                            </el-tag>
                            <span class="point-text" :style="{ color: getLevelColor(level) }">
                              {{ row.pointRanges[quality][level]?.min }}-{{ row.pointRanges[quality][level]?.max }}
                            </span>
                          </div>
                        </div>
                      </div>
                      <span class="desc-text" :style="{ color: getLevelColor(level) }">{{ desc }}</span>
                    </div>
                  </div>
                  <span v-else class="no-desc">无描述</span>
                </template>
              </el-table-column>
              <el-table-column label="标签" width="150">
                <template #default="{ row }">
                  <el-tag
                    v-for="(tag, index) in row.tagLst"
                    :key="index"
                    size="small"
                    style="margin-right: 5px"
                  >
                    {{ formatTag(tag) }}
                  </el-tag>
                </template>
              </el-table-column>
            </template>
          </PaginatedTable>
        </el-form-item>

        <!-- 已选择的骰子 -->
        <el-form-item label="已选骰子">
          <div class="selected-dice-container">
            <div class="selected-dice-grid" v-if="selectedDiceList.length > 0">
              <div
                v-for="dice in selectedDiceList"
                :key="dice.uniqueKey"
                class="dice-item"
              >
                <div class="dice-info">
                  <el-tag
                    :type="getQualityTagType(dice.quality)"
                    class="dice-name-tag"
                  >
                    {{ dice.name }} (ID: {{ dice.id }})
                  </el-tag>

                  <div class="dice-controls">
                    <span class="dice-quality-label">品质:</span>
                    <el-radio-group
                      v-model="dice.quality"
                      size="small"
                      class="dice-quality-radios"
                    >
                      <el-radio
                        v-for="quality in dice.qualities"
                        :key="quality"
                        :label="quality"
                      >
                        {{ getQualityName(quality) }}
                      </el-radio>
                    </el-radio-group>

                    <el-button
                      @click="removeDice(dice.uniqueKey)"
                      type="danger"
                      size="small"
                      :icon="Delete"
                      circle
                    />
                  </div>
                </div>
              </div>
            </div>
            <div v-else class="no-dice">
              点击上方表格添加骰子
            </div>

            <!-- 一键清空按钮 -->
            <div v-if="selectedDiceList.length > 0" class="clear-all-section">
              <el-button
                @click="clearAllDice"
                type="warning"
                size="small"
                plain
              >
                一键清空 ({{ selectedDiceList.length }}个)
              </el-button>
            </div>
          </div>
        </el-form-item>

        <!-- 快速操作 -->
        <el-form-item label="快速操作">
          <el-button-group>
            <el-button @click="addAllDice" type="success">一键添加全部</el-button>
            <el-button @click="addCurrentPageDice" type="primary">一键添加当前页</el-button>
            <el-button @click="clearAllDice" type="warning">清空所有</el-button>
          </el-button-group>
          <div class="form-tip">
            一键添加全部：将当前显示的所有骰子添加到已选列表（跳过已添加的，默认传说品质）
          </div>
        </el-form-item>

        <!-- 骰子等级描述（如果选中了骰子） -->
        <el-form-item label="等级效果详情" v-if="selectedDiceList.length === 1 && selectedDiceList[0].entryDescriptions">
          <el-card class="level-descriptions-detail">
            <div
              v-for="(desc, level) in selectedDiceList[0].entryDescriptions"
              :key="level"
              class="level-item-detail"
            >
              <div class="level-detail-header">
                <el-tag size="small" :color="getLevelColor(level)" class="level-tag-large">
                  等级 {{ level }}
                </el-tag>
                <div class="point-ranges-detail">
                  <span
                    v-for="quality in selectedDiceList[0].qualities"
                    :key="quality"
                    v-show="selectedDiceList[0].pointRanges && selectedDiceList[0].pointRanges[quality] && selectedDiceList[0].pointRanges[quality][level]"
                    class="point-range-detail-item"
                  >
                    <el-tag
                      size="small"
                      :type="getQualityTagType(quality)"
                      effect="dark"
                    >
                      {{ getQualityName(quality) }}品质
                    </el-tag>
                    <span class="point-text-detail" :style="{ color: getLevelColor(level), fontWeight: 'bold' }">
                      点数范围: {{ selectedDiceList[0].pointRanges[quality][level]?.min }}-{{ selectedDiceList[0].pointRanges[quality][level]?.max }}
                    </span>
                  </span>
                </div>
              </div>
              <div class="desc-text-detail" :style="{ borderLeftColor: getLevelColor(level) }">
                {{ desc }}
              </div>
            </div>
          </el-card>
        </el-form-item>

        <div class="generate-btn-container">
          <el-button type="primary" @click="generateDiceCode" size="large" class="generate-btn">
            <el-icon><Document /></el-icon>
            生成添加骰子代码
          </el-button>
        </div>

        <el-card class="code-card" v-if="diceCode">
          <template #header>
            <div class="card-header">
              <span>生成的Lua代码</span>
              <div class="code-actions">
                <el-button @click="copyCode(diceCode, '添加骰子')" type="success" size="small">
                  <el-icon><CopyDocument /></el-icon>
                  复制代码
                </el-button>
                <el-button @click="downloadCode(diceCode, `批量添加骰子_${selectedDiceList.length}个`)" type="primary" size="small">
                  <el-icon><Download /></el-icon>
                  下载文件
                </el-button>
              </div>
            </div>
          </template>
          <pre class="code-block">{{ diceCode }}</pre>
        </el-card>
      </el-form>
    </el-card>
  </div>
</template>

<script>
import { ref, reactive, onMounted, inject, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { Delete, Document, CopyDocument, Download } from '@element-plus/icons-vue'
import gameDataService from '@/services/gameData'
import PaginatedTable from './PaginatedTable.vue'
import { copyCode as copyToClipboard, downloadLuaFile } from '@/utils/downloadUtils'

export default {
  name: 'DiceTab',
  components: {
    PaginatedTable,
    Document,
    CopyDocument,
    Download
  },
  setup() {
    const globalHeroId = inject('globalHeroId', null)

    // 三个独立的表单
    const energyForm = reactive({
      heroId: globalHeroId?.value || 268437488,
      energy: 999
    })

    const anchorForm = reactive({
      heroId: globalHeroId?.value || 268437488,
      anchorPoints: 18
    })

    const slotForm = reactive({
      heroId: globalHeroId?.value || 268437488,
      slotNum: 6
    })

    const diceForm = reactive({
      heroId: globalHeroId?.value || 268437488,
      diceSID: 51301,
      quality: 3
    })

    // 四个独立的代码
    const energyCode = ref('')
    const anchorCode = ref('')
    const slotCode = ref('')
    const diceCode = ref('')

    const diceTableRef = ref(null)
    const selectedDiceList = ref([])
    const diceAbilities = ref([])
    let diceCounter = 0 // 用于生成唯一的key

    // 等级颜色映射
    const levelColors = {
      '1': '#909399', // 灰色
      '2': '#67C23A', // 绿色
      '3': '#409EFF', // 蓝色
      '4': '#E6A23C', // 橙色
      '5': '#F56C6C'  // 红色
    }

    // 获取等级颜色
    const getLevelColor = (level) => {
      return levelColors[level.toString()] || '#909399'
    }

    // 加载游戏数据
    const loadGameData = async () => {
      try {
        await gameDataService.loadAllData()
        diceAbilities.value = gameDataService.diceAbilities
        console.log('骰子数据加载完成:', diceAbilities.value.length)
      } catch (error) {
        console.error('加载游戏数据失败:', error)
        ElMessage.error('加载骰子数据失败')
      }
    }

    // 添加骰子
    const addDice = (dice) => {
      // 检查是否已经添加过相同ID的骰子
      const exists = selectedDiceList.value.find(d => d.id === dice.id)
      if (exists) {
        ElMessage.warning('该骰子已经添加过了')
        return
      }

      // 确定默认品质
      let defaultQuality = diceForm.quality
      if (dice.qualities && dice.qualities.length > 0) {
        // 优先选择传说品质，否则选择可用的最高品质
        if (dice.qualities.includes(3)) {
          defaultQuality = 3
        } else if (dice.qualities.includes(2)) {
          defaultQuality = 2
        } else {
          defaultQuality = dice.qualities[0]
        }
      }

      selectedDiceList.value.push({
        uniqueKey: `dice_${diceCounter++}`,
        id: dice.id,
        name: dice.name,
        qualities: dice.qualities || [1, 2, 3],
        quality: defaultQuality,
        entryDescriptions: dice.entryDescriptions,
        pointRanges: dice.pointRanges,
        tagLst: dice.tagLst
      })

      ElMessage.success(`已添加骰子: ${dice.name}`)
    }

    // 移除骰子
    const removeDice = (uniqueKey) => {
      const index = selectedDiceList.value.findIndex(d => d.uniqueKey === uniqueKey)
      if (index > -1) {
        const dice = selectedDiceList.value[index]
        selectedDiceList.value.splice(index, 1)
        ElMessage.success(`已移除骰子: ${dice.name}`)
      }
    }

    // 清空所有骰子
    const clearAllDice = () => {
      const count = selectedDiceList.value.length
      selectedDiceList.value = []
      ElMessage.success(`已清空 ${count} 个骰子`)
    }

    // 一键添加全部骰子
    const addAllDice = () => {
      if (!diceAbilities.value || diceAbilities.value.length === 0) {
        ElMessage.warning('没有可添加的骰子')
        return
      }

      let addedCount = 0
      let skippedCount = 0

      diceAbilities.value.forEach(dice => {
        // 检查是否已经添加过
        const exists = selectedDiceList.value.find(d => d.id === dice.id)
        if (!exists) {
          // 确定默认品质
          let defaultQuality = 3 // 默认传说
          if (dice.qualities && dice.qualities.length > 0) {
            if (dice.qualities.includes(3)) {
              defaultQuality = 3
            } else if (dice.qualities.includes(2)) {
              defaultQuality = 2
            } else {
              defaultQuality = dice.qualities[0]
            }
          }

          selectedDiceList.value.push({
            uniqueKey: `dice_${diceCounter++}`,
            id: dice.id,
            name: dice.name,
            qualities: dice.qualities || [1, 2, 3],
            quality: defaultQuality,
            entryDescriptions: dice.entryDescriptions,
            pointRanges: dice.pointRanges,
            tagLst: dice.tagLst
          })
          addedCount++
        } else {
          skippedCount++
        }
      })

      if (addedCount > 0) {
        ElMessage.success(`成功添加 ${addedCount} 个骰子${skippedCount > 0 ? `，跳过 ${skippedCount} 个已添加的骰子` : ''}`)
      } else {
        ElMessage.info('所有骰子都已经添加过了')
      }
    }

    // 一键添加当前页骰子
    const addCurrentPageDice = () => {
      if (!diceTableRef.value) {
        ElMessage.warning('表格未初始化')
        return
      }

      const currentPageData = diceTableRef.value.getCurrentPageData()
      if (!currentPageData || currentPageData.length === 0) {
        ElMessage.warning('当前页没有可添加的骰子')
        return
      }

      let addedCount = 0
      let skippedCount = 0

      currentPageData.forEach(dice => {
        const exists = selectedDiceList.value.find(d => d.id === dice.id)
        if (!exists) {
          let defaultQuality = 3
          if (dice.qualities && dice.qualities.length > 0) {
            if (dice.qualities.includes(3)) {
              defaultQuality = 3
            } else if (dice.qualities.includes(2)) {
              defaultQuality = 2
            } else {
              defaultQuality = dice.qualities[0]
            }
          }

          selectedDiceList.value.push({
            uniqueKey: `dice_${diceCounter++}`,
            id: dice.id,
            name: dice.name,
            qualities: dice.qualities || [1, 2, 3],
            quality: defaultQuality,
            entryDescriptions: dice.entryDescriptions,
            pointRanges: dice.pointRanges,
            tagLst: dice.tagLst
          })
          addedCount++
        } else {
          skippedCount++
        }
      })

      if (addedCount > 0) {
        ElMessage.success(`成功添加 ${addedCount} 个骰子${skippedCount > 0 ? `，跳过 ${skippedCount} 个已添加的骰子` : ''}`)
      } else {
        ElMessage.info('当前页骰子都已经添加过了')
      }
    }

    // 品质改变时的处理
    const handleQualityChange = () => {
      // 可以在这里添加品质改变时的逻辑
    }

    // 获取品质名称
    const getQualityName = (quality) => {
      const names = {
        1: '普通',
        2: '稀有',
        3: '传说'
      }
      return names[quality] || '未知'
    }

    // 获取品质标签类型
    const getQualityTagType = (quality) => {
      const types = {
        1: '',
        2: 'warning',
        3: 'danger'
      }
      return types[quality] || ''
    }

    // 格式化标签
    const formatTag = (tag) => {
      return tag.replace('DICETAG_', '')
    }

    // 生成设置能量代码
    const generateEnergyCode = () => {
      energyCode.value = `-- Dice 设置骰子能量
require("Utils")
local heroId = ${energyForm.heroId}

-- 骰子能量
local iEnergy = ${energyForm.energy}

-- 1. 设置能量
Utils.SetDiceEnergy(heroId, iEnergy)`

      ElMessage.success('能量设置代码生成成功！')
    }

    // 生成设置锚定点数代码
    const generateAnchorCode = () => {
      anchorCode.value = `-- Dice 设置锚定点数
require("Utils")
local heroId = ${anchorForm.heroId}

-- 锚定点数
local iAnchorPoints = ${anchorForm.anchorPoints}

-- 2. 设置锚定点数
Utils.SetDiceAnchorPoints(heroId, iAnchorPoints)`

      ElMessage.success('锚定点数设置代码生成成功！')
    }

    // 生成设置槽位数代码
    const generateSlotCode = () => {
      slotCode.value = `-- Dice 设置可用槽位数
require("Utils")
local heroId = ${slotForm.heroId}
local Master1 = Utils.getMaster(heroId)

-- 槽位数量
local iNum = ${slotForm.slotNum}

-- 3. 设置可用槽位数
Master1.m_DiceCon.AddMaxAssemblyNum(iNum)

-- 说明: 增加 ${slotForm.slotNum} 个骰子装配槽位`

      ElMessage.success('槽位数设置代码生成成功！')
    }

    // 生成添加骰子代码
    const generateDiceCode = () => {
      if (selectedDiceList.value.length === 0) {
        ElMessage.warning('请先选择至少一个骰子')
        return
      }

      let code = '-- Dice 批量添加骰子\n'
      code += 'require("Utils")\n'
      code += `local heroId = ${diceForm.heroId}\n\n`

      // 为每个骰子生成添加代码
      selectedDiceList.value.forEach((dice, index) => {
        const qualityName = getQualityName(dice.quality)

        code += `-- 骰子 ${index + 1}: ${dice.name}\n`
        code += `Utils.AddDice(heroId, ${dice.id}, ${dice.quality}) -- ${dice.name}, ${qualityName}品质\n`
      })

      code += '\n-- 骰子详情:\n'
      selectedDiceList.value.forEach((dice, index) => {
        const qualityName = getQualityName(dice.quality)
        code += `-- ${index + 1}. ${dice.name} (ID: ${dice.id}) - ${qualityName}品质\n`

        // 添加等级效果说明
        if (dice.entryDescriptions && Object.keys(dice.entryDescriptions).length > 0) {
          for (const [level, desc] of Object.entries(dice.entryDescriptions)) {
            code += `--    等级${level}: ${desc}`

            // 添加点数范围信息
            if (dice.pointRanges && dice.pointRanges[dice.quality]) {
              const pointInfo = dice.pointRanges[dice.quality][level]
              if (pointInfo) {
                code += ` [${qualityName}品质点数: ${pointInfo.min}-${pointInfo.max}]`
              }
            }
            code += '\n'
          }
        }
      })

      diceCode.value = code
      ElMessage.success('批量添加骰子代码生成成功！')
    }

    // 复制代码
    const copyCode = async (code, name) => {
      await copyToClipboard(code, `${name}代码已复制到剪贴板！`)
    }

    // 下载代码
    const downloadCode = async (code, fileName) => {
      await downloadLuaFile(code, fileName)
    }

    // 监听全局heroId的变化
    watch(globalHeroId, (newValue) => {
      if (newValue) {
        energyForm.heroId = newValue
        anchorForm.heroId = newValue
        slotForm.heroId = newValue
        diceForm.heroId = newValue
        console.log('DiceTab: 全局英雄ID已更新为:', newValue)
      }
    }, { immediate: true })

    onMounted(() => {
      loadGameData()
    })

    return {
      energyForm,
      anchorForm,
      slotForm,
      diceForm,
      energyCode,
      anchorCode,
      slotCode,
      diceCode,
      selectedDiceList,
      diceAbilities,
      addDice,
      removeDice,
      clearAllDice,
      addAllDice,
      addCurrentPageDice,
      diceTableRef,
      handleQualityChange,
      Delete,
      getQualityName,
      getQualityTagType,
      getLevelColor,
      formatTag,
      generateEnergyCode,
      generateAnchorCode,
      generateSlotCode,
      generateDiceCode,
      copyCode,
      downloadCode
    }
  }
}
</script>

<style scoped>
.dice-tab {
  padding: 20px;
}

.form-card {
  margin-bottom: 30px;
  box-shadow: 0 2px 12px 0 rgba(0, 0, 0, 0.1);
}

.code-card {
  margin-top: 20px;
  background: #fafafa;
}

.generate-btn-container {
  display: flex;
  justify-content: center;
  margin: 20px 0;
}

.generate-btn {
  width: 100%;
  height: 50px;
  font-size: 16px;
  font-weight: 500;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-weight: 500;
  font-size: 16px;
}

.code-actions {
  display: flex;
  gap: 10px;
}

.dice-form {
  margin-top: 20px;
}

.code-block {
  background: #f5f5f5;
  padding: 15px;
  border-radius: 4px;
  font-family: 'Courier New', monospace;
  white-space: pre-wrap;
  word-wrap: break-word;
  line-height: 1.6;
}

/* 表单提示文字 */
.form-tip {
  font-size: 12px;
  color: #909399;
  margin-top: 4px;
  line-height: 1.3;
}

.no-selection {
  color: #999;
  font-style: italic;
  font-size: 12px;
}

/* 已选骰子容器 */
.selected-dice-container {
  min-height: 60px;
  max-height: 400px;
  border: 1px dashed #d9d9d9;
  border-radius: 4px;
  padding: 15px;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: #c1c1c1 #f1f1f1;
}

/* Webkit 滚动条样式 */
.selected-dice-container::-webkit-scrollbar {
  width: 6px;
}

.selected-dice-container::-webkit-scrollbar-track {
  background: #f1f1f1;
  border-radius: 3px;
}

.selected-dice-container::-webkit-scrollbar-thumb {
  background: #c1c1c1;
  border-radius: 3px;
}

.selected-dice-container::-webkit-scrollbar-thumb:hover {
  background: #a1a1a1;
}

/* 多列网格布局 - 默认两列（骰子信息比较多） */
.selected-dice-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
  width: 100%;
}

/* 响应式设计 */
@media (max-width: 1200px) {
  .selected-dice-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 768px) {
  .selected-dice-container {
    max-height: 300px;
  }
}

/* 骰子项目 */
.dice-item {
  padding: 12px;
  border: 1px solid #e4e7ed;
  border-radius: 6px;
  background-color: #fafafa;
  break-inside: avoid;
}

/* 骰子信息布局 */
.dice-info {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

/* 骰子控制区域 */
.dice-controls {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.dice-name-tag {
  flex-shrink: 0;
}

.dice-quality-label {
  color: #606266;
  font-size: 14px;
  font-weight: 500;
}

.dice-quality-radios {
  display: flex;
  gap: 8px;
}

.no-dice {
  text-align: center;
  color: #999;
  font-style: italic;
  padding: 20px;
}

/* 一键清空按钮区域 */
.clear-all-section {
  margin-top: 12px;
  text-align: center;
  border-top: 1px solid #e4e7ed;
  padding-top: 12px;
}

.no-desc {
  color: #999;
  font-style: italic;
  font-size: 12px;
}

/* 表格中的等级描述 - 紧凑内联显示 */
.level-descriptions-inline {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 8px 0;
}

.level-desc-item {
  display: flex;
  flex-direction: row;
  gap: 12px;
  line-height: 1.5;
  padding: 10px 12px;
  background: #f9f9f9;
  border-radius: 4px;
  border-left: 4px solid #ddd;
  align-items: flex-start;
}

.level-left-section {
  display: flex;
  flex-direction: column;
  gap: 6px;
  align-items: flex-start;
  min-width: 100px;
  flex-shrink: 0;
}

.level-tag {
  font-weight: bold;
  border: none;
  color: white !important;
  min-width: 50px;
  text-align: center;
}

.point-ranges-vertical {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding-left: 2px;
}

.point-range-item-vertical {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 12px;
}

.quality-tag-mini {
  font-size: 11px;
  height: 18px;
  line-height: 18px;
  padding: 0 5px;
  min-width: 36px;
  text-align: center;
}

.point-text {
  font-size: 12px;
  font-weight: 600;
  font-family: 'Courier New', monospace;
}

.desc-text {
  font-size: 13px;
  color: #606266;
  font-weight: 500;
  flex: 1;
  line-height: 1.6;
  padding-top: 2px;
}

/* 下方详细信息的等级描述 */
.level-descriptions-detail {
  background: #fff;
  border: 1px solid #e4e7ed;
}

.level-item-detail {
  padding: 15px;
  border-bottom: 1px solid #e4e7ed;
  transition: all 0.3s;
}

.level-item-detail:last-child {
  border-bottom: none;
}

.level-item-detail:hover {
  background: #f9fafc;
}

.level-detail-header {
  display: flex;
  align-items: center;
  gap: 15px;
  margin-bottom: 10px;
  flex-wrap: wrap;
}

.level-tag-large {
  font-weight: bold;
  font-size: 14px;
  padding: 5px 15px;
  border: none;
  color: white !important;
}

.point-ranges-detail {
  display: flex;
  gap: 15px;
  flex-wrap: wrap;
  align-items: center;
}

.point-range-detail-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 5px 10px;
  background: #f5f7fa;
  border-radius: 4px;
}

.point-text-detail {
  font-size: 13px;
}

.desc-text-detail {
  font-size: 14px;
  color: #303133;
  line-height: 1.8;
  padding: 10px;
  background: #f9f9f9;
  border-radius: 4px;
  border-left: 4px solid #ddd;
}
</style>
