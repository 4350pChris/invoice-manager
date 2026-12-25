<script setup lang="ts">
import { today } from '@internationalized/date'
import { z } from 'zod'
import { createExpenseSchema, expenseCategories, type ExpenseRecord } from '#shared/schemas/expenses'

const emit = defineEmits<{ created: [expense: ExpenseRecord] }>()

// The form keeps the optional number as a plain string; empty becomes
// undefined only when the body is built for the API.
const formSchema = createExpenseSchema.extend({ invoiceNumber: z.string().trim() })

const initialForm = () => ({
  invoiceNumber: '',
  issueDate: today('Europe/Berlin').toString(),
  category: 'other' as (typeof expenseCategories)[number],
  netAmountCents: 0,
  vatAmountCents: 0
})
const form = reactive(initialForm())

const categoryItems = expenseCategories.map(category => ({
  value: category,
  label: formatCategory(category)
}))

const { execute: saveExpense, loading: isSaving } = useMutation(async () => {
  const expense = await $fetch('/api/expenses', {
    method: 'POST',
    body: { ...form, invoiceNumber: form.invoiceNumber || undefined }
  })
  Object.assign(form, initialForm())
  emit('created', expense)
}, {
  success: 'Expense created',
  error: 'Could not create expense'
})
</script>

<template>
  <UModal title="Add expense">
    <UButton
      label="Add expense"
      icon="i-lucide-plus"
    />
    <template #body>
      <UForm
        :schema="formSchema"
        :state="form"
        class="space-y-4"
        @submit="saveExpense"
      >
        <div class="grid gap-4 sm:grid-cols-2">
          <UFormField
            label="Issue date"
            name="issueDate"
          >
            <UInput
              v-model="form.issueDate"
              type="date"
              class="w-full"
            />
          </UFormField>
          <UFormField
            label="Category"
            name="category"
          >
            <USelect
              v-model="form.category"
              :items="categoryItems"
              class="w-full"
            />
          </UFormField>
          <UFormField
            label="Net (€)"
            name="netAmountCents"
          >
            <AmountInput
              :model-value="form.netAmountCents"
              @update:model-value="form.netAmountCents = $event ?? 0"
            />
          </UFormField>
          <UFormField
            label="VAT (€)"
            name="vatAmountCents"
          >
            <AmountInput
              :model-value="form.vatAmountCents"
              @update:model-value="form.vatAmountCents = $event ?? 0"
            />
          </UFormField>
          <UFormField
            label="Invoice number (optional)"
            name="invoiceNumber"
            class="sm:col-span-2"
          >
            <UInput
              v-model="form.invoiceNumber"
              class="w-full"
            />
          </UFormField>
        </div>
        <UButton
          type="submit"
          label="Create expense"
          :loading="isSaving"
        />
      </UForm>
    </template>
  </UModal>
</template>
