import { h } from 'vue'
import FilterHeader from '~/components/table/FilterHeader.vue'

export function filterHeader(
  column: { getFilterValue: () => unknown, setFilterValue: (value: unknown) => void },
  label: string,
  options: Array<{ label: string, value: unknown }>
) {
  return h(FilterHeader, {
    label,
    'active': column.getFilterValue() != null,
    options,
    'modelValue': column.getFilterValue(),
    'onUpdate:modelValue': (value: unknown) => column.setFilterValue(value ?? undefined)
  })
}

export function yearOptions(years: number[]) {
  return [...new Set(years)]
    .sort((a, b) => b - a)
    .map(year => ({ label: String(year), value: year }))
}
