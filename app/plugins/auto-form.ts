import { UInputNumber } from '#components'

export default defineNuxtPlugin(() => {
  updateAppConfig({
    autoForm: {
      components: {
        safeint: () => ({ component: UInputNumber })
      }
    }
  })
})
