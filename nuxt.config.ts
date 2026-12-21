import { fileURLToPath } from 'node:url'

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  modules: [
    '@nuxt/eslint',
    '@nuxt/ui',
    '@norbiros/nuxt-auto-form',
    '@nuxt/hints',
    '@nuxt/test-utils/module',
    '@vueuse/nuxt/module',
    '@nuxthub/core'
  ],

  devtools: {
    enabled: true
  },

  css: ['~/assets/css/main.css'],

  ui: {
    eslint: {
      rules: {
        'no-unknown-classes': 'error',
        'no-conflicting-classes': 'error',
        'no-palette-colors': 'error'
      }
    }
  },

  runtimeConfig: {
    mongodb: {
      uri: ''
    },
    solidtime: {
      baseUrl: '',
      apiToken: '',
      organizationId: ''
    }
  },

  routeRules: {
    '/': { prerender: true }
  },

  compatibilityDate: '2026-06-30',

  hub: {
    db: {
      dialect: 'sqlite',
      driver: 'libsql',
      applyMigrationsDuringBuild: false
    }
  },

  hooks: {
    'hub:db:schema:extend': ({ paths }) => {
      paths.push(
        fileURLToPath(new URL('./shared/schemas/business.ts', import.meta.url)),
        fileURLToPath(new URL('./shared/schemas/clients.ts', import.meta.url))
      )
    }
  },

  eslint: {
    config: {
      stylistic: {
        commaDangle: 'never',
        braceStyle: '1tbs'
      }
    }
  }
})
