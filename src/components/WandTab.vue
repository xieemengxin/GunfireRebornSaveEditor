<template>
  <div class="wand-tab">
    <el-card class="wand-card">
      <template #header>
        <div class="card-header">
          <span>令牌生成器</span>
        </div>
      </template>
      
      <el-form :model="wandForm" label-width="120px">
        <!-- 基础配置 -->
        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="英雄ID">
              <el-input-number v-model="wandForm.heroId" :min="1" />
            </el-form-item>
          </el-col>
        </el-row>
        
        <!-- 第一步：添加令牌 -->
        <el-divider content-position="left">
          <el-icon><Star /></el-icon>
          第一步：添加令牌
        </el-divider>
        
        <el-form-item label="选择令牌">
          <PaginatedTable
            :data="wands"
            table-height="300px"
            search-placeholder="搜索令牌名称或ID"
            :search-fields="['name', 'id']"
            @row-click="selectWand"
          >
            <template #columns>
              <el-table-column prop="id" label="ID" width="100" />
              <el-table-column prop="name" label="令牌名称" width="200" />
              <el-table-column label="等级信息" min-width="300">
                <template #default="{ row }">
                  <div class="level-info">
                    <span 
                      v-for="(level, key) in row.wandLevelDict" 
                      :key="key" 
                      class="level-item"
                      :class="getLevelClass(key)"
                    >
                      等级{{ key }}: {{ level.Desc }}
                    </span>
                  </div>
                </template>
              </el-table-column>
            </template>
          </PaginatedTable>
        </el-form-item>
        
        <!-- 已选择的令牌 -->
        <el-form-item label="已选令牌">
          <div v-if="selectedWand" class="selected-wand">
            <el-tag type="primary" size="large" closable @close="clearSelectedWand">
              [{{ selectedWand.id }}] {{ selectedWand.name }}
            </el-tag>
            <div class="wand-config">
              <el-form-item label="令牌等级" style="margin-top: 10px;">
                <el-input-number 
                  v-model="wandForm.wandLevel" 
                  :min="selectedWand.minLevel || 1" 
                  :max="selectedWand.maxLevel || 5" 
                />
                <div class="level-tip" v-if="selectedWand.availableLevels">
                  可用等级: {{ selectedWand.availableLevels.join(', ') }}
                </div>
              </el-form-item>
            </div>
          </div>
          <span v-else class="no-selection">请选择一个令牌</span>
        </el-form-item>
        
        <!-- 第二步：添加魂玉 -->
        <el-divider content-position="left">
          <el-icon><Present /></el-icon>
          第二步：添加魂玉
        </el-divider>
        
        <el-form-item label="选择魂玉">
          <PaginatedTable
            :data="wandComps"
            table-height="300px"
            search-placeholder="搜索魂玉名称或ID"
            :search-fields="['name', 'id']"
            @row-click="selectWandComp"
          >
            <template #columns>
              <el-table-column prop="id" label="ID" width="100" />
              <el-table-column prop="name" label="魂玉名称" width="200" />
              <el-table-column label="类型" width="100">
                <template #default="{ row }">
                  <el-tag :type="getCompTypeTagType(row.type)" size="small">
                    {{ getCompTypeName(row.type) }}
                  </el-tag>
                </template>
              </el-table-column>
              <el-table-column label="描述" min-width="300">
                <template #default="{ row }">
                  <div class="comp-desc">
                    <span 
                      v-for="(level, key) in row.compLevelDict" 
                      :key="key" 
                      class="desc-item"
                      :class="getLevelClass(key)"
                    >
                      等级{{ key }}: {{ level.Desc }}
                    </span>
                  </div>
                </template>
              </el-table-column>
            </template>
          </PaginatedTable>
        </el-form-item>
        
        <!-- 已选择的魂玉 -->
        <el-form-item label="已选魂玉">
          <div v-if="selectedWandComp" class="selected-comp">
            <el-tag type="success" size="large" closable @close="clearSelectedWandComp">
              [{{ selectedWandComp.id }}] {{ selectedWandComp.name }}
            </el-tag>
            <div class="comp-config">
              <el-row :gutter="20" style="margin-top: 10px;">
                <el-col :span="12">
                  <el-form-item label="魂玉等级">
                    <el-input-number 
                      v-model="wandForm.compLevel" 
                      :min="selectedWandComp.minLevel || 1" 
                      :max="selectedWandComp.maxLevel || 5" 
                    />
                    <div class="level-tip" v-if="selectedWandComp.availableLevels">
                      可用等级: {{ selectedWandComp.availableLevels.join(', ') }}
                    </div>
                  </el-form-item>
                </el-col>
                <el-col :span="12">
                  <el-form-item label="魂玉个数">
                    <el-input-number v-model="wandForm.compNum" :min="1" :max="99" />
                  </el-form-item>
                </el-col>
              </el-row>
            </div>
          </div>
          <span v-else class="no-selection">请选择一个魂玉</span>
        </el-form-item>
        
        <!-- 第三步：添加令牌词条 -->
        <el-divider content-position="left">
          <el-icon><Tools /></el-icon>
          第三步：添加令牌词条
        </el-divider>
        
        <el-form-item label="选择词条">
          <PaginatedTable
            :data="availableAbilities"
            table-height="300px"
            search-placeholder="搜索词条名称或ID"
            :search-fields="['name', 'id', 'desc']"
            :show-filters="true"
            @row-click="addAbility"
          >
            <template #filters>
              <el-select v-model="abilityTypeFilter" placeholder="选择词条类型" clearable>
                <el-option label="全部" value="" />
                <el-option label="正面效果" value="ABILITY_TYPE_POSITIVE" />
                <el-option label="负面效果" value="ABILITY_TYPE_NEGATIVE" />
              </el-select>
            </template>
            <template #columns>
              <el-table-column prop="id" label="ID" width="100" />
              <el-table-column prop="name" label="词条名称" width="200" />
              <el-table-column prop="desc" label="描述" show-overflow-tooltip />
              <el-table-column label="类型" width="100">
                <template #default="{ row }">
                  <el-tag :type="getAbilityTypeTagType(row.abilityType)" size="small">
                    {{ getAbilityTypeName(row.abilityType) }}
                  </el-tag>
                </template>
              </el-table-column>
              <el-table-column label="基础值" width="100">
                <template #default="{ row }">
                  {{ row.baseVal }}
                </template>
              </el-table-column>
            </template>
          </PaginatedTable>
        </el-form-item>
        
        <!-- 已选择的词条 -->
        <el-form-item label="已选词条">
          <div v-if="selectedAbilities.length > 0" class="selected-abilities">
            <div v-for="ability in selectedAbilities" :key="ability.id" class="ability-item">
              <div class="ability-info">
                <el-tag type="warning" size="large" class="ability-name-tag">
                  [{{ ability.id }}] {{ ability.name }}
                </el-tag>
                <div class="ability-config">
                  <el-row :gutter="20" style="margin-top: 10px;">
                    <el-col :span="12">
                      <div class="ability-config-label">品质等级:</div>
                      <el-input-number v-model="ability.quality" :min="0" :max="4" size="small" />
                    </el-col>
                    <el-col :span="12">
                      <div class="ability-config-label">浮动范围:</div>
                      <el-input-number v-model="ability.floatingRange" :min="0" :max="9999" size="small" />
                    </el-col>
                  </el-row>
                </div>
              </div>
              <el-button 
                type="danger" 
                size="small" 
                :icon="Delete" 
                circle 
                @click="removeAbility(ability.id)"
                class="remove-btn"
              />
            </div>
          </div>
          <div v-else class="no-abilities">
            <span>暂未选择词条</span>
          </div>
        </el-form-item>
        
        <!-- 快速操作 -->
        <el-form-item>
          <el-button type="primary" @click="generateCode" :disabled="!canGenerate">
            生成代码
          </el-button>
          <el-button @click="clearAll">清空所有</el-button>
        </el-form-item>
        
        <!-- 生成的代码 -->
        <el-form-item label="生成的代码">
          <el-tabs v-model="activeCodeTab" type="card">
            <!-- 第一步：添加令牌 -->
            <el-tab-pane label="第一步：添加令牌" name="step1">
              <el-input
                v-model="generatedCode.step1"
                type="textarea"
                :rows="10"
                readonly
                placeholder="选择令牌后生成第一步代码"
              />
              <div style="margin-top: 10px;">
                <el-button type="success" @click="copyCode('step1')" :disabled="!generatedCode.step1">
                  复制第一步代码
                </el-button>
              </div>
            </el-tab-pane>
            
            <!-- 第二步：添加魂玉 -->
            <el-tab-pane label="第二步：添加魂玉" name="step2">
              <el-input
                v-model="generatedCode.step2"
                type="textarea"
                :rows="10"
                readonly
                placeholder="选择魂玉后生成第二步代码"
              />
              <div style="margin-top: 10px;">
                <el-button type="success" @click="copyCode('step2')" :disabled="!generatedCode.step2">
                  复制第二步代码
                </el-button>
              </div>
            </el-tab-pane>
            
            <!-- 第三步：添加令牌词条 -->
            <el-tab-pane label="第三步：添加词条" name="step3">
              <el-input
                v-model="generatedCode.step3"
                type="textarea"
                :rows="10"
                readonly
                placeholder="选择词条后生成第三步代码"
              />
              <div style="margin-top: 10px;">
                <el-button type="success" @click="copyCode('step3')" :disabled="!generatedCode.step3">
                  复制第三步代码
                </el-button>
              </div>
            </el-tab-pane>
            
            <!-- 完整代码 -->
            <el-tab-pane label="完整代码" name="all">
              <el-input
                v-model="generatedCode.all"
                type="textarea"
                :rows="15"
                readonly
                placeholder="生成所有步骤的完整代码"
              />
              <div style="margin-top: 10px;">
                <el-button type="success" @click="copyCode('all')" :disabled="!generatedCode.all">
                  复制完整代码
                </el-button>
              </div>
            </el-tab-pane>
          </el-tabs>
        </el-form-item>
      </el-form>
    </el-card>
  </div>
