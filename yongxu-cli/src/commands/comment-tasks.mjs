import { readFile } from 'node:fs/promises'

import { request } from '../client.mjs'
import { loadConfig } from '../config.mjs'
import { printJson, printKeyValue, printListMeta } from '../format.mjs'
import { flagBool, flagInt, flagString } from '../parse-args.mjs'

/** @param {string} raw */
function parseCsvList(raw) {
  return raw.split(',').map((value) => value.trim()).filter(Boolean)
}

/** @param {{ positional: string[], flags: Record<string, string | boolean> }} ctx */
export async function runCommentTasks(ctx) {
  const sub = ctx.positional[0]
  if (sub === 'list') return list(ctx)
  if (sub === 'get') return get(ctx)
  if (sub === 'create') return create(ctx)
  if (sub === 'start') return start(ctx)
  if (sub === 'start-failed') return startFailed(ctx)
  if (sub === 'start-batch') return startBatch(ctx)
  if (sub === 'delete') return remove(ctx)
  if (sub === 'delete-batch') return removeBatch(ctx)
  if (sub === 'delete-success') return removeSuccess(ctx)
  throw new Error(
    '用法: yongxu comment-tasks list|get|create|start|start-failed|start-batch|delete|delete-batch|delete-success'
  )
}

/** @param {{ flags: Record<string, string | boolean> }} ctx */
async function list(ctx) {
  const config = await loadConfig()
  const data = await request(config, '/v1/comment-tasks', {
    query: {
      q: flagString(ctx.flags, 'q'),
      source: flagString(ctx.flags, 'source'),
      page: flagInt(ctx.flags, 'page'),
      pageSize: flagInt(ctx.flags, 'page-size') ?? flagInt(ctx.flags, 'pageSize')
    }
  })
  if (flagBool(ctx.flags, 'json')) printJson(data)
  else printListMeta(/** @type {{ total: number, page: number, pageSize: number }} */ (data))
}

/** @param {{ positional: string[], flags: Record<string, string | boolean> }} ctx */
async function get(ctx) {
  const id = ctx.positional[1]
  if (!id) throw new Error('用法: yongxu comment-tasks get <id> [--json]')
  const config = await loadConfig()
  const data = await request(config, `/v1/comment-tasks/${encodeURIComponent(id)}`)
  if (flagBool(ctx.flags, 'json')) printJson(data)
  else printKeyValue(/** @type {Record<string, unknown>} */ (data))
}

/** @param {{ flags: Record<string, string | boolean> }} ctx */
async function create(ctx) {
  const content = flagString(ctx.flags, 'content')
  const payloadFile = flagString(ctx.flags, 'payload-file')
  if (!content || !payloadFile) {
    throw new Error(
      '用法: yongxu comment-tasks create --content <text> --payload-file <json> [--source after_publish|video_after_publish] [--pin-comment] [--json]'
    )
  }
  const parsed = JSON.parse(await readFile(payloadFile, 'utf8'))
  const items = parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed.items : parsed
  const config = await loadConfig()
  const data = await request(config, '/v1/comment-tasks', {
    method: 'POST',
    body: {
      content,
      items,
      source: flagString(ctx.flags, 'source') ?? 'after_publish',
      pinComment: flagBool(ctx.flags, 'pin-comment')
    }
  })
  if (flagBool(ctx.flags, 'json')) printJson(data)
  else printKeyValue(/** @type {Record<string, unknown>} */ (data))
}

/** @param {{ positional: string[], flags: Record<string, string | boolean> }} ctx */
async function start(ctx) {
  const id = ctx.positional[1]
  if (!id) throw new Error('用法: yongxu comment-tasks start <id> [--json]')
  const config = await loadConfig()
  const data = await request(config, `/v1/comment-tasks/${encodeURIComponent(id)}/start`, { method: 'POST', body: {} })
  if (flagBool(ctx.flags, 'json')) printJson(data)
  else printKeyValue(/** @type {Record<string, unknown>} */ (data))
}

/** @param {{ positional: string[], flags: Record<string, string | boolean> }} ctx */
async function startFailed(ctx) {
  const id = ctx.positional[1]
  if (!id) throw new Error('用法: yongxu comment-tasks start-failed <id> [--json]')
  const config = await loadConfig()
  const data = await request(config, `/v1/comment-tasks/${encodeURIComponent(id)}/start-failed`, {
    method: 'POST',
    body: {}
  })
  if (flagBool(ctx.flags, 'json')) printJson(data)
  else printKeyValue(/** @type {Record<string, unknown>} */ (data))
}

/** @param {{ flags: Record<string, string | boolean> }} ctx */
async function startBatch(ctx) {
  const ids = flagString(ctx.flags, 'ids')
  if (!ids) throw new Error('用法: yongxu comment-tasks start-batch --ids <id1,id2,...> [--json]')
  const config = await loadConfig()
  const data = await request(config, '/v1/comment-tasks/start-batch', {
    method: 'POST',
    body: { ids: parseCsvList(ids) }
  })
  if (flagBool(ctx.flags, 'json')) printJson(data)
  else printKeyValue(/** @type {Record<string, unknown>} */ (data))
}

/** @param {{ positional: string[], flags: Record<string, string | boolean> }} ctx */
async function remove(ctx) {
  const id = ctx.positional[1]
  if (!id || !flagBool(ctx.flags, 'confirm')) throw new Error('用法: yongxu comment-tasks delete <id> --confirm [--json]')
  const config = await loadConfig()
  const data = await request(config, `/v1/comment-tasks/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    body: { confirm: true }
  })
  if (flagBool(ctx.flags, 'json')) printJson(data)
  else printKeyValue(/** @type {Record<string, unknown>} */ (data))
}

/** @param {{ flags: Record<string, string | boolean> }} ctx */
async function removeBatch(ctx) {
  const ids = flagString(ctx.flags, 'ids')
  if (!ids || !flagBool(ctx.flags, 'confirm')) {
    throw new Error('用法: yongxu comment-tasks delete-batch --ids <id1,id2,...> --confirm [--json]')
  }
  const config = await loadConfig()
  const data = await request(config, '/v1/comment-tasks/delete-batch', {
    method: 'POST',
    body: { ids: parseCsvList(ids), confirm: true }
  })
  if (flagBool(ctx.flags, 'json')) printJson(data)
  else printKeyValue(/** @type {Record<string, unknown>} */ (data))
}

/** @param {{ flags: Record<string, string | boolean> }} ctx */
async function removeSuccess(ctx) {
  if (!flagBool(ctx.flags, 'confirm')) {
    throw new Error('用法: yongxu comment-tasks delete-success --confirm [--source after_publish|video_after_publish] [--json]')
  }
  const config = await loadConfig()
  const data = await request(config, '/v1/comment-tasks/delete-success', {
    method: 'POST',
    body: { confirm: true, source: flagString(ctx.flags, 'source') }
  })
  if (flagBool(ctx.flags, 'json')) printJson(data)
  else printKeyValue(/** @type {Record<string, unknown>} */ (data))
}
