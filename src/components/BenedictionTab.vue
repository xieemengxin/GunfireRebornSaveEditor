<template>
  <div class="benediction-tab">
    <el-card class="form-card">
      <template #header>
        <div class="card-header">
          <span>灵佑添加配置</span>
        </div>
      </template>
      
      <el-form :model="benedictionForm" label-width="120px" class="benediction-form">
        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="英雄ID">
              <el-input v-model="benedictionForm.heroId" placeholder="请输入英雄ID" type="number" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="灵佑等级">
              <el-input-number v-model="benedictionForm.grade" :min="1" :max="99" />
              <div class="form-tip">
                灵佑等级范围 1-99，默认99级（最高等级）
              </div>
            </el-form-item>
          </el-col>
        </el-row>
        
        <!-- 灵佑选择 -->
        <el-form-item label="选择灵佑">
          <PaginatedTable
            ref="benedictionTableRef"
            :data="benedictions"
            :table-height="350"
            search-placeholder="搜索灵佑名称、ID或描述"
            :search-fields="['name', 'id', 'desc']"
            :show-filters="true"
            @row-click="addBenediction"
          >
            <template #filters>
              <el-select v-model="heroFilter" placeholder="选择英雄" @change="filterByHero" clearable>
                <el-option label="全部" value="" />
                <el-option 
                  v-for="(heroName, careerId) in heroMap" 
                  :key="careerId"
                  :label="heroName" 
                  :value="careerId"
                  v-if="careerId !== '0'"
                />
              </el-select>
            </template>
            <template #columns>
              <el-table-column prop="id" label="ID" width="100" />
              <el-table-column prop="name" label="灵佑名称" width="200" />
              <el-table-column prop="desc" label="描述" show-overflow-tooltip />
              <el-table-column prop="useHero" label="英雄" width="100">
                <template #default="{ row }">
                  <el-tag :type="getHeroTagType(row.useHero)" size="small">
                    {{ getHeroName(row.useHero) }}
                  </el-tag>
                </template>
              </el-table-column>
            </template>
          </PaginatedTable>
        </el-form-item>
        
        <!-- 已选择的灵佑 -->
        <el-form-item label="已选灵佑">
          <div class="selected-benedictions">
            <el-tag 
              v-for="benediction in selectedBenedictions" 
              :key="benediction.id"
              closable
              @close="removeBenediction(benediction.id)"
              class="benediction-tag"
              type="success"
            >
              {{ benediction.name }} (ID: {{ benediction.id }})
            </el-tag>
            <el-button 
              v-if="selectedBenedictions.length === 0"
              type="text" 
              class="add-benediction-btn"
            >
              点击上方表格添加灵佑
            </el-button>
          </div>
        </el-form-item>
        
        
        <!-- 快速操作 -->
        <el-form-item label="快速操作">
          <el-button-group>
            <el-button @click="addAllBenedictions" type="success">一键添加全部</el-button>
            <el-button @click="addCurrentPageBenedictions" type="primary">一键添加当前页</el-button>
            <el-button @click="clearAllBenedictions" type="warning">清空所有</el-button>
            <el-button @click="addRandomBenedictions" type="info">随机添加3个</el-button>
          </el-button-group>
          <div class="form-tip">
            一键添加全部：将当前筛选的所有灵佑添加到已选列表（跳过已添加的）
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
import { Document, CopyDocument, Download } from '@element-plus/icons-vue'
import gameDataService from '@/services/gameData'
import PaginatedTable from './PaginatedTable.vue'
import { copyCode as copyToClipboard, downloadLuaFile } from '@/utils/downloadUtils'

