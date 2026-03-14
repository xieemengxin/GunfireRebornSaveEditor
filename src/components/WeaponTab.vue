<template>
  <div class="weapon-tab">
    <el-card class="form-card">
      <template #header>
        <div class="card-header">
          <span>武器添加配置</span>
        </div>
      </template>
      
      <el-form :model="weaponForm" label-width="120px" class="weapon-form">
        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="英雄ID">
              <el-input v-model="weaponForm.heroId" placeholder="请输入英雄ID" type="number" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="武器SID">
              <el-input v-model="weaponForm.weaponSID" placeholder="请输入武器SID" type="number" />
            </el-form-item>
          </el-col>
        </el-row>
        
        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="武器等级">
              <el-input-number v-model="weaponForm.grade" :min="1" :max="20" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="已选武器">
              <el-tag v-if="selectedWeapon" closable @close="clearSelectedWeapon" type="success">
                {{ selectedWeapon.name }} (ID: {{ selectedWeapon.id }})
              </el-tag>
              <span v-else class="no-selection">未选择武器</span>
            </el-form-item>
          </el-col>
        </el-row>
        
        <!-- 武器选择表格 -->
        <el-form-item label="选择武器">
          <PaginatedTable
            :data="weapons"
            :table-height="350"
            search-placeholder="搜索武器名称、ID或描述"
            :search-fields="['name', 'id', 'desc']"
            @row-click="selectWeapon"
          >
            <template #columns>
              <el-table-column prop="id" label="SID" width="100" />
              <el-table-column prop="name" label="武器名称" width="200" />
              <el-table-column prop="desc" label="描述" min-width="300">
                <template #default="{ row }">
                  <div class="desc-cell">{{ row.desc }}</div>
                </template>
              </el-table-column>
              <el-table-column prop="shape" label="形状ID" width="100" />
            </template>
          </PaginatedTable>
        </el-form-item>
        
        <!-- 铭刻配置 -->
        <el-form-item label="铭刻配置">
          <div class="inscription-config">
            <div class="selected-inscriptions">
              <el-tag
                v-for="(inscription, index) in selectedInscriptions"
                :key="index"
                closable
                @close="removeInscription(index)"
                class="inscription-tag"
                :type="getInscriptionType(inscription)"
              >
                {{ inscription.name }} (ID: {{ inscription.id }})
              </el-tag>
              <el-button 
                v-if="selectedInscriptions.length === 0"
                type="text" 
                class="add-inscription-btn"
              >
                点击下方表格添加铭刻
              </el-button>
            </div>
            
            <!-- 品质筛选 -->
            <div style="margin-bottom: 10px; display: flex; align-items: center; gap: 10px;">
              <label style="font-weight: 500; color: #606266;">品质筛选：</label>
              <el-select v-model="inscriptionQualityFilter" placeholder="选择品质筛选" style="width: 200px;">
                <el-option label="全部品质" :value="0" />
                <el-option label="白色品质 (1)" :value="1" />
                <el-option label="绿色品质 (2)" :value="2" />
                <el-option label="蓝色品质 (3)" :value="3" />
                <el-option label="金色品质 (4)" :value="4" />
              </el-select>
            </div>

            <!-- 铭刻选择表格 -->
            <PaginatedTable
              :data="filteredInscriptions"
              :table-height="300"
              search-placeholder="搜索铭刻名称、ID或效果"
              :search-fields="['name', 'id', 'desc']"
              :default-page-size="10"
              @row-click="selectInscription"
            >
              <template #columns>
                <el-table-column prop="id" label="ID" width="100" />
                <el-table-column label="铭刻名称" width="180">
                  <template #default="{ row }">
                    <el-tag :type="getInscriptionType(row)" size="small">
                      {{ row.name }}
                    </el-tag>
                  </template>
                </el-table-column>
                <el-table-column prop="desc" label="效果" min-width="300">
                  <template #default="{ row }">
                    <div class="desc-cell">{{ row.desc }}</div>
                  </template>
                </el-table-column>
                <el-table-column prop="weight" label="权重" width="80" />
              </template>
            </PaginatedTable>
          </div>
        </el-form-item>
        
        <!-- 强化配置 -->
        <el-form-item label="强化配置">
          <div class="enhance-config">
            <el-table 
              :data="enhanceOptions" 
              @row-click="handleEnhanceRowClick"
              style="width: 100%"
              :row-class-name="getEnhanceRowClass"
            >
              <el-table-column width="50" align="center">
                <template #default="{ row }">
                  <el-radio 
                    v-model="selectedEnhanceId" 
                    :label="row.id"
                    @change="selectEnhance"
                  />
                </template>
              </el-table-column>
              <el-table-column prop="name" label="强化模组" width="120" />
              <el-table-column prop="id" label="ID" width="80">
                <template #default="{ row }">
                  [{{ row.id }}]
                </template>
              </el-table-column>
              <el-table-column prop="attrName" label="属性" min-width="100">
                <template #default="{ row }">
                  <span v-if="row.attrName">{{ row.attrName }}</span>
                  <span v-else class="no-attr">-</span>
                </template>
              </el-table-column>
            </el-table>
            
            <!-- 自定义数值配置 -->
            <div class="enhance-values" v-if="selectedEnhanceId !== '0'">
              <el-row :gutter="10" style="margin-top: 15px;">
                <el-col :span="12">
                  <el-form-item label="数值1">
                    <el-input-number 
                      v-model="weaponForm.enhance.value1" 
                      placeholder="数值1" 
                      :min="0"
                      :step="100"
                    />
                  </el-form-item>
                </el-col>
                <el-col :span="12">
                  <el-form-item label="数值2">
                    <el-input-number 
                      v-model="weaponForm.enhance.value2" 
                      placeholder="数值2" 
                      :min="0"
                      :step="100"
                    />
                  </el-form-item>
                </el-col>
              </el-row>
            </div>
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
import { ref, reactive, onMounted, inject, watch, computed } from 'vue'
import { ElMessage } from 'element-plus'
import { Document, CopyDocument, Download } from '@element-plus/icons-vue'
import gameDataService from '@/services/gameData'
import PaginatedTable from './PaginatedTable.vue'
import { copyOrDownload, copyCode as copyToClipboard, downloadLuaFile } from '@/utils/downloadUtils'

