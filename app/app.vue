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
  to: '/dashboard'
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
      <UHeader :ui="{ root: 'border-transparent' }">
        <template #left>
          <NuxtLink
            to="/"
            class="focus-visible:outline-3 outline-primary/25 rounded-md p-1 -ms-1"
          >
            <AppLogo class="w-auto h-6 shrink-0" />
          </NuxtLink>
        </template>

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
            to="https://github.com/nuxt-ui-templates/starter"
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
        <NuxtPage />
      </UMain>
    </div>
  </UApp>
</template>