export default {
  name: 'BenedictionTab',
  components: {
    PaginatedTable
  },
  setup() {
    // 注入全局heroId
    const globalHeroId = inject('globalHeroId', ref(268437481))
    
    const benedictionForm = reactive({
      heroId: globalHeroId.value || 268437481,
      grade: 99
    })
    
    const generatedCode = ref('')
    const heroFilter = ref('')
    const benedictionTableRef = ref(null)

    // 灵佑数据
    const allBenedictions = ref([])
    const selectedBenedictions = ref([])
    const heroes = ref([])
    
    // 英雄映射 - 基于英雄数据动态生成
    const heroMap = ref({
      '0': '通用'
    })
    
    // 根据英雄筛选的灵佑数据
    const benedictions = computed(() => {
      if (!heroFilter.value) {
        return allBenedictions.value
      }
      return allBenedictions.value.filter(benediction => benediction.useHero === heroFilter.value)
    })
    
    // 获取英雄名称
    const getHeroName = (useHero) => {
      return heroMap.value[useHero] || '未知'
    }
    
    // 获取英雄标签类型
    const getHeroTagType = (useHero) => {
      const types = {
        '101': 'danger',    // 红色
        '102': 'success',   // 绿色
        '103': 'warning',   // 黄色
        '104': 'info',      // 蓝色
        '0': ''             // 通用 - 默认
      }
      return types[useHero] || 'primary'
    }
    
    // 加载灵佑数据
    const loadBenedictionData = async () => {
      try {
        await gameDataService.loadAllData()
        allBenedictions.value = gameDataService.benedictions
        heroes.value = gameDataService.heroes
        
        // 根据英雄数据生成英雄映射 - 使用英雄名称
        console.log('BenedictionTab 加载的英雄数据:', heroes.value?.length, '个英雄')
        const heroList = heroes.value || []
        heroList.forEach(hero => {
          if (hero.career && hero.name) {
            // 确保career转换为字符串作为key
            const careerKey = hero.career.toString()
            heroMap.value[careerKey] = hero.name
          }
        })
        console.log('BenedictionTab 最终英雄映射:', Object.keys(heroMap.value).length, '个映射')
      } catch (error) {
        console.error('加载灵佑数据失败:', error)
      }
    }
    
    // 按英雄筛选
    const filterByHero = () => {
      // 计算属性会自动更新
    }
    
    // 添加灵佑
    const addBenediction = (benediction) => {
      // 检查是否已经添加过
      const exists = selectedBenedictions.value.find(b => b.id === benediction.id)
      if (exists) {
        ElMessage.warning('该灵佑已经添加过了')
        return
      }
      
      selectedBenedictions.value.push({
        id: benediction.id,
        name: benediction.name,
        desc: benediction.desc,
        useHero: benediction.useHero
      })
      
      ElMessage.success(`已添加灵佑: ${benediction.name}`)
    }
    
    // 移除灵佑
    const removeBenediction = (benedictionId) => {
      const index = selectedBenedictions.value.findIndex(b => b.id === benedictionId)
      if (index > -1) {
        const benediction = selectedBenedictions.value[index]
        selectedBenedictions.value.splice(index, 1)
        ElMessage.success(`已移除灵佑: ${benediction.name}`)
      }
    }
    
    // 清空所有灵佑
    const clearAllBenedictions = () => {
      selectedBenedictions.value = []
      ElMessage.success('已清空所有灵佑')
    }

    // 一键添加全部灵佑
    const addAllBenedictions = () => {
      if (!benedictions.value || benedictions.value.length === 0) {
        ElMessage.warning('当前筛选条件下没有可添加的灵佑')
        return
      }

      let addedCount = 0
      let skippedCount = 0

      benedictions.value.forEach(benediction => {
        // 检查是否已经添加过
        const exists = selectedBenedictions.value.find(b => b.id === benediction.id)
        if (!exists) {
          selectedBenedictions.value.push({
            id: benediction.id,
            name: benediction.name,
            desc: benediction.desc,
            useHero: benediction.useHero
          })
          addedCount++
        } else {
          skippedCount++
        }
      })

      if (addedCount > 0) {
        ElMessage.success(`成功添加 ${addedCount} 个灵佑${skippedCount > 0 ? `，跳过 ${skippedCount} 个已添加的灵佑` : ''}`)
      } else {
        ElMessage.info('所有灵佑都已经添加过了')
      }
    }

    // 一键添加当前页灵佑
    const addCurrentPageBenedictions = () => {
      if (!benedictionTableRef.value) {
        ElMessage.warning('表格未初始化')
        return
      }

      const currentPageData = benedictionTableRef.value.getCurrentPageData()
      if (!currentPageData || currentPageData.length === 0) {
        ElMessage.warning('当前页没有可添加的灵佑')
        return
      }

      let addedCount = 0
      let skippedCount = 0

      currentPageData.forEach(benediction => {
        const exists = selectedBenedictions.value.find(b => b.id === benediction.id)
        if (!exists) {
          selectedBenedictions.value.push({
            id: benediction.id,
            name: benediction.name,
            desc: benediction.desc,
            useHero: benediction.useHero
          })
          addedCount++
        } else {
          skippedCount++
        }
      })

      if (addedCount > 0) {
        ElMessage.success(`成功添加 ${addedCount} 个灵佑${skippedCount > 0 ? `，跳过 ${skippedCount} 个已添加的灵佑` : ''}`)
      } else {
        ElMessage.info('当前页灵佑都已经添加过了')
      }
    }

    // 随机添加灵佑
    const addRandomBenedictions = () => {
      selectedBenedictions.value = []
      const shuffled = [...allBenedictions.value].sort(() => 0.5 - Math.random())
      const selected = shuffled.slice(0, 3)
      
      selected.forEach(benediction => {
        selectedBenedictions.value.push({
          id: benediction.id,
          name: benediction.name,
          desc: benediction.desc,
          useHero: benediction.useHero
        })
      })
      
      ElMessage.success('已随机添加3个灵佑')
    }
    
    // 生成代码
    const generateCode = () => {
      if (selectedBenedictions.value.length === 0) {
        ElMessage.warning('请先选择至少一个灵佑')
        return
      }
      
      const benedictionIds = selectedBenedictions.value.map(b => b.id).join(',')
      
      generatedCode.value = `require("Utils")
local heroId = ${benedictionForm.heroId}
local benGrade = ${benedictionForm.grade}
local benedictionList = {${benedictionIds}}
Utils.addBenedictions(heroId,benedictionList,benGrade)

-- 添加的灵佑:
${selectedBenedictions.value.map(b => `-- ${b.name} (ID: ${b.id}): ${b.desc}`).join('\n')}`
      
      ElMessage.success('代码生成成功！')
    }
    
    // 复制代码
    const copyCode = async () => {
      await copyToClipboard(generatedCode.value, '灵佑代码已复制到剪贴板！')
    }
    
    // 下载代码
    const downloadCode = async () => {
      const fileName = `灵佑配置_${selectedBenedictions.value.length}个`
      await downloadLuaFile(generatedCode.value, fileName)
    }
    
    // 监听全局heroId的变化
    watch(globalHeroId, (newValue) => {
      if (newValue && newValue !== benedictionForm.heroId) {
        benedictionForm.heroId = newValue
        console.log('BenedictionTab: 全局英雄ID已更新为:', newValue)
      }
    }, { immediate: true })
    
    onMounted(() => {
      loadBenedictionData()
    })
    
    return {
      benedictionForm,
      generatedCode,
      heroFilter,
      benedictions,
      selectedBenedictions,
      heroMap,
      getHeroName,
      getHeroTagType,
      filterByHero,
      addBenediction,
      removeBenediction,
      clearAllBenedictions,
      addAllBenedictions,
      addCurrentPageBenedictions,
      addRandomBenedictions,
      benedictionTableRef,
      generateCode,
      copyCode,
      downloadCode,
      Document,
      CopyDocument,
      Download
    }
  }
}
</script>

<style scoped>
.benediction-tab {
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


.benediction-form {
  margin-top: 20px;
}

/* 表单提示文字 */
.form-tip {
  font-size: 12px;
  color: #909399;
  margin-top: 4px;
  line-height: 1.3;
}

.selected-benedictions {
  min-height: 60px;
  border: 1px dashed #d9d9d9;
  border-radius: 4px;
  padding: 10px;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.benediction-tag {
  margin: 2px;
}

.add-benediction-btn {
  color: #999;
  font-style: italic;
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