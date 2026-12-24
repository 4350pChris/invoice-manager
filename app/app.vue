<script setup lang="ts">
useHead({
  title: 'Invoice Manager',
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

const route = useRoute()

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
        title="Invoice Manager"
        :ui="{ root: 'border-transparent' }"
      >
        <template #right>
          <UButton
            v-for="link in links"
            :key="link.label"
            :to="link.to"
            :label="link.label"
            color="neutral"
            variant="ghost"
            class="hidden lg:inline-flex font-medium text-muted hover:text-highlighted"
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

      <UMain class="flex-1 flex items-start min-h-0">
        <UContainer class="py-10 w-full h-full space-y-6">
          <NuxtPage />
        </UContainer>
      </UMain>
    </div>
  </UApp>
</template>
