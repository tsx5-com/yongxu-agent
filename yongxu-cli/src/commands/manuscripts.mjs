import { request } from '../client.mjs'
import { loadConfig } from '../config.mjs'
import {
  formatManuscriptsList,
  printJson,
  printKeyValue,
  printListMeta
} from '../format.mjs'
import { flagBool, flagInt, flagString } from '../parse-args.mjs'

/**
 * @param {{ positional: string[], flags: Record<string, string | boolean> }} ctx
 */
export async function runManuscripts(ctx) {
  const sub = ctx.positional[0]
  if (sub === 'list') {
    await listManuscripts(ctx)
    return
  }
  if (sub === 'get') {
    await getManuscript(ctx)
    return
  }
  if (sub === 'patch') {
    await patchManuscript(ctx)
    return
  }
  if (sub === 'delete') {
    await deleteManuscript(ctx)
    return
  }
  if (sub === 'bulk-delete') {
    await bulkDeleteManuscripts(ctx)
    return
  }
  if (sub === 'bulk-set-category') {
    await bulkSetManuscriptCategory(ctx)
    return
  }
  if (sub === 'bulk-clear-descriptions') {
    await bulkClearManuscriptDescriptions(ctx)
    return
  }
  if (sub === 'bulk-set-descriptions') {
    await bulkSetManuscriptDescriptions(ctx)
    return
  }
  if (sub === 'delete-saved-unassigned') {
    await deleteSavedUnassignedManuscripts(ctx)
    return
  }
  throw new Error("用法  yongxu manuscripts list|get|patch|delete|bulk-delete|bulk-set-category|bulk-clear-descriptions|bulk-set-descriptions|delete-saved-unassigned")

}

/** @param {string} raw */
function parseCsvList(raw) {
  return raw
    .split(',')
    .map((value) => value.trim())
    .filter((value) => value.length > 0)
}

/** @param {{ imported?: Record<string, unknown>[], errors?: { path?: string, url?: string, message: string }[] }} data */
async function listManuscripts(ctx) {
  const config = await loadConfig()
  const data = /** @type {{ items: Record<string, unknown>[], total: number, page: number, pageSize: number }} */ (
    await request(config, '/v1/manuscripts', {
      query: {
        categoryId: flagString(ctx.flags, 'category'),
        q: flagString(ctx.flags, 'q'),
        assigned: flagString(ctx.flags, 'assigned'),
        saved: flagString(ctx.flags, 'saved'),
        cover: flagString(ctx.flags, 'cover'),
        page: flagInt(ctx.flags, 'page'),
        pageSize: flagInt(ctx.flags, 'page-size') ?? flagInt(ctx.flags, 'pageSize')
      }
    })
  )

  if (flagBool(ctx.flags, 'json')) {
    printJson(data)
    return
  }

  formatManuscriptsList(data.items ?? [])
  printListMeta(data)
}

/** @param {{ positional: string[], flags: Record<string, string | boolean> }} ctx */
async function getManuscript(ctx) {
  const id = ctx.positional[1]
  if (!id) {
    throw new Error('用法: yongxu manuscripts get <id> [--include content]')
  }

  const config = await loadConfig()
  const include = flagString(ctx.flags, 'include')
  const data = await request(config, `/v1/manuscripts/${encodeURIComponent(id)}`, {
    query: include ? { include } : undefined
  })

  if (flagBool(ctx.flags, 'json')) {
    printJson(data)
    return
  }

  printKeyValue(/** @type {Record<string, unknown>} */ (data))
}

async function patchManuscript(ctx) {
  const id = ctx.positional[1]
  if (!id) {
    throw new Error(
      '用法: yongxu manuscripts patch <id> [--title <text>] [--description <text>] [--category <id>] [--json]'
    )
  }

  /** @type {Record<string, unknown>} */
  const body = {}
  const title = flagString(ctx.flags, 'title')
  const description = flagString(ctx.flags, 'description')
  const category = flagString(ctx.flags, 'category')
  const content = flagString(ctx.flags, 'content')
  if (title !== undefined) body.title = title
  if (description !== undefined) body.description = description
  if (category !== undefined) body.categoryId = category
  if (content !== undefined) body.content = content
  if (Object.keys(body).length === 0) {
    throw new Error('至少提供一个可更新字段: --title / --description / --category')
  }

  const config = await loadConfig()
  const data = await request(config, `/v1/manuscripts/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body
  })

  if (flagBool(ctx.flags, 'json')) {
    printJson(data)
    return
  }

  printKeyValue(/** @type {Record<string, unknown>} */ (data))
}

/** @param {{ positional: string[], flags: Record<string, string | boolean> }} ctx */
async function deleteManuscript(ctx) {
  const id = ctx.positional[1]
  if (!id || !flagBool(ctx.flags, 'confirm')) {
    throw new Error('用法: yongxu manuscripts delete <id> --confirm [--json]')
  }

  const config = await loadConfig()
  const data = await request(config, `/v1/manuscripts/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    body: { confirm: true }
  })

  if (flagBool(ctx.flags, 'json')) {
    printJson(data)
    return
  }

  printKeyValue(/** @type {Record<string, unknown>} */ (data))
}

