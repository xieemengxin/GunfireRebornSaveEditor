<template>
  <div class="relic-tab">
    <el-card class="form-card">
      <template #header>
        <div class="card-header">
          <span>秘券添加配置</span>
        </div>
      </template>
      
      <el-form :model="relicForm" label-width="120px" class="relic-form">
        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="英雄ID">
              <el-input v-model="relicForm.heroId" placeholder="请输入英雄ID" type="number" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="默认秘券等级">
              <el-radio-group v-model="relicForm.defaultLevel" size="small">
                <el-radio :label="1">普通(1)</el-radio>
                <el-radio :label="2">强化(2)</el-radio>
              </el-radio-group>
              <div class="form-tip">
                添加到列表时的默认等级，后续可单独调整。会自动检测每个秘券的有效等级
              </div>
            </el-form-item>
          </el-col>
        </el-row>
        
        <!-- 秘券选择 -->
        <el-form-item label="选择秘券">
          <PaginatedTable
            ref="relicTableRef"
            :data="relics"
            :table-height="350"
            search-placeholder="搜索秘券名称、ID或描述"
            :search-fields="['name', 'id', 'desc']"
            :show-filters="true"
            @row-click="addRelic"
          >
            <template #filters>
              <el-select v-model="qualityFilter" placeholder="选择品质" @change="filterByQuality" clearable>
                <el-option label="全部" value="" />
                <el-option label="低级" value="QUALITY_TYPE_LOW" />
                <el-option label="普通" value="QUALITY_TYPE_NORMAL" />
                <el-option label="高级" value="QUALITY_TYPE_HIGH" />
                <el-option label="诅咒" value="QUALITY_TYPE_CURSE" />
              </el-select>
            </template>
            <template #columns>
              <el-table-column prop="id" label="ID" width="100" />
              <el-table-column prop="name" label="秘券名称" width="200">
                <template #default="{ row }">
                  <el-tooltip 
                    v-if="row.relicDescInfo && Object.keys(row.relicDescInfo).length > 1"
                    effect="dark" 
                    placement="right"
                    :show-after="500"
                  >
                    <template #content>
                      <div class="relic-tooltip">
                        <div class="tooltip-title">{{ row.name }} 效果详情</div>
                        <div 
                          v-for="(levelDesc, level) in row.relicDescInfo" 
                          :key="level"
                          class="tooltip-level"
                        >
                          <div class="level-header">
                            {{ level === '1' ? '非强化' : '强化效果' }}({{ level }}):
                          </div>
                          <div class="level-desc">{{ levelDesc.Desc }}</div>
                        </div>
                      </div>
                    </template>
                    <span class="relic-name">{{ row.name }}</span>
                  </el-tooltip>
                  <span v-else>{{ row.name }}</span>
                </template>
              </el-table-column>
              <el-table-column prop="desc" label="描述" width="300">
                <template #default="{ row }">
                  <div class="relic-desc">
                    <!-- 基础描述 -->
                    <!-- <div class="base-desc">{{ row.desc }}</div> -->
                    <!-- 显示第一级效果（如果有） -->
                    <div v-if="row.relicDescInfo && row.relicDescInfo['1']" class="level-effect">
                      <span class="effect-label">• 基础效果:</span>
                      <span class="effect-desc">{{ row.relicDescInfo['1'].Desc }}</span>
                    </div>
                    <!-- 显示强化效果（如果有） -->
                    <div v-if="row.relicDescInfo && row.relicDescInfo['2']" class="level-effect enhanced">
                      <span class="effect-label">• 强化效果:</span>
                      <span class="effect-desc">{{ row.relicDescInfo['2'].Desc }}</span>
                    </div>
                  </div>
                </template>
              </el-table-column>
              <el-table-column prop="quality" label="品质" width="80">
                <template #default="{ row }">
                  <el-tag :type="getQualityTagType(row.quality)" size="small">
                    {{ getQualityName(row.quality) }}
                  </el-tag>
                </template>
              </el-table-column>
            </template>
          </PaginatedTable>
        </el-form-item>
        
        <!-- 已选择的秘券 -->
        <el-form-item label="已选秘券">
          <div class="selected-relics-container">
            <div class="selected-relics-grid" v-if="selectedRelics.length > 0">
            <div 
              v-for="relic in selectedRelics" 
              :key="relic.id"
              class="relic-item"
            >
              <div class="relic-info">
                <el-tag 
                  :type="getQualityTagType(relic.quality)"
                  class="relic-name-tag"
                >
                  {{ relic.name }} (ID: {{ relic.id }})
                </el-tag>
                
                <div class="relic-controls">
                  <!-- 等级选择 - 只有当有多级效果时才显示 -->
                  <div v-if="relic.availableLevels && relic.availableLevels.length > 1" class="relic-level-selector">
                    <span class="relic-level-label">等级:</span>
                    <el-radio-group 
                      v-model="relic.level" 
                      size="small"
                      class="relic-level-radios"
                    >
                      <el-radio 
                        v-for="level in relic.availableLevels" 
                        :key="level" 
                        :label="level"
                      >
                        {{ level === 1 ? '普通(1)' : '强化(2)' }}
                      </el-radio>
                    </el-radio-group>
                  </div>
                  
                  <el-button 
                    @click="removeRelic(relic.id)" 
                    type="danger" 
                    size="small"
                    :icon="Delete"
                    circle
                  />
                </div>
              </div>
            </div>
            </div>
            <div 
              v-else
              class="no-relics"
            >
              点击上方表格添加秘券
            </div>
            
            <!-- 一键清空按钮 -->
            <div v-if="selectedRelics.length > 0" class="clear-all-section">
              <el-button 
                @click="clearAllRelics" 
                type="warning" 
                size="small"
                plain
              >
                一键清空 ({{ selectedRelics.length }}个)
              </el-button>
            </div>
          </div>
        </el-form-item>
        

        <!-- 快速操作 -->
        <el-form-item label="快速操作">
          <el-button-group>
            <el-button @click="addAllRelics" type="success">一键添加全部</el-button>
            <el-button @click="addCurrentPageRelics" type="primary">一键添加当前页</el-button>
            <el-button @click="clearAllRelics" type="warning">清空所有</el-button>
            <el-button @click="addRandomRelics" type="info">随机添加5个</el-button>
          </el-button-group>
          <div class="form-tip">
            一键添加全部：将当前筛选的所有秘券添加到已选列表（跳过已添加的）
          </div>
        </el-form-item>
      </el-form>
    </el-card>
    
    <!-- 生成代码按钮 -->
    <div class="generate-btn-container">
      <el-button type="primary" @click="generateCode" size="large" class="generate-btn">
        <el-icon><Document /></el-icon>
        生成代码
      </el-button>
    </div>
    
    <!-- 生成的代码显示 -->
    <el-card class="code-card" v-if="generatedCode">
      <template #header>
        <div class="card-header">
          <span>生成的Lua代码</span>
          <div class="code-actions">
            <el-button @click="copyCode" type="success">
              <el-icon><CopyDocument /></el-icon>
              复制代码
            </el-button>
            <el-button @click="downloadCode" type="primary">
              <el-icon><Download /></el-icon>
              下载文件
            </el-button>
          </div>
        </div>
      </template>
      <pre class="code-block">{{ generatedCode }}</pre>
    </el-card>
  </div>
