<script setup lang="ts">
import type { ZodNumber } from 'zod'

const model = defineModel<number | undefined>()
const props = defineProps<{
  schema: Pick<ZodNumber, 'minValue' | 'maxValue'>
}>()
const min = props.schema.minValue === null ? undefined : props.schema.minValue / 100
const max = props.schema.maxValue === null ? undefined : props.schema.maxValue / 100
</script>

<template>
  <UInputNumber
    :model-value="model === undefined ? undefined : model / 100"
    :step="0.01"
    :min="min"
    :max="max"
    class="w-full"
    @update:model-value="
      model = $event === undefined ? undefined : Math.round($event * 100)
    "
  />
</template>