/** @param {{ flags: Record<string, string | boolean> }} ctx */
async function bulkDeleteManuscripts(ctx) {
  const idsRaw = flagString(ctx.flags, 'ids')
  if (!idsRaw) {
    throw new Error('用法: yongxu manuscripts bulk-delete --ids <id1,id2,...> [--json]')
  }

  const config = await loadConfig()
  const data = await request(config, '/v1/manuscripts/bulk-delete', {
    method: 'POST',
    body: { ids: parseCsvList(idsRaw) }
  })

  if (flagBool(ctx.flags, 'json')) {
    printJson(data)
    return
  }

  printKeyValue(/** @type {Record<string, unknown>} */ (data))
}

/** @param {{ flags: Record<string, string | boolean> }} ctx */
async function bulkSetManuscriptCategory(ctx) {
  const idsRaw = flagString(ctx.flags, 'ids')
  const category = flagString(ctx.flags, 'category')
  if (!idsRaw || category === undefined) {
    throw new Error(
      '用法: yongxu manuscripts bulk-set-category --ids <id1,id2,...> --category <id|uncategorized> [--json]'
    )
  }

  const config = await loadConfig()
  const data = await request(config, '/v1/manuscripts/bulk-set-category', {
    method: 'POST',
    body: { ids: parseCsvList(idsRaw), categoryId: category }
  })

  if (flagBool(ctx.flags, 'json')) {
    printJson(data)
    return
  }

  printKeyValue(/** @type {Record<string, unknown>} */ (data))
}

/** @param {{ flags: Record<string, string | boolean> }} ctx */
async function bulkClearManuscriptDescriptions(ctx) {
  const idsRaw = flagString(ctx.flags, 'ids')
  if (!idsRaw) {
    throw new Error('用法: yongxu manuscripts bulk-clear-descriptions --ids <id1,id2,...> [--json]')
  }

  const config = await loadConfig()
  const data = await request(config, '/v1/manuscripts/bulk-clear-descriptions', {
    method: 'POST',
    body: { ids: parseCsvList(idsRaw) }
  })

  if (flagBool(ctx.flags, 'json')) {
    printJson(data)
    return
  }

  printKeyValue(/** @type {Record<string, unknown>} */ (data))
}

/** @param {{ flags: Record<string, string | boolean> }} ctx */
async function bulkSetManuscriptDescriptions(ctx) {
  const idsRaw = flagString(ctx.flags, 'ids')
  const description = flagString(ctx.flags, 'description')
  if (!idsRaw || description === undefined) {
    throw new Error(
      '用法: yongxu manuscripts bulk-set-descriptions --ids <id1,id2,...> --description <text> [--json]'
    )
  }
  const config = await loadConfig()
  const data = await request(config, '/v1/manuscripts/bulk-set-descriptions', {
    method: 'POST',
    body: { ids: parseCsvList(idsRaw), description }
  })
  if (flagBool(ctx.flags, 'json')) {
    printJson(data)
    return
  }
  printKeyValue(/** @type {Record<string, unknown>} */ (data))
}

/** @param {{ positional: string[], flags: Record<string, string | boolean> }} ctx */
async function deleteSavedUnassignedManuscripts(ctx) {
  if (!flagBool(ctx.flags, 'confirm')) {
    throw new Error('用法: yongxu manuscripts delete-saved-unassigned --confirm [--json]')
  }
  const config = await loadConfig()
  const data = await request(config, '/v1/manuscripts/delete-saved-unassigned', {
    method: 'POST',
    body: { confirm: true }
  })
  if (flagBool(ctx.flags, 'json')) {
    printJson(data)
    return
  }
  printKeyValue(/** @type {Record<string, unknown>} */ (data))
}
