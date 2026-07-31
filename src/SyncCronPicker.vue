<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';

import {
  Button as AButton,
  InputNumber as AInputNumber,
  Radio as ARadio,
  RadioGroup as ARadioGroup,
  Select as ASelect,
  TabPane as ATabPane,
  Tabs as ATabs,
} from 'ant-design-vue';

type CronField = 'day' | 'hour' | 'minute' | 'month' | 'second';
type CronMode = 'every' | 'interval' | 'range' | 'specific';

interface FieldState {
  end: number;
  interval: number;
  mode: CronMode;
  start: number;
  values: number[];
}

const props = withDefaults(
  defineProps<{
    modelValue?: string;
    placeholder?: string;
  }>(),
  {
    modelValue: '',
    placeholder: '请选择同步时间',
  },
);
const emit = defineEmits<{ 'update:modelValue': [value: string] }>();

const activeKey = ref<CronField>('second');
const expanded = ref(false);
const fields: CronField[] = ['second', 'minute', 'hour', 'day', 'month'];
const labels: Record<CronField, string> = {
  second: '秒',
  minute: '分',
  hour: '时',
  day: '天',
  month: '月',
};
const limits: Record<CronField, [number, number]> = {
  second: [0, 59],
  minute: [0, 59],
  hour: [0, 23],
  day: [1, 31],
  month: [1, 12],
};
const state = reactive<Record<CronField, FieldState>>({
  second: { mode: 'every', start: 0, interval: 5, values: [], end: 59 },
  minute: { mode: 'every', start: 0, interval: 1, values: [], end: 59 },
  hour: { mode: 'every', start: 0, interval: 1, values: [], end: 23 },
  day: { mode: 'every', start: 1, interval: 1, values: [], end: 31 },
  month: { mode: 'every', start: 1, interval: 1, values: [], end: 12 },
});

const activeState = computed(() => state[activeKey.value]);
const activeLimits = computed(() => limits[activeKey.value]);
const options = computed(() => {
  const [min, max] = activeLimits.value;
  return Array.from({ length: max - min + 1 }, (_, index) => ({
    label: String(min + index),
    value: min + index,
  }));
});

function normalizeNumber(value: unknown, min: number, max: number) {
  const numericValue = Number(value);
  if (!Number.isFinite(numericValue)) return min;
  return Math.min(max, Math.max(min, Math.trunc(numericValue)));
}

const cronValue = computed(() => {
  const toValue = (field: CronField) => {
    const value = state[field];
    const [min, max] = limits[field];
    if (value.mode === 'interval') {
      return `${normalizeNumber(value.start, min, max)}/${normalizeNumber(value.interval, 1, max)}`;
    }
    if (value.mode === 'range') {
      const start = normalizeNumber(value.start, min, max);
      const end = normalizeNumber(value.end, min, max);
      return start === end
        ? String(start)
        : `${Math.min(start, end)}-${Math.max(start, end)}`;
    }
    if (value.mode === 'specific') {
      const values = [
        ...new Set(value.values.map((item) => normalizeNumber(item, min, max))),
      ].sort((a, b) => a - b);
      if (values.length > 0) return values.join(',');
    }
    return '*';
  };
  return `${toValue('second')} ${toValue('minute')} ${toValue('hour')} ${toValue('day')} ${toValue('month')} ?`;
});

function parseExpression(expression: string) {
  const values = expression.split(/\s+/).filter(Boolean);
  if (values.length < 6) return;
  fields.forEach((field, index) => {
    const value = values[index];
    if (!value || value === '*' || value === '?') {
      state[field].mode = 'every';
    } else if (value.includes('/')) {
      const [start, interval] = value.split('/').map(Number);
      state[field].mode = 'interval';
      state[field].start = start;
      state[field].interval = interval;
    } else if (value.includes('-')) {
      const [start, end] = value.split('-').map(Number);
      state[field].mode = 'range';
      state[field].start = start;
      state[field].end = end;
    } else {
      state[field].mode = 'specific';
      state[field].values = value
        .split(',')
        .map(Number)
        .filter((item) => Number.isFinite(item));
    }
  });
}

