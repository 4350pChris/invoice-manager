import nodemailer from 'nodemailer'

export function createSmtpClient() {
  const { host, port, secure, user, pass, from } = useRuntimeConfig().smtp

  if (!host || !user || !pass || !from) {
    throw new Error('SMTP configuration is incomplete')
  }

  return nodemailer.createTransport({
    host,
    port,
    secure,
    requireTLS: true,
    auth: { user, pass }
  }, { from })
}