</template>

<script>
import { ref, reactive, onMounted, computed, inject, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { Delete, Document, CopyDocument, Download } from '@element-plus/icons-vue'
import gameDataService from '@/services/gameData'
import PaginatedTable from './PaginatedTable.vue'
import { copyCode as copyToClipboard, downloadLuaFile } from '@/utils/downloadUtils'

export default {
  name: 'RelicTab',
  components: {
    PaginatedTable
  },
  setup() {
    // 注入全局heroId
    const globalHeroId = inject('globalHeroId', ref(268437481))
    
    const relicForm = reactive({
      heroId: globalHeroId.value || 268437481,
      grade: 1,
      defaultLevel: 1 // 默认为普通(1)等级
    })
    
    const generatedCode = ref('')
    const qualityFilter = ref('')
    const relicTableRef = ref(null)

    // 秘券数据
    const allRelics = ref([])
    const selectedRelics = ref([])
    
    // 品质映射 - 基于ShopInfo.ItemQuality
    const qualityMap = {
      'QUALITY_TYPE_LOW': '低级',
      'QUALITY_TYPE_NORMAL': '普通', 
      'QUALITY_TYPE_HIGH': '高级',
      'QUALITY_TYPE_CURSE': '诅咒',
      'UNKNOWN': '未知'
    }
    
    
    // 根据品质筛选的秘券数据
    const relics = computed(() => {
      if (!qualityFilter.value) {
        return allRelics.value
      }
      return allRelics.value.filter(relic => relic.quality === qualityFilter.value)
    })
    
    
    // 获取品质名称
    const getQualityName = (quality) => {
      return qualityMap[quality] || '未知'
    }
    
    // 品质标签类型映射
    const getQualityTagType = (quality) => {
      const types = {
        'QUALITY_TYPE_LOW': 'info',
        'QUALITY_TYPE_NORMAL': 'success', 
        'QUALITY_TYPE_HIGH': 'warning',
        'QUALITY_TYPE_CURSE': 'danger',
        'UNKNOWN': ''
      }
      return types[quality] || ''
    }
    

    
    // 加载秘券数据
    const loadRelicData = async () => {
      try {
        await gameDataService.loadAllData()
        allRelics.value = gameDataService.relics
      } catch (error) {
        console.error('加载秘券数据失败:', error)
      }
    }
    
    // 按品质筛选
    const filterByQuality = () => {
      // 计算属性会自动更新
    }
    
    // 添加秘券
    const addRelic = (relic) => {
      // 检查是否已经添加过
      const exists = selectedRelics.value.find(r => r.id === relic.id)
      if (exists) {
        ElMessage.warning('该秘券已经添加过了')
        return
      }
      
      // 计算可用等级
      const availableLevels = []
      if (relic.relicDescInfo) {
        Object.keys(relic.relicDescInfo).forEach(level => {
          const levelNum = parseInt(level)
          if (levelNum && levelNum >= 1 && levelNum <= 2) {
            availableLevels.push(levelNum)
          }
        })
      }
      availableLevels.sort((a, b) => a - b)
      
      // 默认选择最高等级，如果没有可用等级则使用设置的默认等级
      const defaultLevel = availableLevels.length > 0 ? 
        Math.max(...availableLevels) : 
        relicForm.defaultLevel
      
      selectedRelics.value.push({
        id: relic.id,
        name: relic.name,
        desc: relic.desc,
        quality: relic.quality,
        relicDescInfo: relic.relicDescInfo,
        availableLevels: availableLevels.length > 0 ? availableLevels : [1, 2], // 确保至少有基本等级
        level: defaultLevel
      })
      
      const levelText = availableLevels.length > 1 ? `(默认等级${defaultLevel})` : ''
      ElMessage.success(`已添加秘券: ${relic.name} ${levelText}`)
    }
    
    // 移除秘券
    const removeRelic = (relicId) => {
      const index = selectedRelics.value.findIndex(r => r.id === relicId)
      if (index > -1) {
        const relic = selectedRelics.value[index]
        selectedRelics.value.splice(index, 1)
        ElMessage.success(`已移除秘券: ${relic.name}`)
      }
    }
    
    // 清空所有秘券
    const clearAllRelics = () => {
      selectedRelics.value = []
      ElMessage.success('已清空所有秘券')
    }

    // 一键添加全部秘券
    const addAllRelics = () => {
      if (!relics.value || relics.value.length === 0) {
        ElMessage.warning('当前筛选条件下没有可添加的秘券')
        return
      }

      let addedCount = 0
      let skippedCount = 0

      relics.value.forEach(relic => {
        // 检查是否已经添加过
        const exists = selectedRelics.value.find(r => r.id === relic.id)
        if (!exists) {
          // 计算可用等级
          const availableLevels = []
          if (relic.relicDescInfo) {
            Object.keys(relic.relicDescInfo).forEach(level => {
              const levelNum = parseInt(level)
              if (levelNum && levelNum >= 1 && levelNum <= 2) {
                availableLevels.push(levelNum)
              }
            })
          }
          availableLevels.sort((a, b) => a - b)

          // 默认选择最高等级，如果没有可用等级则使用设置的默认等级
          const defaultLevel = availableLevels.length > 0 ?
            Math.max(...availableLevels) :
            relicForm.defaultLevel

          selectedRelics.value.push({
            id: relic.id,
            name: relic.name,
            desc: relic.desc,
            quality: relic.quality,
            relicDescInfo: relic.relicDescInfo,
            availableLevels: availableLevels.length > 0 ? availableLevels : [1, 2],
            level: defaultLevel
          })
          addedCount++
        } else {
          skippedCount++
        }
      })

      if (addedCount > 0) {
        ElMessage.success(`成功添加 ${addedCount} 个秘券${skippedCount > 0 ? `，跳过 ${skippedCount} 个已添加的秘券` : ''}`)
      } else {
        ElMessage.info('所有秘券都已经添加过了')
      }
    }

    // 一键添加当前页秘券
    const addCurrentPageRelics = () => {
      if (!relicTableRef.value) {
        ElMessage.warning('表格未初始化')
        return
      }

      const currentPageData = relicTableRef.value.getCurrentPageData()
      if (!currentPageData || currentPageData.length === 0) {
        ElMessage.warning('当前页没有可添加的秘券')
        return
      }

      let addedCount = 0
      let skippedCount = 0

      currentPageData.forEach(relic => {
        const exists = selectedRelics.value.find(r => r.id === relic.id)
        if (!exists) {
          const availableLevels = []
          if (relic.relicDescInfo) {
            Object.keys(relic.relicDescInfo).forEach(level => {
              const levelNum = parseInt(level)
              if (levelNum && levelNum >= 1 && levelNum <= 2) {
                availableLevels.push(levelNum)
              }
            })
          }
          availableLevels.sort((a, b) => a - b)

          const defaultLevel = availableLevels.length > 0 ?
            Math.max(...availableLevels) :
            relicForm.defaultLevel

          selectedRelics.value.push({
            id: relic.id,
            name: relic.name,
            desc: relic.desc,
            quality: relic.quality,
            relicDescInfo: relic.relicDescInfo,
            availableLevels: availableLevels.length > 0 ? availableLevels : [1, 2],
            level: defaultLevel
          })
          addedCount++
        } else {
          skippedCount++
        }
      })

      if (addedCount > 0) {
        ElMessage.success(`成功添加 ${addedCount} 个秘券${skippedCount > 0 ? `，跳过 ${skippedCount} 个已添加的秘券` : ''}`)
      } else {
        ElMessage.info('当前页秘券都已经添加过了')
      }
    }

    // 随机添加秘券
    const addRandomRelics = () => {
      selectedRelics.value = []
      const shuffled = [...allRelics.value].sort(() => 0.5 - Math.random())
      const selected = shuffled.slice(0, 5)
      
      selected.forEach(relic => {
        // 计算可用等级
        const availableLevels = []
        if (relic.relicDescInfo) {
          Object.keys(relic.relicDescInfo).forEach(level => {
            const levelNum = parseInt(level)
            if (levelNum && levelNum >= 1 && levelNum <= 2) {
              availableLevels.push(levelNum)
            }
          })
        }
        availableLevels.sort((a, b) => a - b)
        
        // 默认选择最高等级
        const defaultLevel = availableLevels.length > 0 ? 
          Math.max(...availableLevels) : 
          relicForm.defaultLevel
        
        selectedRelics.value.push({
          id: relic.id,
          name: relic.name,
          desc: relic.desc,
          quality: relic.quality,
          relicDescInfo: relic.relicDescInfo,
          availableLevels: availableLevels.length > 0 ? availableLevels : [1, 2],
          level: defaultLevel
        })
      })
      
      ElMessage.success('已随机添加5个秘券')
    }
    
    // 生成代码
    const generateCode = () => {
      if (selectedRelics.value.length === 0) {
        ElMessage.warning('请先选择至少一个秘券')
        return
      }
      
      let code = 'require("Utils")\n'
      code += `local heroId = ${relicForm.heroId}\n\n`
      
      // 按等级分组秘券
      const relicsByLevel = {}
      selectedRelics.value.forEach(relic => {
        if (!relicsByLevel[relic.level]) {
          relicsByLevel[relic.level] = []
        }
        relicsByLevel[relic.level].push(relic)
      })
      
      // 为每个等级生成单独的调用
      Object.keys(relicsByLevel).sort((a, b) => a - b).forEach(level => {
        const relics = relicsByLevel[level]
        const levelText = level === '1' ? '普通' : '强化'
        code += `-- ${levelText}等级秘券\n`
        code += `local level${level}Relics = {`
        code += relics.map(r => r.id).join(',')
        code += `} -- ${relics.map(r => r.name).join(', ')}\n`
        code += `Utils.addRelics(heroId, level${level}Relics, ${level})\n\n`
      })
      
      code += '-- 秘券详情:\n'
      selectedRelics.value.forEach(relic => {
        const levelText = relic.level === 1 ? '普通' : '强化'
        code += `-- ${relic.name} (ID: ${relic.id}) - ${levelText}等级\n`
        // 如果有对应等级的描述，显示出来
        if (relic.relicDescInfo && relic.relicDescInfo[relic.level]) {
          code += `--   效果: ${relic.relicDescInfo[relic.level].Desc}\n`
        }
      })
      
      generatedCode.value = code
      ElMessage.success('代码生成成功！')
    }
    
    // 复制代码
    const copyCode = async () => {
      await copyToClipboard(generatedCode.value, '秘券代码已复制到剪贴板！')
    }
    
    // 下载代码
    const downloadCode = async () => {
      const fileName = `秘券配置_${selectedRelics.value.length}个`
      await downloadLuaFile(generatedCode.value, fileName)
    }
    
    // 监听全局heroId的变化
    watch(globalHeroId, (newValue) => {
      if (newValue && newValue !== relicForm.heroId) {
        relicForm.heroId = newValue
        console.log('RelicTab: 全局英雄ID已更新为:', newValue)
      }
    }, { immediate: true })
    
    onMounted(() => {
      loadRelicData()
    })
    
    return {
      relicForm,
      generatedCode,
      qualityFilter,
      relics,
      selectedRelics,
      qualityMap,
      getQualityTagType,
      getQualityName,
      filterByQuality,
      addRelic,
      removeRelic,
      clearAllRelics,
      addAllRelics,
      addCurrentPageRelics,
      addRandomRelics,
      relicTableRef,
      generateCode,
      copyCode,
      downloadCode,
      Delete,
      Document,
      CopyDocument,
      Download
    }
  }
}
</script>

<style scoped>
.relic-tab {
  padding: 20px;
}

.form-card, .code-card {
  margin-bottom: 20px;
}

/* 生成代码按钮容器 */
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
}

