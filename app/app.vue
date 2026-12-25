<script setup lang="ts">
const route = useRoute()
const pageTitle = computed(() => {
  const title = route.meta.title
  return typeof title === 'string' ? title : 'Invoice Manager'
})

useHead({
  title: pageTitle,
  titleTemplate: title => title ? `${title} · Invoice Manager` : 'Invoice Manager',
  meta: [
    { name: 'viewport', content: 'width=device-width, initial-scale=1' }
  ],
  link: [
    { rel: 'icon', href: '/favicon.ico' }
  ],
  htmlAttrs: {
    lang: 'en'
  }
})

const links = [{
  label: 'Dashboard',
  to: '/'
}, {
  label: 'Invoices',
  to: '/invoices'
}, {
  label: 'Expenses',
  to: '/expenses'
}, {
  label: 'Tax',
  to: '/tax'
}, {
  label: 'Settings',
  to: '/settings'
}
]
</script>

<template>
  <UApp>
    <NuxtPage v-if="route.meta.layout === false" />
    <div
      v-else
      class="flex flex-col min-h-screen"
    >
      <UHeader
        :ui="{ root: 'border-transparent' }"
      >
        <template #left>
          <h1 class="text-lg font-semibold">
            {{ pageTitle }}
          </h1>
        </template>

        <template #right>
          <UButton
            v-for="link in links"
            :key="link.label"
            :to="link.to"
            :label="link.label"
            color="neutral"
            variant="ghost"
            exact
            active-color="primary"
            class="hidden lg:inline-flex font-medium"
          />

          <USeparator
            orientation="vertical"
            class="hidden lg:block h-5 mx-2"
          />

          <UButton
            to="https://github.com/4350pchris/invoice-manager"
            target="_blank"
            icon="i-simple-icons-github"
            aria-label="GitHub"
            color="neutral"
            variant="ghost"
          />

          <UColorModeButton />
        </template>

        <template #body>
          <UNavigationMenu
            :items="links"
            orientation="vertical"
            class="-mx-2.5"
          />
        </template>
      </UHeader>

      <UMain class="min-h-0">
        <UContainer class="py-4">
          <NuxtPage />
        </UContainer>
      </UMain>
    </div>
  </UApp>
</template>
