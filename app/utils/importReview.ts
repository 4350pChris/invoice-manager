import type { ClientRecord } from '#shared/schemas/clients'
import type { ExtractedDocument } from '#shared/schemas/imports'
import type { InvoiceRecord } from '#shared/schemas/invoices'

export interface ReviewDocument {
  id: string
  file: File
  previewUrl: string
  status: 'extracting' | 'ready' | 'error'
  draft: ExtractedDocument | null
  error: string | null
  clientId: number | undefined
  approving: boolean
  approvalError: string | null
}

export interface LinkedIncomeInfo {
  invoiceNumber: string
  clientName: string
  vatRateBasisPoints: number | null
  vatAmountCents: number
  taxTreatmentText: string | null
  inBatch: boolean
}

function normalizeClientName(name: string) {
  return name.normalize('NFKD').replace(/[^\p{L}\p{N}]/gu, '').toLowerCase()
}

export function suggestClient(name: string, clients: ClientRecord[]) {
  const normalized = normalizeClientName(name)
  if (!normalized) {
    return undefined
  }
  const matches = clients.filter(client => normalizeClientName(client.name) === normalized)
  return matches.length === 1 ? matches[0] : undefined
}

export function buildLinkedIncomeMap(invoices: InvoiceRecord[], drafts: ExtractedDocument[]) {
  const map = new Map<string, LinkedIncomeInfo>()

  for (const invoice of invoices) {
    if (invoice.status === 'draft' || !invoice.number) {
      continue
    }
    map.set(invoice.number, {
      invoiceNumber: invoice.number,
      clientName: invoice.client.name,
      vatRateBasisPoints: invoice.vatRateBasisPoints,
      vatAmountCents: invoice.vatAmountCents,
      taxTreatmentText: invoice.taxTreatmentText,
      inBatch: false
    })
  }

  for (const draft of drafts) {
    if (draft.kind === 'junico-fee' || !draft.invoiceNumber || map.has(draft.invoiceNumber)) {
      continue
    }
    map.set(draft.invoiceNumber, {
      invoiceNumber: draft.invoiceNumber,
      clientName: draft.clientName,
      vatRateBasisPoints: draft.vatRateBasisPoints,
      vatAmountCents: draft.vatAmountCents,
      taxTreatmentText: draft.kind === 'junico-income' ? draft.taxTreatmentText : null,
      inBatch: true
    })
  }

  return map
}
