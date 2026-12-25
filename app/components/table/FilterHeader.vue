<script setup lang="ts">
const { label, active, options } = defineProps<{
  label: string
  active?: boolean
  options: Array<{ label: string, value: unknown }>
}>()

const value = defineModel<unknown>()

function select(newValue: unknown, close: () => void) {
  value.value = newValue
  close()
}
</script>

<template>
  <span class="flex items-center gap-1">
    {{ label }}
    <UPopover>
      <UButton
        icon="i-lucide-filter"
        size="xs"
        variant="ghost"
        :color="active ? 'primary' : 'neutral'"
        :aria-label="`Filter ${label}`"
      />
      <template #content="{ close }">
        <div class="flex flex-col items-stretch min-w-44 p-1">
          <UButton
            v-for="option in options"
            :key="String(option.value)"
            :label="option.label"
            variant="ghost"
            size="sm"
            :color="option.value === value ? 'primary' : 'neutral'"
            class="justify-start"
            @click="select(option.value, close)"
          />
          <USeparator
            v-if="value != null"
            class="my-1"
          />
          <UButton
            v-if="value != null"
            label="Clear"
            icon="i-lucide-x"
            variant="ghost"
            size="sm"
            color="neutral"
            class="justify-start"
            @click="select(null, close)"
          />
        </div>
      </template>
    </UPopover>
  </span>
</template>