export default {
  name: 'WeaponTab',
  components: {
    PaginatedTable,
    Document,
    CopyDocument,
    Download
  },
  setup() {
    const globalHeroId = inject('globalHeroId', null)
    
    const weaponForm = reactive({
      heroId: globalHeroId.value,
      weaponSID: 1402,
      grade: 10,
      enhance: {
        id: '13804',
        attrName: 'AttSpeed',
        value1: 3000,
        value2: 0
      }
    })
    
    // 如果有全局heroId，自动填充
    if (globalHeroId && globalHeroId.value) {
      weaponForm.heroId = globalHeroId.value
    }
    
    const generatedCode = ref('')
    const selectedWeapon = ref(null)
    const selectedInscriptions = ref([])
    const selectedEnhanceId = ref('13804')
    const inscriptionQualityFilter = ref(0) // 铭刻品质筛选：0=全部, 1-4=对应品质

    // 武器和铭刻数据
    const weapons = ref([])
    const inscriptions = ref([])
    
    // 强化选项数据
    const enhanceOptions = ref([
      {
        id: '13801',
        name: '猛攻',
        attrName: 'Att'
      },
      {
        id: '13802',
        name: '扩容',
        attrName: 'MaxBullet'
      },
      {
        id: '13803',
        name: '灵巧',
        attrName: 'FillTime'
      },
      {
        id: '13804',
        name: '神速',
        attrName: 'AttSpeed'
      },
      {
        id: '13805',
        name: '暴击',
        attrName: 'CrazyEff'
      },
      {
        id: '13806',
        name: '多重',
        attrName: 'Trajectory'
      },
      {
        id: '13807',
        name: '幸运',
        attrName: 'LuckyHit'
      },
      {
        id: '13808',
        name: '元素',
        attrName: 'DebuffProb'
      }
    ])
    
    // 加载游戏数据
    const loadGameData = async () => {
      try {
        await gameDataService.loadAllData()
        weapons.value = gameDataService.weapons
        inscriptions.value = gameDataService.inscriptions
      } catch (error) {
        console.error('加载游戏数据失败:', error)
      }
    }
    
    // 选择武器
    const selectWeapon = (weapon) => {
      selectedWeapon.value = weapon
      weaponForm.weaponSID = parseInt(weapon.id)
      ElMessage.success(`已选择武器: ${weapon.name}`)
    }
    
    // 清除选中的武器
    const clearSelectedWeapon = () => {
      selectedWeapon.value = null
      weaponForm.weaponSID = ''
      ElMessage.success('已清除选中的武器')
    }
    
    // 选择铭刻
    const selectInscription = (inscription) => {
      // 检查是否已经添加过
      const exists = selectedInscriptions.value.find(item => item.id === inscription.id)
      if (exists) {
        ElMessage.warning('该铭刻已经添加过了')
        return
      }
      
      // 限制最多6个铭刻
      if (selectedInscriptions.value.length >= 6) {
        ElMessage.warning('最多只能添加6个铭刻')
        return
      }
      
      selectedInscriptions.value.push(inscription)
      ElMessage.success(`已添加铭刻: ${inscription.name}`)
    }
    
    // 移除铭刻
    const removeInscription = (index) => {
      const inscription = selectedInscriptions.value[index]
      selectedInscriptions.value.splice(index, 1)
      ElMessage.success(`已移除铭刻: ${inscription.name}`)
    }
    
    // 强化默认值映射 {enhanceId: [value1, value2]}
    const enhanceDefaults = {
      '13801': [4500, 0],    // 猛攻 Att: (3000, 4500, 0, 0)
      '13802': [6000, 0],    // 扩容 MaxBullet: (4000, 6000, 0, 0)
      '13803': [-4000, 0],   // 灵巧 FillTime: (-4000, -2000, 0, 0)
      '13804': [3000, 0],    // 神速 AttSpeed: (2000, 3000, 0, 0)
      '13805': [0, 12000],   // 暴击 CrazyEff: (0, 0, 8000, 12000)
      '13806': [3000, 0],    // 多重 Trajectory: (2000, 3000, 0, 0)
      '13807': [0, 60],      // 幸运 LuckyHit: (0, 0, 40, 60)
      '13808': [8000, 0],    // 元素 DebuffProb: (6000, 8000, 0, 0)
    }

    // 选择强化模组
    const selectEnhance = (enhanceId) => {
      const enhance = enhanceOptions.value.find(item => item.id === enhanceId)
      if (enhance) {
        weaponForm.enhance.id = enhanceId
        weaponForm.enhance.attrName = enhance.attrName || ''

        // 如果是无强化模组，清空数值
        if (enhanceId === '0') {
          weaponForm.enhance.value1 = 0
          weaponForm.enhance.value2 = 0
        } else {
          // 按强化类型设置默认值
          const defaults = enhanceDefaults[enhanceId] || [3000, 0]
          weaponForm.enhance.value1 = defaults[0]
          weaponForm.enhance.value2 = defaults[1]
        }

        ElMessage.success(`已选择强化模组: ${enhance.name}`)
      }
    }
    
    // 处理表格行点击
    const handleEnhanceRowClick = (row) => {
      selectedEnhanceId.value = row.id
      selectEnhance(row.id)
    }
    
    // 获取表格行的样式类名
    const getEnhanceRowClass = ({ row }) => {
      return selectedEnhanceId.value === row.id ? 'selected-enhance-row' : ''
    }

    // 根据铭刻的 ItemType 和 desc 返回颜色类型
    const getInscriptionType = (inscription) => {
      if (!inscription) return ''

      // ItemType 3 且 desc 包含"双子"时显示紫色
      if (inscription.itemType === 3 && inscription.desc && inscription.desc.includes('双子')) {
        return 'danger' // 使用 danger 类型表示紫色（Element Plus 的紫色）
      }

      // 根据 ItemType 返回对应颜色
      switch (inscription.itemType) {
        case 1: return 'info'    // 灰色
        case 2: return 'success' // 绿色
        case 3: return 'primary' // 蓝色
        case 4: return 'warning' // 金色
        default: return 'info'
      }
    }

    // 根据品质过滤铭刻
    const filteredInscriptions = computed(() => {
      if (inscriptionQualityFilter.value === 0) {
        return inscriptions.value
      }
      return inscriptions.value.filter(inscription =>
        inscription.itemType === inscriptionQualityFilter.value
      )
    })

    // 生成代码
    const generateCode = () => {
      if (!selectedWeapon.value) {
        ElMessage.warning('请先选择一个武器')
        return
      }
      
      const inscriptionIds = selectedInscriptions.value.map(item => item.id)
      // 补充到6个铭刻，不足的用0填充
      while (inscriptionIds.length < 6) {
        inscriptionIds.push('0')
      }
      const inscriptionList = inscriptionIds.join(',')
      
      // 获取选中的强化模组信息
      const selectedEnhance = enhanceOptions.value.find(item => item.id === selectedEnhanceId.value)
      const enhanceName = selectedEnhance ? selectedEnhance.name : '未知'
      
      // 生成强化模组代码
      let enhanceCode = ''
      if (selectedEnhanceId.value === '0') {
        enhanceCode = 'local m_Enhance = nil  -- 无强化模组'
      } else {
        enhanceCode = `local m_Enhance = GMP.buildValue("{i:{s:(i,i)}}",${weaponForm.enhance.id},"${weaponForm.enhance.attrName}",${weaponForm.enhance.value1},${weaponForm.enhance.value2})`
      }
      
      generatedCode.value = `require("Utils")
local heroId = ${weaponForm.heroId}
local iSID = ${weaponForm.weaponSID}
local iGrade = ${weaponForm.grade}
local inscriptionList = GMP.buildValue("[i,i,i,i,i,i]",${inscriptionList})
${enhanceCode}
Utils.addWeapon(heroId,iSID,iGrade,inscriptionList,m_Enhance)

-- 选择的武器: ${selectedWeapon.value.name} (ID: ${selectedWeapon.value.id})
-- 选择的强化模组: ${enhanceName} (ID: ${selectedEnhanceId.value})${selectedEnhance && selectedEnhance.attrName ? ` - 属性: ${selectedEnhance.attrName}` : ''}
-- 选择的铭刻:
${selectedInscriptions.value.map(item => `-- ${item.name} (ID: ${item.id}): ${item.desc}`).join('\n')}`
      
      ElMessage.success('代码生成成功！')
    }
    
    // 复制代码
    const copyCode = async () => {
      await copyToClipboard(generatedCode.value, '武器代码已复制到剪贴板！')
    }
    
    // 下载代码
    const downloadCode = async () => {
      const weaponName = selectedWeapon.value ? selectedWeapon.value.name : '武器'
      const fileName = `${weaponName}_配置`
      await downloadLuaFile(generatedCode.value, fileName)
    }
    
    // 监听全局heroId的变化
    watch(globalHeroId, (newValue) => {
      if (newValue && newValue !== weaponForm.heroId) {
        weaponForm.heroId = newValue
        console.log('WeaponTab: 全局英雄ID已更新为:', newValue)
      }
    }, { immediate: true })
    
    onMounted(() => {
      loadGameData()
    })
    
    return {
      weaponForm,
      generatedCode,
      selectedWeapon,
      selectedInscriptions,
      selectedEnhanceId,
      inscriptionQualityFilter,
      weapons,
      inscriptions,
      filteredInscriptions,
      enhanceOptions,
      selectWeapon,
      clearSelectedWeapon,
      selectInscription,
      removeInscription,
      selectEnhance,
      handleEnhanceRowClick,
      getEnhanceRowClass,
      getInscriptionType,
      generateCode,
      copyCode,
      downloadCode
    }
  }
}
</script>

