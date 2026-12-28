import { request } from '../client.mjs'
import { loadConfig } from '../config.mjs'
import { printJson, printKeyValue, printListMeta } from '../format.mjs'
import { flagBool, flagInt, flagString } from '../parse-args.mjs'

/** @param {string} raw */
function parseCsvList(raw) {
  return raw.split(',').map((value) => value.trim()).filter(Boolean)
}

/** @param {{ positional: string[], flags: Record<string, string | boolean> }} ctx */
export async function runVideos(ctx) {
  const sub = ctx.positional[0]
  const handlers = {
    list: listVideos,
    get: getVideo,
    patch: patchVideo,
    delete: deleteVideo,
    'bulk-delete': bulkDeleteVideos,
    'bulk-set-category': bulkSetVideoCategory,
    'bulk-set-descriptions': bulkSetVideoDescriptions,
    'bulk-clear-descriptions': bulkClearVideoDescriptions,
    'delete-saved-unassigned': deleteSavedUnassignedVideos
  }
  const handler = Object.hasOwn(handlers,sub)&&handlers[sub]
  if (!handler) {
    throw new Error(
      '用法: yongxu videos list|get|patch|delete|bulk-delete|bulk-set-category|bulk-set-descriptions|bulk-clear-descriptions|delete-saved-unassigned'
    )
  }
  await handler(ctx)
}

/** @param {{ flags: Record<string, string | boolean> }} ctx */
async function listVideos(ctx) {
  const config = await loadConfig()
  const data = await request(config, '/v1/videos', {
    query: {
      q: flagString(ctx.flags, 'q'),
      categoryId: flagString(ctx.flags, 'category'),
      page: flagInt(ctx.flags, 'page'),
      pageSize: flagInt(ctx.flags, 'page-size') ?? flagInt(ctx.flags, 'pageSize')
    }
  })
  if (flagBool(ctx.flags, 'json')) {
    printJson(data)
    return
  }
  printListMeta(/** @type {{ total: number, page: number, pageSize: number }} */ (data))
}

/** @param {{ positional: string[], flags: Record<string, string | boolean> }} ctx */
async function getVideo(ctx) {
  const id = ctx.positional[1]
  if (!id) throw new Error('用法: yongxu videos get <id> [--json]')
  const config = await loadConfig()
  const data = await request(config, `/v1/videos/${encodeURIComponent(id)}`)
  if (flagBool(ctx.flags, 'json')) printJson(data)
  else printKeyValue(/** @type {Record<string, unknown>} */ (data))
}

/** @param {{ flags: Record<string, string | boolean> }} ctx */
async function patchVideo(ctx) {
  const id = ctx.positional[1]
  if (!id) {
    throw new Error('用法: yongxu videos patch <id> [--title <text>] [--description <text>] [--category <id>] [--json]')
  }
  /** @type {Record<string, unknown>} */
  const body = {}
  const title = flagString(ctx.flags, 'title')
  const description = flagString(ctx.flags, 'description')
  const category = flagString(ctx.flags, 'category')
  if (title !== undefined) body.shortTitle = title
  if (description !== undefined) body.description = description
  if (category !== undefined) body.categoryId = category
  if (Object.keys(body).length === 0) throw new Error('至少提供 --title / --description / --category')
  const config = await loadConfig()
  const data = await request(config, `/v1/videos/${encodeURIComponent(id)}`, { method: 'PATCH', body })
  if (flagBool(ctx.flags, 'json')) printJson(data)
  else printKeyValue(/** @type {Record<string, unknown>} */ (data))
}

/** @param {{ positional: string[], flags: Record<string, string | boolean> }} ctx */
async function deleteVideo(ctx) {
  const id = ctx.positional[1]
  if (!id || !flagBool(ctx.flags, 'confirm')) {
    throw new Error('用法: yongxu videos delete <id> --confirm [--json]')
  }
  const config = await loadConfig()
  const data = await request(config, `/v1/videos/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    body: { confirm: true, deleteLocalFile: flagBool(ctx.flags, 'delete-local') }
  })
  if (flagBool(ctx.flags, 'json')) printJson(data)
  else printKeyValue(/** @type {Record<string, unknown>} */ (data))
}

/** @param {{ flags: Record<string, string | boolean> }} ctx */
async function bulkDeleteVideos(ctx) {
  const ids = flagString(ctx.flags, 'ids')
  if (!ids) throw new Error('用法: yongxu videos bulk-delete --ids <id1,id2,...> [--json]')
  const config = await loadConfig()
  const data = await request(config, '/v1/videos/bulk-delete', {
    method: 'POST',
    body: { ids: parseCsvList(ids), deleteLocalFile: flagBool(ctx.flags, 'delete-local') }
  })
  if (flagBool(ctx.flags, 'json')) printJson(data)
  else printKeyValue(/** @type {Record<string, unknown>} */ (data))
}

/** @param {{ flags: Record<string, string | boolean> }} ctx */
async function bulkSetVideoCategory(ctx) {
  const ids = flagString(ctx.flags, 'ids')
  const category = flagString(ctx.flags, 'category')
  if (!ids || category === undefined) {
    throw new Error('用法: yongxu videos bulk-set-category --ids <id1,id2,...> --category <id|uncategorized> [--json]')
  }
  const config = await loadConfig()
  const data = await request(config, '/v1/videos/bulk-set-category', {
    method: 'POST',
    body: { ids: parseCsvList(ids), categoryId: category }
  })
  if (flagBool(ctx.flags, 'json')) printJson(data)
  else printKeyValue(/** @type {Record<string, unknown>} */ (data))
}

/** @param {{ flags: Record<string, string | boolean> }} ctx */
async function bulkSetVideoDescriptions(ctx) {
  const ids = flagString(ctx.flags, 'ids')
  const description = flagString(ctx.flags, 'description')
  if (!ids || description === undefined) {
    throw new Error('用法: yongxu videos bulk-set-descriptions --ids <id1,id2,...> --description <text> [--json]')
  }
  const config = await loadConfig()
  const data = await request(config, '/v1/videos/bulk-set-descriptions', {
    method: 'POST',
    body: { ids: parseCsvList(ids), description }
  })
  if (flagBool(ctx.flags, 'json')) printJson(data)
  else printKeyValue(/** @type {Record<string, unknown>} */ (data))
}

/** @param {{ flags: Record<string, string | boolean> }} ctx */
async function bulkClearVideoDescriptions(ctx) {
  const ids = flagString(ctx.flags, 'ids')
  if (!ids) throw new Error('用法: yongxu videos bulk-clear-descriptions --ids <id1,id2,...> [--json]')
  const config = await loadConfig()
  const data = await request(config, '/v1/videos/bulk-clear-descriptions', {
    method: 'POST',
    body: { ids: parseCsvList(ids) }
  })
  if (flagBool(ctx.flags, 'json')) printJson(data)
  else printKeyValue(/** @type {Record<string, unknown>} */ (data))
}

/** @param {{ flags: Record<string, string | boolean> }} ctx */
async function deleteSavedUnassignedVideos(ctx) {
  if (!flagBool(ctx.flags, 'confirm')) {
    throw new Error('用法: yongxu videos delete-saved-unassigned --confirm [--json]')
  }
  const config = await loadConfig()
  const data = await request(config, '/v1/videos/delete-saved-unassigned', {
    method: 'POST',
    body: { confirm: true, deleteLocalFile: flagBool(ctx.flags, 'delete-local') }
  })
  if (flagBool(ctx.flags, 'json')) printJson(data)
  else printKeyValue(/** @type {Record<string, unknown>} */ (data))
}
