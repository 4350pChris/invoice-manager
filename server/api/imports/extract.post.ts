import { extractedDocumentSchema } from '#shared/schemas/imports'
import { extractDocument } from '#server/modules/imports/parsers'

const PDF_MAGIC = '%PDF-'

export default defineEventHandler(async (event) => {
  const parts = await readMultipartFormData(event)
  const file = parts?.find(part => part.name === 'file' && part.filename !== undefined)

  if (!file || file.data.subarray(0, PDF_MAGIC.length).toString('latin1') !== PDF_MAGIC) {
    throw createError({ statusCode: 400, message: 'No PDF file uploaded' })
  }

  return extractedDocumentSchema.parse(await extractDocument(file.data))
})