<style scoped>
.weapon-tab {
  padding: 20px;
}

/* 描述单元格样式 - 允许换行完整显示 */
.desc-cell {
  white-space: pre-wrap;
  word-break: break-word;
  line-height: 1.5;
  padding: 5px 0;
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


.weapon-form {
  margin-top: 20px;
}

.inscription-config {
  width: 100%;
}

.enhance-config {
  width: 100%;
}

.code-block {
  background: #f5f5f5;
  padding: 15px;
  border-radius: 4px;
  font-family: 'Courier New', monospace;
  white-space: pre-wrap;
  word-wrap: break-word;
}

.selected-inscriptions {
  min-height: 60px;
  border: 1px dashed #d9d9d9;
  border-radius: 4px;
  padding: 10px;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  margin-bottom: 15px;
}

.inscription-tag {
  margin: 2px;
}

.add-inscription-btn {
  color: #999;
  font-style: italic;
}

.no-selection {
  color: #999;
  font-style: italic;
}

.enhance-config {
  width: 100%;
}

.enhance-config :deep(.el-table) {
  border-radius: 6px;
  overflow: hidden;
}

.enhance-config :deep(.el-table__row) {
  cursor: pointer;
}

.enhance-config :deep(.selected-enhance-row) {
  background-color: #ecf5ff;
}

.enhance-config :deep(.selected-enhance-row:hover > td) {
  background-color: #ecf5ff !important;
}

.enhance-config :deep(.el-table__row:hover > td) {
  background-color: #f5f7fa;
}

.no-attr {
  color: #c0c4cc;
  font-style: italic;
}

.enhance-values {
  border-top: 1px dashed #e4e7ed;
  padding-top: 20px;
  margin-top: 20px;
}
</style>