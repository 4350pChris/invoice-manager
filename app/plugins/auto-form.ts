import { UInputNumber } from '#components'

export default defineNuxtPlugin(() => {
  updateAppConfig({
    autoForm: {
      components: {
        safeint: () => ({ component: UInputNumber }),
        object: ({ zodType }) => {
          const component = zodType.meta()?.input?.component
          return component ? { component } : null
        }
      }
    }
  })
})
