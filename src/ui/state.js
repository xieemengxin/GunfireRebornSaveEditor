import { computed, reactive, readonly, ref, watch } from 'vue'
import { loadCatalog } from '@/data/gameData'
import { loadGameRules } from '@/data/gameRules'
import { progress } from '@/data/loader'

/** 全局英雄 ID：脚本几乎都要用，放一份共享的，并持久化 */
const HERO_KEY = 'gmpro.heroId'
const stored = Number(localStorage.getItem(HERO_KEY) || 0)
export const heroId = ref(Number.isFinite(stored) && stored > 0 ? stored : 268437481)
watch(heroId, (v) => localStorage.setItem(HERO_KEY, String(v || '')))

/** URL 上的 ?heroId= 优先 */
const fromUrl = Number(new URLSearchParams(location.search).get('heroId') || 0)
if (Number.isFinite(fromUrl) && fromUrl > 0) heroId.value = fromUrl

export const catalog = ref(null)
/** 从反编译代码抽出来的权威数值，见 data/gameRules.ts */
export const rules = ref(null)
export const catalogError = ref('')
export const catalogLoading = ref(true)
export const catalogProgress = ref({ done: 0, total: 0 })
progress.onChange = () => {
  catalogProgress.value = { done: progress.done, total: progress.total }
}

Promise.all([loadCatalog(), loadGameRules()])
  .then(([c, r]) => {
    catalog.value = c
    rules.value = r
  })
  .catch((e) => {
    catalogError.value = e.message || String(e)
  })
  .finally(() => {
    catalogLoading.value = false
  })

/** 轻量 toast */
const toasts = reactive([])
let toastSeq = 0
export function toast(message, tone = 'info') {
  const id = ++toastSeq
  toasts.push({ id, message, tone })
  setTimeout(() => {
    const i = toasts.findIndex((t) => t.id === id)
    if (i >= 0) toasts.splice(i, 1)
  }, 3200)
}
export const toastList = readonly(toasts)

export const heroOptions = computed(() =>
  (catalog.value?.heroes ?? []).map((h) => ({ value: h.id, label: `${h.id} · ${h.name}` })),
)