function open() {
  parseExpression(props.modelValue);
  expanded.value = true;
}
function save() {
  emit('update:modelValue', cronValue.value);
  expanded.value = false;
}

watch(
  () => props.modelValue,
  (value) => {
    if (!expanded.value && value) parseExpression(value);
  },
  { immediate: true },
);
</script>

<template>
  <div class="sync-cron-picker">
    <div class="sync-cron-input" @click="open">
      <a-select
        :open="false"
        :options="modelValue ? [{ value: modelValue, label: modelValue }] : []"
        :value="modelValue || undefined"
        :placeholder="placeholder"
        :show-search="false"
      />
    </div>
    <div v-if="expanded" class="sync-cron-panel">
      <a-tabs v-model:active-key="activeKey" class="sync-cron-tabs">
        <a-tab-pane v-for="field in fields" :key="field" :tab="labels[field]" />
      </a-tabs>
      <div class="sync-cron-content">
        <a-radio-group
          v-model:value="activeState.mode"
          class="sync-cron-options"
        >
          <a-radio value="every">每一{{ labels[activeKey] }}</a-radio>
          <a-radio value="interval">
            每隔
            <a-input-number
              v-model:value="activeState.interval"
              :min="1"
              :max="activeLimits[1]"
              :controls="false"
            />
            {{ labels[activeKey] }}执行从
            <a-input-number
              v-model:value="activeState.start"
              :min="activeLimits[0]"
              :max="activeLimits[1]"
              :controls="false"
            />
            {{ labels[activeKey] }}开始
          </a-radio>
          <div class="sync-cron-specific">
            <a-radio value="specific"
              >具体{{ labels[activeKey] }}数(可多选)</a-radio
            >
            <a-select
              v-model:value="activeState.values"
              class="sync-cron-specific-select"
              mode="multiple"
              max-tag-count="responsive"
              :options="options"
              placeholder="请选择"
              :show-arrow="true"
              :show-search="false"
            />
          </div>
          <a-radio value="range">
            周期从
            <a-input-number
              v-model:value="activeState.start"
              :min="activeLimits[0]"
              :max="activeLimits[1]"
              :controls="false"
            />
            到
            <a-input-number
              v-model:value="activeState.end"
              :min="activeLimits[0]"
              :max="activeLimits[1]"
              :controls="false"
            />
            {{ labels[activeKey] }}
          </a-radio>
        </a-radio-group>
      </div>
      <div class="sync-cron-actions">
        <a-button type="primary" @click="save">保存</a-button>
        <a-button @click="expanded = false">关闭</a-button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.sync-cron-picker {
  position: relative;
  width: 100%;
}

.sync-cron-input :deep(.ant-select) {
  width: 100%;
}

.sync-cron-panel {
  position: absolute;
  top: calc(100% + 10px);
  left: 0;
  z-index: 1000;
  width: 620px;
  max-width: calc(100vw - 48px);
  background: #fff;
  border: 1px solid #e5e9ef;
  box-shadow: 0 6px 16px rgb(0 0 0 / 12%);
}

.sync-cron-tabs {
  padding: 0 20px;
  background: #f5f7fa;
}

.sync-cron-tabs :deep(.ant-tabs-nav) {
  margin: 0;
}

.sync-cron-tabs :deep(.ant-tabs-content-holder) {
  display: none;
}

.sync-cron-content {
  min-height: 205px;
  padding: 18px 22px;
}

.sync-cron-options {
  display: flex;
  flex-direction: column;
  gap: 17px;
}

.sync-cron-options :deep(.ant-radio-wrapper) {
  display: flex;
  align-items: center;
  margin-inline-end: 0;
  color: #595959;
}

.sync-cron-options :deep(.ant-input-number) {
  width: 58px;
  margin: 0 7px;
}

.sync-cron-specific {
  display: flex;
  gap: 7px;
  align-items: center;
  min-width: 0;
}

.sync-cron-specific :deep(.ant-radio-wrapper) {
  flex: none;
}

.sync-cron-specific-select {
  flex: 1;
  min-width: 0;
}

.sync-cron-actions {
  display: flex;
  gap: 12px;
  justify-content: center;
  padding: 0 0 14px;
}

.sync-cron-actions .ant-btn {
  min-width: 80px;
}
</style>
