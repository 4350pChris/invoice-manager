import { chromium } from 'playwright'

export async function renderInvoicePdf(url: string) {
  // The Chromium sandbox needs extra kernel settings that the deployment
  // container does not provide. Rendering does not need it.
  const browser = await chromium.launch({ chromiumSandbox: false })
  try {
    const page = await browser.newPage()
    const response = await page.goto(url)
    if (!response?.ok()) {
      throw new Error('Could not load printable invoice')
    }
    await page.locator('[data-invoice-print]').waitFor()
    await page.evaluate('document.fonts.ready')
    return await page.pdf({ preferCSSPageSize: true, printBackground: true })
  } finally {
    await browser.close()
  }
}
