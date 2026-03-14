<template>
  <div class="talent-tab">
    <el-card class="form-card">
      <template #header>
        <div class="card-header">
          <span>天赋添加配置</span>
        </div>
      </template>
      
      <el-form :model="talentForm" label-width="120px" class="talent-form">
        <el-row :gutter="20">
          <el-col :span="8">
            <el-form-item label="英雄ID">
              <el-input v-model="talentForm.heroId" placeholder="请输入英雄ID" type="number" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="默认天赋等级">
              <el-input-number v-model="talentForm.grade" :min="1" :max="10" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="天赋数量">
              <el-tag type="success" size="large">
                已选 {{ selectedTalents.length }} 个天赋
              </el-tag>
            </el-form-item>
          </el-col>
        </el-row>
        
        <!-- 天赋选择 -->
        <el-form-item label="选择天赋">
          <PaginatedTable
            ref="talentTableRef"
            :data="talents"
            :table-height="350"
            search-placeholder="搜索天赋名称、ID或描述"
            :search-fields="['name', 'id', 'desc']"
            :show-filters="true"
            @row-click="addTalent"
          >
            <template #filters>
              <el-select v-model="careerFilter" placeholder="选择英雄" @change="filterByCareer" clearable>
                <el-option label="全部" value="" />
           
                <el-option 
                  v-for="(heroName, careerId) in careerMap" 
                  :key="careerId"
                  :label="heroName" 
                  :value="careerId"
                  v-if="careerId !== '0'"
                />
              </el-select>
            </template>
            <template #columns>
              <el-table-column prop="id" label="ID" width="100" />
              <el-table-column prop="name" label="天赋名称" width="200">
                <template #default="{ row }">
                  <el-tooltip 
                    effect="dark" 
                    placement="right"
                    :show-after="500"
                  >
                    <template #content>
                      <div class="talent-tooltip">
                        <div class="tooltip-title">{{ row.name }} 等级效果</div>
                        <div 
                          v-for="(levelDesc, level) in row.talentDescDic" 
                          :key="level"
                          class="tooltip-level"
                        >
                          <div class="level-header">等级 {{ level }}:</div>
                          <div class="level-desc">{{ levelDesc.Desc }}</div>
                        </div>
                      </div>
                    </template>
                    <span class="talent-name">{{ row.name }}</span>
                  </el-tooltip>
                </template>
              </el-table-column>
              <el-table-column prop="desc" label="描述" show-overflow-tooltip />
              <el-table-column prop="upLevel" label="等级上限" width="100" align="center">
                <template #default="{ row }">
                  <el-tag type="info" size="small">
                    {{ row.upLevel }}级
                  </el-tag>
                </template>
              </el-table-column>
              <el-table-column prop="career" label="英雄" width="100">
                <template #default="{ row }">
                  <el-tag :type="getCareerTagType(row.career)" size="small">
                    {{ getCareerName(row.career) }}
                  </el-tag>
                </template>
              </el-table-column>
              <el-table-column prop="rare" label="稀有度" width="80">
                <template #default="{ row }">
                  <el-tag :type="getRareTagType(row.rare)" size="small">
                    {{ getRareName(row.rare) }}
                  </el-tag>
                </template>
              </el-table-column>
            </template>
          </PaginatedTable>
        </el-form-item>
        
        <!-- 已选择的天赋 -->
        <el-form-item label="已选天赋">
          <div class="selected-talents-container">
            <div class="selected-talents-grid" v-if="selectedTalents.length > 0">
              <div 
                v-for="talent in selectedTalents" 
                :key="talent.id"
                class="talent-item"
              >
                <div class="talent-info">
                  <el-tag 
                    :type="getCareerTagType(talent.career)"
                    class="talent-name-tag"
                  >
                    {{ talent.name }} (ID: {{ talent.id }})
                  </el-tag>
                  <div class="talent-controls">
                    <span class="talent-level-label">等级:</span>
                    <el-input-number 
                      v-model="talent.level"
                      :min="1" 
                      :max="talent.upLevel || 1"
                      size="small"
                      class="talent-level-input"
                    />
                    <el-button 
                      @click="removeTalent(talent.id)" 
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
              class="no-talents"
            >
              点击上方表格添加天赋
            </div>
            
            <!-- 一键清空按钮 -->
            <div v-if="selectedTalents.length > 0" class="clear-all-section">
              <el-button
                @click="clearAllTalents"
                type="warning"
                size="small"
                plain
              >
                一键清空 ({{ selectedTalents.length }}个)
              </el-button>
            </div>
          </div>
        </el-form-item>

        <!-- 快速操作 -->
        <el-form-item label="快速操作">
          <el-button-group>
            <el-button @click="addAllTalents" type="success">一键添加全部</el-button>
            <el-button @click="addCurrentPageTalents" type="primary">一键添加当前页</el-button>
            <el-button @click="clearAllTalents" type="warning">清空所有</el-button>
          </el-button-group>
          <div class="form-tip">
            一键添加全部：将当前筛选的所有天赋添加到已选列表（跳过已添加的）
          </div>
        </el-form-item>

        <!-- 英雄筛选 -->
        <!-- <el-form-item label="英雄筛选">
          <el-select v-model="careerFilter" placeholder="选择英雄" @change="filterByCareer" clearable>
            <el-option label="全部" value="" />
            <el-option label="通用" value="0" />
            <el-option 
              v-for="(heroName, careerId) in careerMap" 
              :key="careerId"
              :label="heroName" 
              :value="careerId"
              v-if="careerId !== '0'"
            />
          </el-select>
        </el-form-item> -->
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
  name: 'TalentTab',
  components: {
    PaginatedTable
  },
  setup() {
    // 注入全局heroId
    const globalHeroId = inject('globalHeroId', ref(268437481))
    
    const talentForm = reactive({
      heroId: globalHeroId.value || 268437481,
      grade: 1
    })
    
    const generatedCode = ref('')
    const careerFilter = ref('')
    const talentTableRef = ref(null)

    // 天赋数据
    const allTalents = ref([])
    const selectedTalents = ref([])
    const heroes = ref([])
    
    // 职业映射 - 基于英雄数据动态生成
    const careerMap = ref({
      '0': '通用'
    })
    
    // 稀有度映射
    const rareMap = {
      '0': '普通',
      '1': '稀有',
      '2': '史诗',
      '3': '传说'
    }
    
    // 根据职业筛选的天赋数据
    const talents = computed(() => {
      if (!careerFilter.value) {
        return allTalents.value
      }
      return allTalents.value.filter(talent => talent.career === careerFilter.value)
    })
    
    // 获取职业名称
    const getCareerName = (career) => {
      return careerMap.value[career] || '未知'
    }
    
    // 获取稀有度名称
    const getRareName = (rare) => {
      return rareMap[rare] || '未知'
    }
    
    // 获取职业标签类型
    const getCareerTagType = (career) => {
      // 为不同英雄提供不同颜色
      const types = {
        '101': 'danger',    // 红色
        '102': 'success',   // 绿色
        '103': 'warning',   // 黄色
        '104': 'info',      // 蓝色
        '0': ''             // 通用 - 默认
      }
      return types[career] || 'primary'
    }
    
    // 获取稀有度标签类型
    const getRareTagType = (rare) => {
      const types = {
        '0': '',
        '1': 'success',
        '2': 'warning',
        '3': 'danger'
      }
      return types[rare] || ''
    }
    
    // 加载天赋数据
    const loadTalentData = async () => {
      try {
        await gameDataService.loadAllData()
        allTalents.value = gameDataService.talents || []
        heroes.value = gameDataService.heroes || []
        console.log('加载的英雄数据:', heroes.value)
        // 根据英雄数据生成职业映射 - 使用英雄名称
        console.log('开始生成职业映射...')
        careerMap.value = { '0': '通用' }  // 重置职业映射
        
        const heroList = heroes.value || []
        heroList.forEach(hero => {
          console.log('处理英雄:', hero.name, '职业ID:', hero.career, '类型:', typeof hero.career)
          if (hero.career && hero.name) {
            // 确保career转换为字符串作为key
            const careerKey = hero.career.toString()
            careerMap.value[careerKey] = hero.name
            console.log('已映射:', careerKey, '->', hero.name)
          }
        })
        
        console.log('最终职业映射:', careerMap.value)
      } catch (error) {
        console.error('加载天赋数据失败:', error)
        // 确保错误时也有默认值
        allTalents.value = []
        heroes.value = []
      }
    }
    
    // 按职业筛选
    const filterByCareer = () => {
      // 计算属性会自动更新
    }
    
    // 添加天赋
    const addTalent = (talent) => {
      // 检查是否已经添加过
      const exists = selectedTalents.value.find(t => t.id === talent.id)
      if (exists) {
        ElMessage.warning('该天赋已经添加过了')
        return
      }
      
      selectedTalents.value.push({
        id: talent.id,
        career: talent.career,
        name: talent.name,
        desc: talent.desc,
        upLevel: talent.upLevel || 1, // 确保至少1级
        level: talentForm.grade, // 使用默认等级
        talentDescDic: talent.talentDescDic
      })
      
      ElMessage.success(`已添加天赋: ${talent.name}`)
    }
    
    // 移除天赋
    const removeTalent = (talentId) => {
      const index = selectedTalents.value.findIndex(t => t.id === talentId)
      if (index > -1) {
        const talent = selectedTalents.value[index]
        selectedTalents.value.splice(index, 1)
        ElMessage.success(`已移除天赋: ${talent.name}`)
      }
    }
    
    // 清空所有天赋
    const clearAllTalents = () => {
      const count = selectedTalents.value.length
      selectedTalents.value = []
      ElMessage.success(`已清空 ${count} 个天赋`)
    }

    // 一键添加全部天赋
    const addAllTalents = () => {
      if (!talents.value || talents.value.length === 0) {
        ElMessage.warning('当前筛选条件下没有可添加的天赋')
        return
      }

      let addedCount = 0
      let skippedCount = 0

      talents.value.forEach(talent => {
        // 检查是否已经添加过
        const exists = selectedTalents.value.find(t => t.id === talent.id)
        if (!exists) {
          selectedTalents.value.push({
            id: talent.id,
            career: talent.career,
            name: talent.name,
            desc: talent.desc,
            upLevel: talent.upLevel || 1,
            level: talentForm.grade,
            talentDescDic: talent.talentDescDic
          })
          addedCount++
        } else {
          skippedCount++
        }
      })

      if (addedCount > 0) {
        ElMessage.success(`成功添加 ${addedCount} 个天赋${skippedCount > 0 ? `，跳过 ${skippedCount} 个已添加的天赋` : ''}`)
      } else {
        ElMessage.info('所有天赋都已经添加过了')
      }
    }

    // 一键添加当前页天赋
    const addCurrentPageTalents = () => {
      if (!talentTableRef.value) {
        ElMessage.warning('表格未初始化')
        return
      }

      const currentPageData = talentTableRef.value.getCurrentPageData()
      if (!currentPageData || currentPageData.length === 0) {
        ElMessage.warning('当前页没有可添加的天赋')
        return
      }

      let addedCount = 0
      let skippedCount = 0

      currentPageData.forEach(talent => {
        const exists = selectedTalents.value.find(t => t.id === talent.id)
        if (!exists) {
          selectedTalents.value.push({
            id: talent.id,
            career: talent.career,
            name: talent.name,
            desc: talent.desc,
            upLevel: talent.upLevel || 1,
            level: talentForm.grade,
            talentDescDic: talent.talentDescDic
          })
          addedCount++
        } else {
          skippedCount++
        }
      })

      if (addedCount > 0) {
        ElMessage.success(`成功添加 ${addedCount} 个天赋${skippedCount > 0 ? `，跳过 ${skippedCount} 个已添加的天赋` : ''}`)
      } else {
        ElMessage.info('当前页天赋都已经添加过了')
      }
    }

    // 生成代码
    const generateCode = () => {
      if (selectedTalents.value.length === 0) {
        ElMessage.warning('请先选择至少一个天赋')
        return
      }
      
      let code = 'require("Utils")\n'
      code += `local heroId = ${talentForm.heroId}\n\n`
      
      // 按等级分组天赋
      const talentsByLevel = {}
      selectedTalents.value.forEach(talent => {
        if (!talentsByLevel[talent.level]) {
          talentsByLevel[talent.level] = []
        }
        talentsByLevel[talent.level].push(talent)
      })
      
      // 为每个等级生成单独的调用
      Object.keys(talentsByLevel).sort((a, b) => a - b).forEach(level => {
        const talents = talentsByLevel[level]
        code += `-- 等级 ${level} 天赋\n`
        code += `local level${level}Talents = {`
        code += talents.map(t => t.id).join(',')
        code += `} -- ${talents.map(t => t.name).join(', ')}\n`
        code += `Utils.addTalents(heroId, ${level}, level${level}Talents)\n\n`
      })
      
      code += '-- 天赋详情:\n'
      selectedTalents.value.forEach(talent => {
        code += `-- ${talent.name} (ID: ${talent.id}) - 等级 ${talent.level}/${talent.upLevel}\n`
        // 如果有对应等级的描述，显示出来
        if (talent.talentDescDic && talent.talentDescDic[talent.level]) {
          code += `--   效果: ${talent.talentDescDic[talent.level].Desc}\n`
        }
      })
      
      generatedCode.value = code
      ElMessage.success('代码生成成功！')
    }
    
    // 复制代码
    const copyCode = async () => {
      await copyToClipboard(generatedCode.value, '天赋代码已复制到剪贴板！')
    }
    
    // 下载代码
    const downloadCode = async () => {
      const fileName = `天赋配置_${selectedTalents.value.length}个`
      await downloadLuaFile(generatedCode.value, fileName)
    }
    
    // 监听全局heroId的变化
    watch(globalHeroId, (newValue) => {
      if (newValue && newValue !== talentForm.heroId) {
        talentForm.heroId = newValue
        console.log('TalentTab: 全局英雄ID已更新为:', newValue)
      }
    }, { immediate: true })
    
    onMounted(() => {
      loadTalentData()
    })
    
    return {
      talentForm,
      generatedCode,
      careerFilter,
      talents,
      selectedTalents,
      careerMap,
      rareMap,
      getCareerName,
      getRareName,
      getCareerTagType,
      getRareTagType,
      filterByCareer,
      addTalent,
      removeTalent,
      clearAllTalents,
      addAllTalents,
      addCurrentPageTalents,
      talentTableRef,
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
.talent-tab {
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


.talent-form {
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

/* 已选天赋容器 */
.selected-talents-container {
  min-height: 60px;
  max-height: 400px; /* 最大高度，超出时滚动 */
  border: 1px dashed #d9d9d9;
  border-radius: 4px;
  padding: 15px;
  overflow-y: auto; /* 垂直滚动 */
  scrollbar-width: thin; /* Firefox */
  scrollbar-color: #c1c1c1 #f1f1f1; /* Firefox */
}

/* Webkit 滚动条样式 */
.selected-talents-container::-webkit-scrollbar {
  width: 6px;
}

.selected-talents-container::-webkit-scrollbar-track {
  background: #f1f1f1;
  border-radius: 3px;
}

.selected-talents-container::-webkit-scrollbar-thumb {
  background: #c1c1c1;
  border-radius: 3px;
}

.selected-talents-container::-webkit-scrollbar-thumb:hover {
  background: #a1a1a1;
}

/* 多列网格布局 - 默认三列 */
.selected-talents-grid {
  display: grid;
  grid-template-columns: 1fr 1fr 1fr; /* 默认三列 */
  gap: 12px;
  width: 100%;
}

/* 响应式设计 */
@media (max-width: 1200px) {
  .selected-talents-grid {
    grid-template-columns: 1fr 1fr; /* 中屏幕两列 */
  }
}

@media (max-width: 768px) {
  .selected-talents-grid {
    grid-template-columns: 1fr; /* 小屏幕时单列显示 */
  }
  
  .selected-talents-container {
    max-height: 300px; /* 小屏幕时降低最大高度 */
  }
}

/* 天赋项目 */
.talent-item {
  padding: 12px;
  border: 1px solid #e4e7ed;
  border-radius: 6px;
  background-color: #fafafa;
  break-inside: avoid; /* 避免项目被分割到不同列 */
}

/* 天赋信息布局 */
.talent-info {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

/* 天赋控制区域 */
.talent-controls {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.talent-name-tag {
  flex-shrink: 0;
}

.talent-level-label {
  color: #606266;
  font-size: 14px;
  font-weight: 500;
}

.talent-level-input {
  width: 80px;
}

.no-talents {
  text-align: center;
  color: #999;
  font-style: italic;
  padding: 20px;
}

.talent-tooltip {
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

.talent-name {
  cursor: help;
  text-decoration: underline;
  text-decoration-style: dotted;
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
</style>