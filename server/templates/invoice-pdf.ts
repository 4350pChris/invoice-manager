import { chromium } from 'playwright'

export async function renderInvoicePdf(url: string) {
  const browser = await chromium.launch()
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