.code-actions {
  display: flex;
  gap: 10px;
}


.relic-form {
  margin-top: 20px;
}

/* 表单提示文字 */
.form-tip {
  font-size: 12px;
  color: #909399;
  margin-top: 4px;
  line-height: 1.3;
}

/* 一键清空按钮区域 */
.clear-all-section {
  margin-top: 12px;
  text-align: center;
  border-top: 1px solid #e4e7ed;
  padding-top: 12px;
}

/* 已选秘券容器 */
.selected-relics-container {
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
.selected-relics-container::-webkit-scrollbar {
  width: 6px;
}

.selected-relics-container::-webkit-scrollbar-track {
  background: #f1f1f1;
  border-radius: 3px;
}

.selected-relics-container::-webkit-scrollbar-thumb {
  background: #c1c1c1;
  border-radius: 3px;
}

.selected-relics-container::-webkit-scrollbar-thumb:hover {
  background: #a1a1a1;
}

/* 多列网格布局 - 默认三列 */
.selected-relics-grid {
  display: grid;
  grid-template-columns: 1fr 1fr 1fr; /* 默认三列 */
  gap: 12px;
  width: 100%;
}

/* 响应式设计 */
@media (max-width: 1200px) {
  .selected-relics-grid {
    grid-template-columns: 1fr 1fr; /* 中屏幕两列 */
  }
}

@media (max-width: 768px) {
  .selected-relics-grid {
    grid-template-columns: 1fr;
  }
  
  .selected-relics-container {
    max-height: 300px;
  }
}

.relic-item {
  padding: 12px;
  border: 1px solid #e4e7ed;
  border-radius: 6px;
  background-color: #fafafa;
  break-inside: avoid;
}

.relic-info {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.relic-controls {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.relic-name-tag {
  flex-shrink: 0;
}

.relic-level-selector {
  display: flex;
  align-items: center;
  gap: 8px;
}

.relic-level-label {
  color: #606266;
  font-size: 14px;
  font-weight: 500;
}

.relic-level-radios {
  display: flex;
  gap: 8px;
}

.no-relics {
  text-align: center;
  color: #999;
  font-style: italic;
  padding: 20px;
}

.code-block {
  background: #f5f5f5;
  padding: 15px;
  border-radius: 4px;
  font-family: 'Courier New', monospace;
  white-space: pre-wrap;
  word-wrap: break-word;
}

:deep(.el-table__row) {
  cursor: pointer;
}

:deep(.el-table__row:hover) {
  background-color: #f5f7fa;
}

.relic-tooltip {
  max-width: 400px;
}

.tooltip-title {
  font-weight: bold;
  color: #409eff;
  margin-bottom: 8px;
  font-size: 14px;
}

.tooltip-level {
  margin-bottom: 8px;
  padding: 8px;
  background-color: rgba(255, 255, 255, 0.1);
  border-radius: 4px;
}

.level-header {
  font-weight: bold;
  color: #67c23a;
  margin-bottom: 4px;
}

.level-desc {
  color: #ffffff;
  line-height: 1.4;
}

.relic-name {
  cursor: help;
  text-decoration: underline;
  text-decoration-style: dotted;
}

/* 新的描述样式 */
.relic-desc {
  line-height: 1.4;
}

.base-desc {
  color: #606266;
  font-size: 14px;
  margin-bottom: 4px;
}

.level-effect {
  font-size: 13px;
  margin: 2px 0;
  padding: 2px 0;
}

.effect-label {
  font-weight: 500;
  color: #409eff;
}

.effect-desc {
  color: #303133;
  margin-left: 4px;
}

.level-effect.enhanced .effect-label {
  color: #e6a23c;
}

.level-effect.enhanced .effect-desc {
  color: #e6a23c;
  font-weight: 500;
}
</style>