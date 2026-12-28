import { request } from '../client.mjs'
import { loadConfig } from '../config.mjs'
import {
  formatPublishTasksList,
  printJson,
  printKeyValue,
  printListMeta
} from '../format.mjs'
import { flagBool, flagInt, flagString } from '../parse-args.mjs'

/**
 * @param {{ positional: string[], flags: Record<string, string | boolean> }} ctx
 */
export async function runPublishTasks(ctx) {
  const sub = ctx.positional[0]
  if (sub === 'list') {
    await listPublishTasks(ctx)
    return
  }
  if (sub === 'get') {
    await getPublishTask(ctx)
    return
  }
  if (sub === 'from-draft') {
    await createFromDraft(ctx)
    return
  }
  if (sub === 'start') {
    await startPublishTask(ctx)
    return
  }
  if (sub === 'start-batch') {
    await startPublishTasksBatch(ctx)
    return
  }
  if (sub === 'start-all-pending') {
    await startAllPendingPublishTasks(ctx)
    return
  }
  if (sub === 'cancel') {
    await cancelPublishTask(ctx)
    return
  }
  if (sub === 'delete') {
    await deletePublishTask(ctx)
    return
  }
  if (sub === 'update-schedule') {
    await updatePublishSchedule(ctx)
    return
  }
  if (sub === 'delete-completed') {
    await deleteCompletedPublishTasks(ctx)
    return
  }
  if (sub === 'short-links') {
    await getPublishTaskShortLinks(ctx)
    return
  }
  throw new Error(
    '用法: yongxu publish-tasks list|get|from-draft|start|start-batch|start-all-pending|cancel|delete|update-schedule|delete-completed|short-links'
  )
}

/** @param {string} raw */
function parseCsvList(raw) {
  return raw
    .split(',')
    .map((value) => value.trim())
    .filter((value) => value.length > 0)
}

/** @param {{ flags: Record<string, string | boolean> }} ctx */
async function listPublishTasks(ctx) {
  const config = await loadConfig()
  const data = /** @type {{ items: Record<string, unknown>[], total: number, page: number, pageSize: number }} */ (
    await request(config, '/v1/publish-tasks', {
      query: {
        q: flagString(ctx.flags, 'q'),
        status: flagString(ctx.flags, 'status'),
        page: flagInt(ctx.flags, 'page'),
        pageSize: flagInt(ctx.flags, 'page-size') ?? flagInt(ctx.flags, 'pageSize')
      }
    })
  )

  if (flagBool(ctx.flags, 'json')) {
    printJson(data)
    return
  }

  formatPublishTasksList(data.items ?? [])
  printListMeta(data)
}

/** @param {{ positional: string[], flags: Record<string, string | boolean> }} ctx */
async function getPublishTask(ctx) {
  const id = ctx.positional[1]
  if (!id) {
    throw new Error('用法: yongxu publish-tasks get <id>')
  }

  const config = await loadConfig()
  const data = await request(config, `/v1/publish-tasks/${encodeURIComponent(id)}`)

  if (flagBool(ctx.flags, 'json')) {
    printJson(data)
    return
  }

  printKeyValue(/** @type {Record<string, unknown>} */ (data))
}

/** @param {{ flags: Record<string, string | boolean> }} ctx */
async function createFromDraft(ctx) {
  const draftTaskId = flagString(ctx.flags, 'draft-task')
  if (!draftTaskId) {
    throw new Error(
      '用法: yongxu publish-tasks from-draft --draft-task <存稿任务ID> [--schedule <YYYY-MM-DDTHH:mm>] [--schedule-mode platform|local] [--comment <text>] [--pin-comment] [--start] [--json]\n' +
        '  平台定时: --schedule + [--schedule-mode platform] + --start\n' +
        '  本地定时发表及评论: --schedule --schedule-mode local --comment <追评> [--pin-comment]（勿 --start，本机到点自动发）\n' +
        '  立刻发表并评论: --comment [--pin-comment] --start（不传 --schedule）'
    )
  }

  /** @type {Record<string, unknown>} */
  const body = { draftTaskId }
  const schedule = flagString(ctx.flags, 'schedule')
  const scheduleMode = flagString(ctx.flags, 'schedule-mode')
  const comment = flagString(ctx.flags, 'comment')
  if (schedule !== undefined) body.scheduleAt = schedule
  if (scheduleMode !== undefined) body.scheduleMode = scheduleMode
  if (comment !== undefined) body.followComment = comment
  if (flagBool(ctx.flags, 'pin-comment')) body.pinFollowComment = true
  if (flagBool(ctx.flags, 'start')) {
    body.start = true
  }

  const config = await loadConfig()
  const data = await request(config, '/v1/publish-tasks/from-draft', {
    method: 'POST',
    body
  })

  if (flagBool(ctx.flags, 'json')) {
    printJson(data)
    return
  }

  printKeyValue(/** @type {Record<string, unknown>} */ (data))
}

