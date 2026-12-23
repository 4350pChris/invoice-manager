<script setup lang="ts">
import { vatRateBasisPointsSchema } from '#shared/schemas/domain'

const model = defineModel<number | undefined>()
</script>

<template>
  <ScaledIntegerInput
    :model-value="model"
    :schema="vatRateBasisPointsSchema"
    @update:model-value="model = $event"
  />
</template>
