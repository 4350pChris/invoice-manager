import { approvalPayloadSchema } from '#shared/schemas/imports'
import { approveImport } from '#server/modules/imports/approval'

const PDF_MAGIC = '%PDF-'

export default defineEventHandler(async (event) => {
  const parts = await readMultipartFormData(event)
  const file = parts?.find(part => part.name === 'file' && part.filename !== undefined)
  const payloadPart = parts?.find(part => part.name === 'payload')

  if (!file?.filename || !payloadPart) {
    throw createError({ statusCode: 400, message: 'No PDF file or approval payload uploaded' })
  }
  if (file.data.subarray(0, PDF_MAGIC.length).toString('latin1') !== PDF_MAGIC) {
    throw createError({ statusCode: 400, message: 'Uploaded file is not a PDF' })
  }

  let body: unknown
  try {
    body = JSON.parse(payloadPart.data.toString('utf8'))
  } catch {
    throw createError({ statusCode: 400, message: 'Invalid approval payload' })
  }

  const parsed = approvalPayloadSchema.safeParse(body)
  if (!parsed.success) {
    throw createError({ statusCode: 400, message: 'Invalid approval payload' })
  }

  const result = await approveImport({ filename: file.filename, data: file.data }, parsed.data)
  setResponseStatus(event, 201)
  return result
})
