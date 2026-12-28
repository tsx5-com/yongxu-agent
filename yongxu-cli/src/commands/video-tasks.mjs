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
export async function runVideoTasks(ctx) {
  const sub = ctx.positional[0]
  if (sub === 'list') return list(ctx)
  if (sub === 'get') return get(ctx)
  if (sub === 'create') return create(ctx)
  if (sub === 'start') return start(ctx)
  if (sub === 'cancel') return cancel(ctx)
  if (sub === 'delete') return remove(ctx)
  if (sub === 'from-draft') return fromDraft(ctx)
  if (sub === 'update-schedule') return updateSchedule(ctx)
  if (sub === 'delete-completed') return deleteCompleted(ctx)
  if (sub === 'running-summary') return summary(ctx)
  if (sub === 'short-links') return shortLinks(ctx)
  throw new Error(
    '用法: yongxu video-tasks list|get|create|start|cancel|delete|from-draft|update-schedule|delete-completed|running-summary|short-links'
  )
}

/** @param {{ flags: Record<string, string | boolean> }} ctx */
async function list(ctx) {
  const config = await loadConfig()
  const data = await request(config, '/v1/video-tasks', {
    query: {
      q: flagString(ctx.flags, 'q'),
      status: flagString(ctx.flags, 'status'),
      taskKind: flagString(ctx.flags, 'kind'),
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
  if (!id) throw new Error('用法: yongxu video-tasks get <id> [--json]')
  const config = await loadConfig()
  const data = await request(config, `/v1/video-tasks/${encodeURIComponent(id)}`)
  if (flagBool(ctx.flags, 'json')) printJson(data)
  else printKeyValue(/** @type {Record<string, unknown>} */ (data))
}

/** @param {{ flags: Record<string, string | boolean> }} ctx */
async function create(ctx) {
  const account = flagString(ctx.flags, 'account')
  const videos = flagString(ctx.flags, 'videos')
  if (!account || !videos) {
    throw new Error(
      '用法: yongxu video-tasks create --account <id> --videos <id1,id2,...> [--auto-clear-after-save] [--payload-file <json>] [--start] [--json]'
    )
  }
  /** @type {Record<string, unknown>} */
  let body = {
    accountId: account,
    videoIds: parseCsvList(videos),
    taskKind: 'draft'
  }
  if (flagBool(ctx.flags, 'auto-clear-after-save')) body.autoClearAfterSave = true
  const payloadFile = flagString(ctx.flags, 'payload-file')
  if (payloadFile) {
    const parsed = JSON.parse(await readFile(payloadFile, 'utf8'))
    body = { ...body, ...parsed }
  }
  if (flagBool(ctx.flags, 'delete-local-on-clear')) {
    const options = body.options && typeof body.options === 'object' ? body.options : {}
    body.options = { .../** @type {Record<string, unknown>} */ (options), deleteLocalVideoOnClear: true }
  }
  if (flagBool(ctx.flags, 'start')) body.start = true
  const config = await loadConfig()
  const data = await request(config, '/v1/video-tasks', { method: 'POST', body })
  if (flagBool(ctx.flags, 'json')) printJson(data)
  else printKeyValue(/** @type {Record<string, unknown>} */ (data))
}

/** @param {{ positional: string[], flags: Record<string, string | boolean> }} ctx */
async function start(ctx) {
  const id = ctx.positional[1]
  if (!id) throw new Error('用法: yongxu video-tasks start <id> [--json]')
  const config = await loadConfig()
  const data = await request(config, `/v1/video-tasks/${encodeURIComponent(id)}/start`, { method: 'POST', body: {} })
  if (flagBool(ctx.flags, 'json')) printJson(data)
  else printKeyValue(/** @type {Record<string, unknown>} */ (data))
}

/** @param {{ positional: string[], flags: Record<string, string | boolean> }} ctx */
async function cancel(ctx) {
  const id = ctx.positional[1]
  if (!id) throw new Error('用法: yongxu video-tasks cancel <id> [--json]')
  const config = await loadConfig()
  const data = await request(config, `/v1/video-tasks/${encodeURIComponent(id)}/cancel`, { method: 'POST', body: {} })
  if (flagBool(ctx.flags, 'json')) printJson(data)
  else printKeyValue(/** @type {Record<string, unknown>} */ (data))
}

/** @param {{ positional: string[], flags: Record<string, string | boolean> }} ctx */
async function remove(ctx) {
  const id = ctx.positional[1]
  if (!id || !flagBool(ctx.flags, 'confirm')) throw new Error('用法: yongxu video-tasks delete <id> --confirm [--json]')
  const config = await loadConfig()
  const data = await request(config, `/v1/video-tasks/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    body: { confirm: true }
  })
  if (flagBool(ctx.flags, 'json')) printJson(data)
  else printKeyValue(/** @type {Record<string, unknown>} */ (data))
}

/** @param {{ flags: Record<string, string | boolean> }} ctx */
async function fromDraft(ctx) {
  const draftTaskId = flagString(ctx.flags, 'draft-task')
  if (!draftTaskId) {
    throw new Error(
      '用法: yongxu video-tasks from-draft --draft-task <id> [--schedule <YYYY-MM-DDTHH:mm>] [--schedule-mode platform|local] [--comment <text>] [--pin-comment] [--start] [--json]\n' +
        '  平台定时 / 本地定时发表及评论 / 立刻发表并评论，规则同 publish-tasks from-draft'
    )
  }
  const config = await loadConfig()
  const data = await request(config, '/v1/video-tasks/from-draft', {
    method: 'POST',
    body: {
      draftTaskId,
      scheduleAt: flagString(ctx.flags, 'schedule'),
      scheduleMode: flagString(ctx.flags, 'schedule-mode'),
      followComment: flagString(ctx.flags, 'comment'),
      pinFollowComment: flagBool(ctx.flags, 'pin-comment'),
      start: flagBool(ctx.flags, 'start')
    }
  })
  if (flagBool(ctx.flags, 'json')) printJson(data)
  else printKeyValue(/** @type {Record<string, unknown>} */ (data))
}

/** @param {{ positional: string[], flags: Record<string, string | boolean> }} ctx */
async function updateSchedule(ctx) {
  const id = ctx.positional[1]
  const schedule = flagString(ctx.flags, 'schedule')
  if (!id || !schedule) {
    throw new Error('用法: yongxu video-tasks update-schedule <id> --schedule <YYYY-MM-DDTHH:mm> [--json]')
  }
  const config = await loadConfig()
  const data = await request(config, `/v1/video-tasks/${encodeURIComponent(id)}/schedule`, {
    method: 'POST',
    body: { scheduleAt: schedule }
  })
  if (flagBool(ctx.flags, 'json')) printJson(data)
  else printKeyValue(/** @type {Record<string, unknown>} */ (data))
}

/** @param {{ flags: Record<string, string | boolean> }} ctx */
async function deleteCompleted(ctx) {
  const kind = flagString(ctx.flags, 'kind')
  if (!flagBool(ctx.flags, 'confirm') || (kind !== 'draft' && kind !== 'publish')) {
    throw new Error('用法: yongxu video-tasks delete-completed --kind draft|publish --confirm [--json]')
  }
  const config = await loadConfig()
  const data = await request(config, '/v1/video-tasks/delete-completed', {
    method: 'POST',
    body: { taskKind: kind, confirm: true }
  })
  if (flagBool(ctx.flags, 'json')) printJson(data)
  else printKeyValue(/** @type {Record<string, unknown>} */ (data))
}

/** @param {{ flags: Record<string, string | boolean> }} ctx */
async function summary(ctx) {
  const config = await loadConfig()
  const data = await request(config, '/v1/video-tasks/running-summary')
  if (flagBool(ctx.flags, 'json')) printJson(data)
  else printKeyValue(/** @type {Record<string, unknown>} */ (data))
}

/** @param {{ positional: string[], flags: Record<string, string | boolean> }} ctx */
async function shortLinks(ctx) {
  const id = ctx.positional[1]
  if (!id) throw new Error('用法: yongxu video-tasks short-links <taskId> [--json]')
  const config = await loadConfig()
  const data = await request(config, `/v1/video-tasks/${encodeURIComponent(id)}/short-links`)
  if (flagBool(ctx.flags, 'json')) printJson(data)
  else printKeyValue(/** @type {Record<string, unknown>} */ (data))
}
