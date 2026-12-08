<script setup>
import { computed, ref } from 'vue'
import TheSeal from '@/ui/components/TheSeal.vue'
import Modal from '@/ui/components/Modal.vue'
import { archive, changes, closeFile, dirty, download, exportFile, fileName, stampName } from './store'
import { toast } from '@/ui/state'

const busy = ref(false)
const showChanges = ref(false)
const result = ref(null)

const a = computed(() => archive.value)
const sealTone = computed(() => {
  const f = a.value?.desFields ?? []
  if (!f.length) return 'muted'
  return f.every((x) => !x.error && x.signatureValid) ? 'celadon' : 'cinnabar'
})
const sealLines = computed(() =>
  (a.value?.desFields ?? []).map((f) => {
    const mark = f.error ? '解密失败' : f.signatureValid ? '通过' : '不符'
    return `${f.name} ${mark}`
  }),
)

const changeList = computed(() => changes.value.changes)

async function doExport() {
  busy.value = true
  try {
    const r = await exportFile()
    result.value = r
    if (r.verifyError) {
      toast(`导出自检未通过：${r.verifyError}`, 'err')
    } else {
      download(r.bytes, stampName(fileName.value))
      toast('已导出并通过自检', 'ok')
    }
  } catch (e) {
    toast(`导出失败：${e.message || e}`, 'err')
  } finally {
    busy.value = false
  }
}

function restoreOriginal() {
  if (!a.value) return
  download(a.value.originalBytes, fileName.value || 'user_1.dat')
  toast('已导出打开时的原始文件', 'ok')
}
</script>

<template>
  <aside v-if="a" class="insp">
    <div class="sec-head">
      <h3>存档</h3>
      <span class="sec-api mono">EF2S</span>
    </div>

    <dl class="facts">
      <div>
        <dt>账号 ID</dt>
        <dd class="mono gold">{{ a.accountId }}</dd>
      </div>
      <div>
        <dt>文件大小</dt>
        <dd class="mono">{{ a.originalBytes.length.toLocaleString() }} B</dd>
      </div>
      <div>
        <dt>marshal 负载</dt>
        <dd class="mono">{{ a.marshalLength.toLocaleString() }} B</dd>
      </div>
      <div>
        <dt>文件头 CRC16</dt>
        <dd class="mono">0x{{ a.originalCrc.toString(16).padStart(4, '0') }}</dd>
      </div>
      <div>
        <dt>顶层分区</dt>
        <dd class="mono">{{ a.root.size }}</dd>
      </div>
    </dl>

    <TheSeal label="验签" :tone="sealTone" :lines="sealLines" />
    <p class="seal-note">
      内层三个字段各自带一段 DES 特征码：<code class="mono">crc32</code> 串上
      <code class="mono">GUNFIRE+账号ID</code> 再取十六进制。上面是逐个核对的结果。
    </p>

    <div class="changes">
      <div class="ch-head">
        <span class="eyebrow">改动</span>
        <span class="mono ch-count" :class="{ on: dirty }">
          {{ changeList.length }}{{ changes.truncated ? '+' : '' }}
        </span>
        <button
          v-if="dirty"
          class="btn btn-ghost btn-sm"
          type="button"
          @click="showChanges = true"
        >
          查看
        </button>
      </div>
      <ul v-if="changeList.length" class="ch-preview">
        <li v-for="(c, i) in changeList.slice(0, 5)" :key="i" class="mono">
          <span class="ch-path">{{ c.path }}</span>
          <span class="ch-val">{{ c.before ?? '—' }} → {{ c.after ?? '删除' }}</span>
        </li>
        <li v-if="changeList.length > 5" class="ch-more">还有 {{ changeList.length - 5 }} 条…</li>
      </ul>
      <p v-else class="ch-none">还没有任何改动。</p>
    </div>

    <div class="acts">
      <button class="btn btn-primary" type="button" :disabled="busy" @click="doExport">
        {{ busy ? '正在生成…' : '导出存档' }}
      </button>
      <button class="btn btn-safe" type="button" @click="restoreOriginal">导出原始文件</button>
      <button class="btn" type="button" @click="closeFile">关闭</button>
    </div>

    <div v-if="result" class="result" :class="{ bad: result.verifyError }">
      <p v-if="result.verifyError" class="mono">自检失败：{{ result.verifyError }}</p>
      <template v-else>
        <p class="mono">
          新文件 {{ result.bytes.length.toLocaleString() }} B · CRC16 0x{{
            result.crc.toString(16).padStart(4, '0')
          }}
        </p>
        <p class="mono dim">重新解码自检通过，加密字段全部验签成功。</p>
      </template>
    </div>

    <Modal v-if="showChanges" title="改动清单" width="760px" @close="showChanges = false">
      <table class="ch-table">
        <thead>
          <tr>
            <th>路径</th>
            <th>原值</th>
            <th>新值</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(c, i) in changeList" :key="i">
            <td class="mono path">{{ c.path }}</td>
            <td class="mono old">{{ c.before ?? '—' }}</td>
            <td class="mono new">{{ c.after ?? '（删除）' }}</td>
          </tr>
        </tbody>
      </table>
      <p v-if="changes.truncated" class="hint">
        另有 {{ changes.truncated }} 条改动未列出（清单上限 500 条）。
      </p>
    </Modal>
  </aside>
