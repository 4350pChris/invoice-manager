import { createRequire } from 'node:module'

const clientRequire = createRequire(createRequire(import.meta.url).resolve('@libsql/client'))
const libsqlRequire = createRequire(clientRequire.resolve('libsql'))
const { optionalDependencies } = libsqlRequire('./package.json') as { optionalDependencies: Record<string, string> }

// libsql selects its native binary at runtime, so Nitro cannot trace it automatically.
const libsqlBindings = Object.keys(optionalDependencies).flatMap((name) => {
  try {
    return [libsqlRequire.resolve(name)]
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'MODULE_NOT_FOUND') {
      return []
    }
    throw error
  }
})

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  modules: [
    // Dev-only modules stay out of production: the container re-runs
    // `nuxt prepare` on every start (via `nuxt-db migrate`), and the pruned
    // runtime tree must not need them. `nuxt dev` sets NODE_ENV=development,
    // vitest sets NODE_ENV=test.
    ...(process.env.NODE_ENV !== 'production' ? ['@nuxt/eslint'] : []),
    '@nuxt/ui',
    '@norbiros/nuxt-auto-form',
    '@nuxt/hints',
    ...(process.env.NODE_ENV === 'test' ? ['@nuxt/test-utils/module'] : []),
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
    public: {
      defaultBcc: ''
    },
    pdfRenderOrigin: 'http://localhost:3000',
    solidtime: {
      baseUrl: '',
      apiToken: '',
      organizationId: ''
    },
    smtp: {
      host: '',
      port: 587,
      secure: false,
      user: '',
      pass: '',
      from: ''
    }
  },

  routeRules: {
    '/': { prerender: true }
  },

  compatibilityDate: '2026-06-30',

  nitro: {
    experimental: {
      tasks: true
    },
    scheduledTasks: {
      '0 6 1 * *': 'create-monthly-drafts'
    },
    externals: {
      traceInclude: libsqlBindings
    }
  },

  hub: {
    db: {
      dialect: 'sqlite',
      driver: 'libsql',
      applyMigrationsDuringBuild: false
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
