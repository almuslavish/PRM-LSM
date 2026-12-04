import { getAdminStorage } from '@/lib/server/firebase-admin'
import {
  maxDocumentBytes,
  normalizeContentType,
  validateDocumentBytes,
  type SupportedContentType,
} from '@/lib/server/documents'
import { badRequest, notFound } from './http'

export function assertStagingPath(path: string, uid: string): void {
  const expectedPrefix = `staging/${uid}/`
  if (!path.startsWith(expectedPrefix) || path.includes('..') || path.includes('//')) {
    throw badRequest(
      'The staging document path is invalid for the authenticated user.',
    )
  }
}

export type StagedDocument = {
  bytes: Uint8Array
  contentType: SupportedContentType
  sizeBytes: number
  fileName: string
  stagingPath: string
}

export async function downloadStagingDocument(input: {
  stagingPath: string
  uid: string
  fileName: string
  contentTypeHint?: string
}): Promise<StagedDocument> {
  assertStagingPath(input.stagingPath, input.uid)

  const bucket = getAdminStorage().bucket()
  const file = bucket.file(input.stagingPath)
  const [exists] = await file.exists()
  if (!exists) {
    throw notFound('The staged upload was not found. Upload the document again.')
  }

  const [metadata] = await file.getMetadata()
  const sizeBytes = Number(metadata.size ?? 0)
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
    throw badRequest('The staged document is empty.')
  }
  if (sizeBytes > maxDocumentBytes) {
    throw badRequest('The staged document exceeds the 10 MB limit.')
  }

  const contentType = normalizeContentType(
    metadata.contentType ?? input.contentTypeHint ?? '',
    input.fileName,
  )
  if (!contentType) {
    throw badRequest(
      'Only PDF and CSV quotation documents are supported.',
    )
  }

  const [buffer] = await file.download()
  const bytes = new Uint8Array(buffer)

  const valid = validateDocumentBytes(bytes, contentType)
  if (!valid.ok) {
    await file.delete().catch(() => undefined)
    throw badRequest(valid.reason)
  }

  return {
    bytes,
    contentType,
    sizeBytes: bytes.byteLength,
    fileName: input.fileName,
    stagingPath: input.stagingPath,
  }
}

export function extensionFor(contentType: SupportedContentType): string {
  if (contentType === 'application/pdf') return 'pdf'
  if (contentType === 'text/plain') return 'txt'
  return 'csv'
}

export async function moveStagingDocument(input: {
  stagingPath: string
  destinationPath: string
  contentType: string
  metadata: Record<string, string>
}): Promise<void> {
  const bucket = getAdminStorage().bucket()
  const source = bucket.file(input.stagingPath)
  const destination = bucket.file(input.destinationPath)

  await source.copy(destination)
  await destination.setMetadata({
    contentType: input.contentType,
    metadata: input.metadata,
    cacheControl: 'private, max-age=0, no-transform',
  })
  await source.delete().catch(() => undefined)
}

export async function deleteStagingDocument(path: string): Promise<void> {
  const bucket = getAdminStorage().bucket()
  await bucket.file(path).delete().catch(() => undefined)
}

export async function downloadOrganizationDocument(
  path: string,
): Promise<{ bytes: Uint8Array; contentType: string }> {
  if (!path.startsWith('organizations/')) {
    throw notFound('The document path is invalid.')
  }
  const bucket = getAdminStorage().bucket()
  const file = bucket.file(path)
  const [exists] = await file.exists()
  if (!exists) throw notFound('The document was not found.')

  const [metadata] = await file.getMetadata()
  const [buffer] = await file.download()

  return {
    bytes: new Uint8Array(buffer),
    contentType: metadata.contentType ?? 'application/octet-stream',
  }
}
