<template>
  <div class="paginated-table">
    <!-- 搜索栏 -->
    <div class="search-bar" v-if="searchable">
      <el-row :gutter="20">
        <el-col :span="12">
          <el-input
            v-model="searchQuery"
            :placeholder="searchPlaceholder"
            @input="handleSearch"
            clearable
          >
            <template #prefix>
              <el-icon><Search /></el-icon>
            </template>
          </el-input>
        </el-col>
        <el-col :span="12" v-if="showFilters">
          <slot name="filters"></slot>
        </el-col>
      </el-row>
    </div>

    <!-- 表格 -->
    <el-table
      :data="paginatedData"
      :height="tableHeight"
      :loading="loading"
      @row-click="handleRowClick"
      @selection-change="handleSelectionChange"
      style="width: 100%; margin-top: 20px;"
      :class="{ 'clickable-rows': clickable }"
    >
      <el-table-column
        v-if="selectable"
        type="selection"
        width="55"
      />
      
      <slot name="columns"></slot>
    </el-table>

    <!-- 分页器 -->
    <div class="pagination-wrapper">
      <el-pagination
        v-model:current-page="currentPage"
        v-model:page-size="pageSize"
        :page-sizes="pageSizes"
        :total="filteredData.length"
        layout="total, sizes, prev, pager, next, jumper"
        @size-change="handleSizeChange"
        @current-change="handleCurrentChange"
      />
    </div>

    <!-- 数据统计 -->
    <div class="data-stats" v-if="showStats">
      <el-tag type="info" size="small">
        共 {{ totalCount }} 条记录，显示第 {{ startIndex + 1 }}-{{ endIndex }} 条
      </el-tag>
    </div>
  </div>
</template>

<script>
import { ref, computed, watch } from 'vue'
import { Search } from '@element-plus/icons-vue'

export default {
  name: 'PaginatedTable',
  components: {
    Search
  },
  props: {
    // 表格数据
    data: {
      type: Array,
      default: () => []
    },
    // 是否可搜索
    searchable: {
      type: Boolean,
      default: true
    },
    // 搜索占位符
    searchPlaceholder: {
      type: String,
      default: '请输入搜索关键词'
    },
    // 搜索字段
    searchFields: {
      type: Array,
      default: () => ['name', 'desc', 'id']
    },
    // 表格高度
    tableHeight: {
      type: [String, Number],
      default: 400
    },
    // 每页显示条数选项
    pageSizes: {
      type: Array,
      default: () => [10, 20, 50, 100]
    },
    // 默认每页条数
    defaultPageSize: {
      type: Number,
      default: 20
    },
    // 是否显示过滤器
    showFilters: {
      type: Boolean,
      default: false
    },
    // 是否显示统计信息
    showStats: {
      type: Boolean,
      default: true
    },
    // 行是否可点击
    clickable: {
      type: Boolean,
      default: true
    },
    // 是否可选择
    selectable: {
      type: Boolean,
      default: false
    },
    // 加载状态
    loading: {
      type: Boolean,
      default: false
    }
  },
  emits: ['row-click', 'selection-change', 'search'],
  setup(props, { emit }) {
    const currentPage = ref(1)
    const pageSize = ref(props.defaultPageSize)
    const searchQuery = ref('')

    // 过滤后的数据
    const filteredData = computed(() => {
      if (!searchQuery.value) {
        return props.data
      }

      const query = searchQuery.value.toLowerCase()
      return props.data.filter(item => {
        return props.searchFields.some(field => {
          const value = item[field]
          if (value === null || value === undefined) return false
          return String(value).toLowerCase().includes(query)
        })
      })
    })

    // 分页后的数据
    const paginatedData = computed(() => {
      const start = (currentPage.value - 1) * pageSize.value
      const end = start + pageSize.value
      return filteredData.value.slice(start, end)
    })

    // 总数据量
    const totalCount = computed(() => filteredData.value.length)

    // 开始索引
    const startIndex = computed(() => (currentPage.value - 1) * pageSize.value)

    // 结束索引
    const endIndex = computed(() => {
      const end = startIndex.value + pageSize.value
      return Math.min(end, totalCount.value)
    })

    // 处理搜索
    const handleSearch = () => {
      currentPage.value = 1 // 重置到第一页
      emit('search', searchQuery.value)
    }

    // 处理页面大小变化
    const handleSizeChange = (newSize) => {
      pageSize.value = newSize
      currentPage.value = 1
    }

    // 处理当前页变化
    const handleCurrentChange = (newPage) => {
      currentPage.value = newPage
    }

    // 处理行点击
    const handleRowClick = (row, column, event) => {
      if (props.clickable) {
        emit('row-click', row, column, event)
      }
    }

    // 处理选择变化
    const handleSelectionChange = (selection) => {
      emit('selection-change', selection)
    }

    // 监听数据变化，重置分页
    watch(() => props.data, () => {
      currentPage.value = 1
    })

    // 重置搜索
    const resetSearch = () => {
      searchQuery.value = ''
      currentPage.value = 1
    }

    // 设置搜索关键词
    const setSearchQuery = (query) => {
      searchQuery.value = query
      handleSearch()
    }

    // 获取当前页数据
    const getCurrentPageData = () => {
      return paginatedData.value
    }

    return {
      currentPage,
      pageSize,
      searchQuery,
      filteredData,
      paginatedData,
      totalCount,
      startIndex,
      endIndex,
      handleSearch,
      handleSizeChange,
      handleCurrentChange,
      handleRowClick,
      handleSelectionChange,
      resetSearch,
      setSearchQuery,
      getCurrentPageData
    }
  }
}
</script>

<style scoped>
.paginated-table {
  width: 100%;
}

.search-bar {
  margin-bottom: 20px;
}

.pagination-wrapper {
  display: flex;
  justify-content: center;
  margin-top: 20px;
}

.data-stats {
  text-align: center;
  margin-top: 10px;
}

.clickable-rows :deep(.el-table__row) {
  cursor: pointer;
}

.clickable-rows :deep(.el-table__row:hover) {
  background-color: #f5f7fa;
}

:deep(.el-table) {
  border-radius: 4px;
  overflow: hidden;
}

:deep(.el-table__header-wrapper) {
  background-color: #fafafa;
}

:deep(.el-table th) {
  background-color: #fafafa;
  color: #606266;
  font-weight: 600;
}
</style>