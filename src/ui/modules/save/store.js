import { computed, ref, shallowRef, triggerRef } from 'vue'
import { decodeArchive, encodeArchive } from '@/core/save/archive'
import { diffTrees } from '@/core/save/diff'
import { toast } from '@/ui/state'

/* 当前打开的存档。原始文件字节始终留着，随时能对比和还原。 */
export const archive = shallowRef(null)
/** 打开时的原样副本，只用来做改动对比，永远不改它 */
export const pristine = shallowRef(null)
export const fileName = ref('')
export const loading = ref(false)
export const loadError = ref('')
/** 改一次就 +1，用来让 computed 重算（PyDict 不是响应式对象） */
export const revision = ref(0)

export function touch() {
  revision.value++
  triggerRef(archive)
}

export async function openFile(file) {
  loading.value = true
  loadError.value = ''
  try {
    const bytes = new Uint8Array(await file.arrayBuffer())
    const a = await decodeArchive(bytes)
    const p = await decodeArchive(bytes)
    archive.value = a
    pristine.value = p
    fileName.value = file.name
    revision.value = 0
    const bad = a.desFields.filter((f) => f.error || !f.signatureValid)
    if (bad.length) {
      toast(`存档已打开，但有 ${bad.length} 个加密字段没能通过校验`, 'warn')
    } else {
      toast(`已打开 ${file.name}，${a.desFields.length} 个加密字段全部验签通过`, 'ok')
    }
  } catch (e) {
    loadError.value = e.message || String(e)
    archive.value = null
    pristine.value = null
    toast(`打开失败：${loadError.value}`, 'err')
  } finally {
    loading.value = false
  }
}

export function closeFile() {
  archive.value = null
  pristine.value = null
  fileName.value = ''
  loadError.value = ''
  revision.value = 0
}

export const changes = computed(() => {
  revision.value // 依赖
  if (!archive.value || !pristine.value) return { changes: [], truncated: 0 }
  return diffTrees(pristine.value.root, archive.value.root)
})

export const dirty = computed(() => changes.value.changes.length > 0 || changes.value.truncated > 0)

/** 导出：编码 -> 立刻重新解码自检 -> 才交给用户下载 */
export async function exportFile() {
  if (!archive.value) return null
  const enc = await encodeArchive(archive.value)
  let verified = null
  let verifyError = ''
  try {
    verified = await decodeArchive(enc.bytes)
    const bad = verified.desFields.filter((f) => f.error || !f.signatureValid)
    if (bad.length) verifyError = `${bad.length} 个加密字段自检未通过`
  } catch (e) {
    verifyError = e.message || String(e)
  }
  return { ...enc, verified, verifyError }
}

export function download(bytes, name) {
  const blob = new Blob([bytes], { type: 'application/octet-stream' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  URL.revokeObjectURL(a.href)
}

export function stampName(original) {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  const stamp = `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`
  const dot = original.lastIndexOf('.')
  const base = dot > 0 ? original.slice(0, dot) : original || 'user_1'
  const ext = dot > 0 ? original.slice(dot) : '.dat'
  return `${base}_${stamp}${ext}`
}
