<script setup lang="ts">
definePageMeta({ title: 'Privacy' })
</script>

<template>
  <div class="space-y-6 max-w-2xl">
    <h2 class="text-2xl font-semibold">
      Privacy
    </h2>
    <p>
      This is a private, single-user application for managing my own invoices.
      It is not a public service and does not accept sign-ups. Accounts exist
      only for me and for the recipients of my invoices, who can view the
      invoice documents addressed to them.
    </p>
    <h3 class="text-lg font-semibold">
      What is stored
    </h3>
    <p>
      All data lives in a single SQLite database and as invoice PDF files on a
      private server. No backups are configured. The data includes uploaded
      invoice documents, client details, and credentials I enter myself: a
      Solidtime API key for reading tracked time, and SMTP credentials for
      sending email.
    </p>
    <h3 class="text-lg font-semibold">
      What is shared
    </h3>
    <p>
      Invoice emails are sent from my own SMTP relay to the recipient address
      on the invoice. Nothing else leaves the server. There are no third-party
      services, no analytics and no cookies.
    </p>
    <h3 class="text-lg font-semibold">
      Contact
    </h3>
    <p>
      Questions about this page or your data: <a
        href="mailto:mail@ennen.dev"
        class="text-primary underline"
      >mail@ennen.dev</a>.
    </p>
  </div>
</template>