</template>

<script>
import { ref, reactive, computed, onMounted, inject, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { Star, Present, Tools, Delete } from '@element-plus/icons-vue'
import PaginatedTable from './PaginatedTable.vue'
import gameDataService from '../services/gameData'

export default {
  name: 'WandTab',
  components: {
    PaginatedTable,
    Star,
    Present,
    Tools,
    Delete
  },
  setup() {
    // 注入全局heroId
    const globalHeroId = inject('globalHeroId', ref(268437481))
    
    // 表单数据
    const wandForm = reactive({
      heroId: globalHeroId.value || 268437481,
      wandLevel: 3,
      compLevel: 3,
      compNum: 99
    })
    
    const generatedCode = ref({
      step1: '',
      step2: '',
      step3: '',
      all: ''
    })
    const activeCodeTab = ref('step1')
    const abilityTypeFilter = ref('')
    
    // 数据
    const allWands = ref([])
    const allWandComps = ref([])
    const allWandAbilities = ref([])
    
    // 选择的数据
    const selectedWand = ref(null)
    const selectedWandComp = ref(null)
    const selectedAbilities = ref([])
    
    // 计算属性
    const wands = computed(() => {
      return allWands.value.filter(wand => wand.isAvailable === 1)
    })
    
    const wandComps = computed(() => {
      return allWandComps.value
    })
    
    const availableAbilities = computed(() => {
      let filtered = allWandAbilities.value.filter(ability => ability.isAvailable === 1)
      
      if (abilityTypeFilter.value) {
        filtered = filtered.filter(ability => ability.abilityType === abilityTypeFilter.value)
      }
      
      return filtered
    })
    
    const canGenerate = computed(() => {
      return selectedWand.value || selectedWandComp.value || selectedAbilities.value.length > 0
    })
    
    // 类型映射
    const compTypeMap = {
      '0': '条件',
      '1': '行为'
    }
    
    const abilityTypeMap = {
      'ABILITY_TYPE_POSITIVE': '正面',
      'ABILITY_TYPE_NEGATIVE': '负面'
    }
    
    // 获取魂玉类型名称
    const getCompTypeName = (type) => {
      return compTypeMap[type] || '未知'
    }
    
    // 获取魂玉类型标签颜色
    const getCompTypeTagType = (type) => {
      const types = {
        '0': 'primary',  // 条件 - 蓝色
        '1': 'success'   // 行为 - 绿色
      }
      return types[type] || ''
    }
    
    // 获取词条类型名称
    const getAbilityTypeName = (type) => {
      return abilityTypeMap[type] || '未知'
    }
    
    // 获取词条类型标签颜色
    const getAbilityTypeTagType = (type) => {
      const types = {
        'ABILITY_TYPE_POSITIVE': 'success',  // 正面 - 绿色
        'ABILITY_TYPE_NEGATIVE': 'danger'    // 负面 - 红色
      }
      return types[type] || ''
    }
    
    // 获取等级样式类
    const getLevelClass = (level) => {
      const levelNum = parseInt(level)
      if (levelNum <= 1) return 'level-1'
      if (levelNum <= 2) return 'level-2'
      if (levelNum <= 3) return 'level-3'
      if (levelNum <= 4) return 'level-4'
      return 'level-5'
    }
    
    // 加载数据
    const loadWandData = async () => {
      try {
        await gameDataService.loadAllData()
        // 如果gameDataService中没有对应数据，使用空数组
        allWands.value = gameDataService.wands || []
        allWandComps.value = gameDataService.wandComps || []
        allWandAbilities.value = gameDataService.wandAbilities || []
      } catch (error) {
        console.error('加载令牌数据失败:', error)
        // 确保错误时也有默认值
        allWands.value = []
        allWandComps.value = []
        allWandAbilities.value = []
      }
    }
    
    // 选择令牌
    const selectWand = (wand) => {
      // 计算可用等级
      const availableLevels = []
      if (wand.wandLevelDict) {
        Object.keys(wand.wandLevelDict).forEach(level => {
          const levelNum = parseInt(level)
          if (levelNum && levelNum >= 1 && levelNum <= 5) {
            availableLevels.push(levelNum)
          }
        })
      }
      availableLevels.sort((a, b) => a - b)
      
      // 计算最小最大等级
      const minLevel = availableLevels.length > 0 ? Math.min(...availableLevels) : 1
      const maxLevel = availableLevels.length > 0 ? Math.max(...availableLevels) : 5
      
      // 保存令牌信息并添加等级信息
      selectedWand.value = {
        ...wand,
        availableLevels: availableLevels.length > 0 ? availableLevels : [1, 2, 3, 4, 5],
        minLevel,
        maxLevel
      }
      
      // 设置默认等级为最高可用等级
      wandForm.wandLevel = maxLevel
      
      const levelInfo = availableLevels.length > 0 ? `(可用等级: ${availableLevels.join(', ')}, 默认: ${maxLevel})` : ''
      ElMessage.success(`已选择令牌: ${wand.name} ${levelInfo}`)
    }
    
    // 清除选择的令牌
    const clearSelectedWand = () => {
      selectedWand.value = null
      ElMessage.success('已清除选择的令牌')
    }
    
    // 选择魂玉
    const selectWandComp = (comp) => {
      // 计算可用等级
      const availableLevels = []
      if (comp.compLevelDict) {
        Object.keys(comp.compLevelDict).forEach(level => {
          const levelNum = parseInt(level)
          if (levelNum && levelNum >= 1 && levelNum <= 5) {
            availableLevels.push(levelNum)
          }
        })
      }
      availableLevels.sort((a, b) => a - b)
      
      // 计算最小最大等级
      const minLevel = availableLevels.length > 0 ? Math.min(...availableLevels) : 1
      const maxLevel = availableLevels.length > 0 ? Math.max(...availableLevels) : 5
      
      // 保存魂玉信息并添加等级信息
      selectedWandComp.value = {
        ...comp,
        availableLevels: availableLevels.length > 0 ? availableLevels : [1, 2, 3, 4, 5],
        minLevel,
        maxLevel
      }
      
      // 设置默认等级为最高可用等级
      wandForm.compLevel = maxLevel
      
      const levelInfo = availableLevels.length > 0 ? `(可用等级: ${availableLevels.join(', ')}, 默认: ${maxLevel})` : ''
      ElMessage.success(`已选择魂玉: ${comp.name} ${levelInfo}`)
    }
    
    // 清除选择的魂玉
    const clearSelectedWandComp = () => {
      selectedWandComp.value = null
      ElMessage.success('已清除选择的魂玉')
    }
    
    // 添加词条
    const addAbility = (ability) => {
      // 检查是否已经添加过
      const exists = selectedAbilities.value.find(a => a.id === ability.id)
      if (exists) {
        ElMessage.warning('该词条已经添加过了')
        return
      }
      
      selectedAbilities.value.push({
        id: ability.id,
        name: ability.name,
        desc: ability.desc,
        quality: 4,  // 默认品质等级
        floatingRange: 9999  // 默认浮动范围
      })
      
      ElMessage.success(`已添加词条: ${ability.name}`)
    }
    
    // 移除词条
    const removeAbility = (abilityId) => {
      const index = selectedAbilities.value.findIndex(a => a.id === abilityId)
      if (index > -1) {
        const removed = selectedAbilities.value.splice(index, 1)[0]
        ElMessage.success(`已移除词条: ${removed.name}`)
      }
    }
    
    // 清空所有
    const clearAll = () => {
      selectedWand.value = null
      selectedWandComp.value = null
      selectedAbilities.value = []
      generatedCode.value = {
        step1: '',
        step2: '',
        step3: '',
        all: ''
      }
      ElMessage.success('已清空所有选择')
    }
    
    // 生成基础头部代码
    const generateBaseCode = () => {
      let code = 'require("Utils")\n'
      code += 'local inspect = GMP.importModule("inspect")\n'
      code += 'local builtins = GMP.importModule("builtins")\n'
      code += `local heroId = ${wandForm.heroId}\n`
      code += 'local Master = Utils.getMaster(heroId)\n\n'
      return code
    }
    
    // 生成代码
    const generateCode = () => {
      if (!canGenerate.value) {
        ElMessage.warning('请至少选择一个步骤的内容')
        return
      }
      
      // 第一步：添加令牌
      if (selectedWand.value) {
        let step1Code = '--添加令牌\n'
        step1Code += generateBaseCode()
        step1Code += `local wandId = ${selectedWand.value.id} --令牌SID: ${selectedWand.value.name}\n`
        step1Code += `local wandLevel = ${wandForm.wandLevel}  --令牌等级\n`
        step1Code += 'Master.m_WandCon.AddWand(wandId,wandLevel,"GM")\n'
        generatedCode.value.step1 = step1Code
      } else {
        generatedCode.value.step1 = ''
      }
      
      // 第二步：添加魂玉
      if (selectedWandComp.value) {
        let step2Code = '--添加魂玉\n'
        step2Code += generateBaseCode()
        step2Code += `local compId = ${selectedWandComp.value.id} --魂玉SID: ${selectedWandComp.value.name}\n`
        step2Code += `local compLevel = ${wandForm.compLevel} --魂玉等级\n`
        step2Code += `local compNum = ${wandForm.compNum} --魂玉个数\n`
        step2Code += 'Master.m_WandCon.AddBagComp(compId, compLevel, compNum, "GM")\n'
        generatedCode.value.step2 = step2Code
      } else {
        generatedCode.value.step2 = ''
      }
      
      // 第三步：添加令牌词条
      if (selectedAbilities.value.length > 0) {
        let step3Code = '--添加令牌词条，需要装上令牌 AddWandAbility(iWand, iAbility, iQuality=0, iFloatingRange=0, sReason=\'\')\n'
        step3Code += generateBaseCode()
        step3Code += 'local iWand = Master.m_WandCon.m_CurWand\n'
        
        selectedAbilities.value.forEach(ability => {
          step3Code += `local iQuality = ${ability.quality}\n`
          step3Code += `local iFloatingRange = ${ability.floatingRange}\n`
          step3Code += `Master.m_WandCon.AddWandAbility(iWand, ${ability.id}, iQuality, iFloatingRange, 'GM') --${ability.name}\n`
        })
        generatedCode.value.step3 = step3Code
      } else {
        generatedCode.value.step3 = ''
      }
      
      // 生成完整代码（所有步骤合并，但每步保持独立的头部）
      let allCode = ''
      if (generatedCode.value.step1) {
        allCode += generatedCode.value.step1 + '\n\n'
      }
      if (generatedCode.value.step2) {
        allCode += generatedCode.value.step2 + '\n\n'
      }
      if (generatedCode.value.step3) {
        allCode += generatedCode.value.step3 + '\n\n'
      }
      generatedCode.value.all = allCode.trim()
      
      ElMessage.success('代码生成成功！')
    }
    
    // 复制代码
    const copyCode = async (step = 'all') => {
      try {
        const codeToCopy = generatedCode.value[step]
        if (!codeToCopy) {
          ElMessage.warning('该步骤暂无代码')
          return
        }
        if (navigator.clipboard && window.isSecureContext) {
          await navigator.clipboard.writeText(codeToCopy)
        } else {
          const textarea = document.createElement('textarea')
          textarea.value = codeToCopy
          textarea.style.position = 'fixed'
          textarea.style.left = '-9999px'
          document.body.appendChild(textarea)
          textarea.select()
          document.execCommand('copy')
          document.body.removeChild(textarea)
        }
        const stepNames = {
          step1: '第一步',
          step2: '第二步', 
          step3: '第三步',
          all: '完整'
        }
        ElMessage.success(`${stepNames[step]}代码已复制到剪贴板`)
      } catch (err) {
        console.error('复制失败:', err)
        ElMessage.error('复制失败，请手动复制')
      }
    }
    
    // 监听全局heroId的变化
    watch(globalHeroId, (newValue) => {
      if (newValue && newValue !== wandForm.heroId) {
        wandForm.heroId = newValue
        console.log('WandTab: 全局英雄ID已更新为:', newValue)
      }
    }, { immediate: true })
    
    onMounted(() => {
      loadWandData()
    })
    
    return {
      wandForm,
      generatedCode,
      activeCodeTab,
      abilityTypeFilter,
      wands,
      wandComps,
      availableAbilities,
      selectedWand,
      selectedWandComp,
      selectedAbilities,
      canGenerate,
      getCompTypeName,
      getCompTypeTagType,
      getAbilityTypeName,
      getAbilityTypeTagType,
      getLevelClass,
      selectWand,
      clearSelectedWand,
      selectWandComp,
      clearSelectedWandComp,
      addAbility,
      removeAbility,
      clearAll,
      generateCode,
      copyCode
    }
  }
}
</script>

<style scoped>
.wand-card {
  margin: 20px;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.level-info, .comp-desc {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.level-item, .desc-item {
  font-size: 12px;
  color: #666;
  background: #f5f5f5;
  padding: 2px 6px;
  border-radius: 3px;
  transition: all 0.3s ease;
}

/* 等级颜色样式 */
.level-1 {
  background: linear-gradient(135deg, #e8f4fd, #d1e7dd);
  color: #0f5132;
  border: 1px solid #a3cfbb;
}

.level-2 {
  background: linear-gradient(135deg, #d1ecf1, #bee5eb);
  color: #0c5460;
  border: 1px solid #86cfda;
}

.level-3 {
  background: linear-gradient(135deg, #fff3cd, #ffeaa7);
  color: #856404;
  border: 1px solid #ffc107;
}

.level-4 {
  background: linear-gradient(135deg, #f8d7da, #f5c6cb);
  color: #721c24;
  border: 1px solid #dc3545;
}

.level-5 {
  background: linear-gradient(135deg, #e2e3e5, #d6d8db);
  color: #383d41;
  border: 1px solid #6c757d;
  font-weight: bold;
}

.selected-wand, .selected-comp {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.wand-config, .comp-config {
  padding-left: 10px;
  border-left: 3px solid #409eff;
}

.level-tip {
  font-size: 12px;
  color: #909399;
  margin-top: 4px;
  line-height: 1.3;
}

.no-selection {
  color: #999;
  font-style: italic;
}

.selected-abilities {
  display: flex;
  flex-direction: column;
  gap: 15px;
}

.ability-item {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 15px;
  border: 1px solid #e4e7ed;
  border-radius: 6px;
  background: #fafafa;
}

.ability-info {
  flex: 1;
}

.ability-name-tag {
  margin-bottom: 10px;
}

.ability-config {
  margin-top: 10px;
  padding-left: 10px;
  border-left: 3px solid #e6a23c;
}

.ability-config-label {
  font-size: 12px;
  color: #666;
  margin-bottom: 5px;
}

.remove-btn {
  flex-shrink: 0;
  margin-top: 5px;
}

.no-abilities {
  text-align: center;
  padding: 20px;
  color: #999;
  font-style: italic;
}
</style>