</template>

<style scoped>
.insp {
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.facts {
  margin: 0;
  display: flex;
  flex-direction: column;
}
.facts > div {
  display: flex;
  align-items: baseline;
  gap: 10px;
  padding: 4px 0;
  border-bottom: 1px solid var(--lacquer-700);
}
.facts dt {
  font-size: 11px;
  color: var(--ink-400);
  width: 92px;
  flex-shrink: 0;
}
.facts dd {
  margin: 0;
  font-size: 12px;
  color: var(--rice-200);
}
.gold {
  color: var(--gold-bright);
}
.seal-note {
  margin: 0;
  font-size: 11px;
  line-height: 1.6;
  color: var(--ink-400);
}
.seal-note code {
  font-size: 10.5px;
  color: var(--gold-dim);
}

.changes {
  border: 1px solid var(--lacquer-600);
  border-radius: var(--r-sm);
  padding: 10px 12px;
  background: var(--lacquer-800);
}
.ch-head {
  display: flex;
  align-items: center;
  gap: 8px;
}
.ch-count {
  font-size: 13px;
  color: var(--ink-500);
}
.ch-count.on {
  color: var(--cinnabar-bright);
  font-weight: 600;
}
.ch-head .btn {
  margin-left: auto;
}
.ch-preview {
  list-style: none;
  margin: 8px 0 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.ch-preview li {
  font-size: 10.5px;
  line-height: 1.45;
  display: flex;
  flex-direction: column;
}
.ch-path {
  color: var(--gold-dim);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ch-val {
  color: var(--rice-300);
}
.ch-more {
  color: var(--ink-500);
}
.ch-none {
  margin: 6px 0 0;
  font-size: 11.5px;
  color: var(--ink-500);
}

.acts {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.result {
  border-left: 2px solid var(--celadon);
  background: var(--celadon-wash);
  padding: 8px 11px;
  border-radius: 0 var(--r-sm) var(--r-sm) 0;
}
.result.bad {
  border-left-color: var(--cinnabar);
  background: var(--cinnabar-wash);
}
.result p {
  margin: 0;
  font-size: 11px;
  color: var(--rice-200);
  line-height: 1.6;
}
.result .dim {
  color: var(--ink-400);
}

.ch-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 11.5px;
}
.ch-table th {
  text-align: left;
  padding: 6px 8px;
  border-bottom: 1px solid var(--lacquer-550);
  color: var(--ink-400);
  font-size: 10.5px;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  font-family: var(--font-mono);
  font-weight: 500;
}
.ch-table td {
  padding: 4px 8px;
  border-bottom: 1px solid var(--lacquer-700);
  vertical-align: top;
}
.ch-table .path {
  color: var(--gold);
  word-break: break-all;
  max-width: 340px;
}
.ch-table .old {
  color: var(--ink-400);
}
.ch-table .new {
  color: var(--celadon-bright);
}
</style>
