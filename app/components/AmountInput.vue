<script setup lang="ts">
import { amountCentsSchema } from '#shared/schemas/domain'

const model = defineModel<number | undefined>()
</script>

<template>
  <ScaledIntegerInput
    :model-value="model"
    :schema="amountCentsSchema"
    @update:model-value="model = $event"
  />
</template>