/** @param {{ positional: string[], flags: Record<string, string | boolean> }} ctx */
async function startPublishTask(ctx) {
  const id = ctx.positional[1]
  if (!id) {
    throw new Error('用法: yongxu publish-tasks start <id> [--json]')
  }

  const config = await loadConfig()
  const data = await request(config, `/v1/publish-tasks/${encodeURIComponent(id)}/start`, {
    method: 'POST',
    body: {}
  })

  if (flagBool(ctx.flags, 'json')) {
    printJson(data)
    return
  }

  printKeyValue(/** @type {Record<string, unknown>} */ (data))
}

/** @param {{ flags: Record<string, string | boolean> }} ctx */
async function startPublishTasksBatch(ctx) {
  const idsRaw = flagString(ctx.flags, 'ids')
  if (!idsRaw) {
    throw new Error('用法: yongxu publish-tasks start-batch --ids <id1,id2,...> [--json]')
  }

  const config = await loadConfig()
  const data = await request(config, '/v1/publish-tasks/start-batch', {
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
async function startAllPendingPublishTasks(ctx) {
  const config = await loadConfig()
  const data = await request(config, '/v1/publish-tasks/start-all-pending', {
    method: 'POST',
    body: {}
  })

  if (flagBool(ctx.flags, 'json')) {
    printJson(data)
    return
  }

  printKeyValue(/** @type {Record<string, unknown>} */ (data))
}

/** @param {{ positional: string[], flags: Record<string, string | boolean> }} ctx */
async function cancelPublishTask(ctx) {
  const id = ctx.positional[1]
  if (!id) {
    throw new Error('用法: yongxu publish-tasks cancel <id> [--json]')
  }

  const config = await loadConfig()
  const data = await request(config, `/v1/publish-tasks/${encodeURIComponent(id)}/cancel`, {
    method: 'POST',
    body: {}
  })

  if (flagBool(ctx.flags, 'json')) {
    printJson(data)
    return
  }

  printKeyValue(/** @type {Record<string, unknown>} */ (data))
}

/** @param {{ positional: string[], flags: Record<string, string | boolean> }} ctx */
async function deletePublishTask(ctx) {
  const id = ctx.positional[1]
  if (!id) {
    throw new Error('用法: yongxu publish-tasks delete <id> --confirm [--json]')
  }
  if (!flagBool(ctx.flags, 'confirm')) {
    throw new Error('须 --confirm')
  }

  const config = await loadConfig()
  const data = await request(config, `/v1/publish-tasks/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    body: { confirm: true }
  })

  if (flagBool(ctx.flags, 'json')) {
    printJson(data)
    return
  }

  printKeyValue(/** @type {Record<string, unknown>} */ (data))
}

/** @param {{ positional: string[], flags: Record<string, string | boolean> }} ctx */
async function updatePublishSchedule(ctx) {
  const id = ctx.positional[1]
  const schedule = flagString(ctx.flags, 'schedule')
  if (!id || !schedule) {
    throw new Error('用法: yongxu publish-tasks update-schedule <id> --schedule <YYYY-MM-DDTHH:mm> [--json]')
  }
  const config = await loadConfig()
  const data = await request(config, `/v1/publish-tasks/${encodeURIComponent(id)}/schedule`, {
    method: 'POST',
    body: { scheduleAt: schedule }
  })
  if (flagBool(ctx.flags, 'json')) {
    printJson(data)
    return
  }
  printKeyValue(/** @type {Record<string, unknown>} */ (data))
}

/** @param {{ flags: Record<string, string | boolean> }} ctx */
async function deleteCompletedPublishTasks(ctx) {
  if (!flagBool(ctx.flags, 'confirm')) {
    throw new Error('用法: yongxu publish-tasks delete-completed --confirm [--json]')
  }
  const config = await loadConfig()
  const data = await request(config, '/v1/publish-tasks/delete-completed', {
    method: 'POST',
    body: { taskKind: 'publish', confirm: true }
  })
  if (flagBool(ctx.flags, 'json')) {
    printJson(data)
    return
  }
  printKeyValue(/** @type {Record<string, unknown>} */ (data))
}

/** @param {{ positional: string[], flags: Record<string, string | boolean> }} ctx */
async function getPublishTaskShortLinks(ctx) {
  const id = ctx.positional[1]
  if (!id) {
    throw new Error('用法: yongxu publish-tasks short-links <taskId> [--json]')
  }

  const config = await loadConfig()
  const data = await request(config, `/v1/publish-tasks/${encodeURIComponent(id)}/short-links`)

  if (flagBool(ctx.flags, 'json')) {
    printJson(data)
    return
  }

  printKeyValue(/** @type {Record<string, unknown>} */ (data))
}
