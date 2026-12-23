import { approvalPayloadSchema } from '#shared/schemas/imports'
import { approveImport, getApprovalResult } from '#server/modules/imports/approval'

const PDF_MAGIC = '%PDF-'

export default defineEventHandler(async (event) => {
  const parts = await readMultipartFormData(event)
  const file = parts?.find(part => part.name === 'file' && part.filename !== undefined)
  const payloadPart = parts?.find(part => part.name === 'payload')

  if (!file || file.data.subarray(0, PDF_MAGIC.length).toString('latin1') !== PDF_MAGIC || !payloadPart) {
    throw createError({ statusCode: 400, message: 'No PDF file or approval payload uploaded' })
  }

  const parsed = approvalPayloadSchema.safeParse(JSON.parse(payloadPart.data.toString('utf8')))
  if (!parsed.success) {
    throw createError({ statusCode: 400, message: 'Invalid approval payload' })
  }

  const result = await approveImport({ filename: file.filename ?? '', data: file.data }, parsed.data)
  return getApprovalResult(result)
})
