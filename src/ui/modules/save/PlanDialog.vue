<script setup>
import Modal from '@/ui/components/Modal.vue'
import Callout from '@/ui/components/Callout.vue'
import { touch } from './store'
import { toast } from '@/ui/state'

/*
 * 批量操作在写进去之前，先把"要写哪些路径、写多少条、按什么约定写"摊开给用户看。
 * 用户被坑过的正是"点了按钮不知道发生了什么"。
 */
const props = defineProps({ plan: { type: Object, required: true } })
const emit = defineEmits(['close'])

function confirm() {
  props.plan.apply()
  touch()
  toast(`${props.plan.title}：已写入`, 'ok')
  emit('close')
}
</script>

<template>
  <Modal :title="plan.title" width="680px" @close="$emit('close')">
    <p class="summary">{{ plan.summary }}</p>

    <table class="wtable">
      <thead>
        <tr>
          <th>写入路径</th>
          <th style="width: 62px">条数</th>
          <th>值的约定</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(w, i) in plan.writes" :key="i">
          <td class="mono path">{{ w.path }}</td>
          <td class="mono num">{{ w.count }}</td>
          <td class="rule">{{ w.desc }}</td>
        </tr>
        <tr v-if="!plan.writes.length">
          <td colspan="3" class="empty">这次操作不会写入任何内容。</td>
        </tr>
      </tbody>
    </table>

    <Callout v-for="(w, i) in plan.warnings" :key="i" tone="warn" class="warn">{{ w }}</Callout>

    <template #footer>
      <button class="btn" type="button" @click="$emit('close')">取消</button>
      <button class="btn btn-primary" type="button" :disabled="!plan.writes.length" @click="confirm">
        确认写入
      </button>
    </template>
  </Modal>
</template>

<style scoped>
.summary {
  margin: 0 0 12px;
  color: var(--rice-100);
  font-size: 13px;
}
.wtable {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
  margin-bottom: 12px;
}
.wtable th {
  text-align: left;
  padding: 6px 8px;
  border-bottom: 1px solid var(--lacquer-550);
  font-size: 10.5px;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--ink-400);
  font-family: var(--font-mono);
  font-weight: 500;
}
.wtable td {
  padding: 6px 8px;
  border-bottom: 1px solid var(--lacquer-700);
  vertical-align: top;
}
.path {
  color: var(--gold);
  word-break: break-all;
}
.num {
  color: var(--rice-100);
  text-align: right;
}
.rule {
  color: var(--ink-400);
  line-height: 1.5;
}
.empty {
  text-align: center;
  color: var(--ink-500);
  padding: 18px;
}
.warn {
  margin-bottom: 8px;
}
</style>
