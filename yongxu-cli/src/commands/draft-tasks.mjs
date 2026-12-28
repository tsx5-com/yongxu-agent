import { readFile } from 'node:fs/promises'

import { request } from '../client.mjs'
import { loadConfig } from '../config.mjs'
import {
  formatDraftTasksList,
  printJson,
  printKeyValue,
  printListMeta
} from '../format.mjs'
import { flagBool, flagInt, flagString } from '../parse-args.mjs'

/**
 * @param {{ positional: string[], flags: Record<string, string | boolean> }} ctx
 */
export async function runDraftTasks(ctx) {
  const sub = ctx.positional[0]
  if (sub === 'list') {
    await listDraftTasks(ctx)
    return
  }
  if (sub === 'get') {
    await getDraftTask(ctx)
    return
  }
  if (sub === 'create') {
    await createDraftTask(ctx)
    return
  }
  if (sub === 'start') {
    await startDraftTask(ctx)
    return
  }
  if (sub === 'cancel') {
    await cancelDraftTask(ctx)
    return
  }
  if (sub === 'delete') {
    await deleteDraftTask(ctx)
    return
  }
  if (sub === 'delete-completed') {
    await deleteCompletedDraftTasks(ctx)
    return
  }
  if (sub === 'running-summary') {
    await runningSummary(ctx)
    return
  }
  throw new Error(
    '用法: yongxu draft-tasks list|get|create|start|cancel|delete|delete-completed|running-summary'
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
async function listDraftTasks(ctx) {
  const config = await loadConfig()
  const data = /** @type {{ items: Record<string, unknown>[], total: number, page: number, pageSize: number }} */ (
    await request(config, '/v1/batch-draft-tasks', {
      query: {
        q: flagString(ctx.flags, 'q'),
        status: flagString(ctx.flags, 'status'),
        contentType: flagString(ctx.flags, 'content-type'),
        completed: flagString(ctx.flags, 'completed'),
        page: flagInt(ctx.flags, 'page'),
        pageSize: flagInt(ctx.flags, 'page-size') ?? flagInt(ctx.flags, 'pageSize')
      }
    })
  )

  if (flagBool(ctx.flags, 'json')) {
    printJson(data)
    return
  }

  formatDraftTasksList(data.items ?? [])
  printListMeta(data)
}

/** @param {{ positional: string[], flags: Record<string, string | boolean> }} ctx */
async function getDraftTask(ctx) {
  const id = ctx.positional[1]
  if (!id) {
    throw new Error('用法: yongxu draft-tasks get <id>')
  }

  const config = await loadConfig()
  const data = await request(config, `/v1/batch-draft-tasks/${encodeURIComponent(id)}`)

  if (flagBool(ctx.flags, 'json')) {
    printJson(data)
    return
  }

  printKeyValue(/** @type {Record<string, unknown>} */ (data))
}

/** @param {{ flags: Record<string, string | boolean> }} ctx */
async function createDraftTask(ctx) {
  const account = flagString(ctx.flags, 'account')
  const manuscriptsRaw = flagString(ctx.flags, 'manuscripts')
  if (!account || !manuscriptsRaw) {
    throw new Error(
      '用法: yongxu draft-tasks create --account <id> --manuscripts <id1,id2,...> [--content-mode article|note] [--image-dedup] [--note-empty-description] [--auto-clear-after-save] [--payload-file <json>] [--start] [--json]'
    )
  }

  /** @type {Record<string, unknown>} */
  let body = {
    accountId: account,
    manuscriptIds: parseCsvList(manuscriptsRaw)
  }

  const contentModeRaw = flagString(ctx.flags, 'content-mode')
  if (contentModeRaw !== undefined) {
    // sticker 为贴图别名，与 UI「贴图」一致；Bridge 字段为 note
    const normalized =
      contentModeRaw === 'sticker' ? 'note' : contentModeRaw
    if (normalized !== 'article' && normalized !== 'note') {
      throw new Error('--content-mode 须为 article（图文）或 note（贴图；亦接受 sticker）')
    }
    body.contentMode = normalized
  }

  if (flagBool(ctx.flags, 'image-dedup')) {
    body.imageDedupEnabled = true
  }
  if (flagBool(ctx.flags, 'note-empty-description')) {
    body.noteEmptyDescriptionEnabled = true
  }
  if (flagBool(ctx.flags, 'auto-clear-after-save')) {
    body.autoClearAfterSave = true
  }

  const payloadFile = flagString(ctx.flags, 'payload-file')
  if (payloadFile) {
    const parsed = JSON.parse(await readFile(payloadFile, 'utf8'))
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('--payload-file 须为 JSON 对象')
    }
    // payload 覆盖同名 CLI flags（含 contentMode）
    body = { ...body, ...parsed }
  }

  if (flagBool(ctx.flags, 'start')) {
    body.start = true
  }

  const config = await loadConfig()
  const data = await request(config, '/v1/batch-draft-tasks', { method: 'POST', body })

  if (flagBool(ctx.flags, 'json')) {
    printJson(data)
    return
  }

  printKeyValue(/** @type {Record<string, unknown>} */ (data))
}

/** @param {{ positional: string[], flags: Record<string, string | boolean> }} ctx */
async function startDraftTask(ctx) {
  const id = ctx.positional[1]
  if (!id) {
    throw new Error('用法: yongxu draft-tasks start <id> [--json]')
  }

  const config = await loadConfig()
  const data = await request(config, `/v1/batch-draft-tasks/${encodeURIComponent(id)}/start`, {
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
async function cancelDraftTask(ctx) {
  const id = ctx.positional[1]
  if (!id) {
    throw new Error('用法: yongxu draft-tasks cancel <id> [--json]')
  }

  const config = await loadConfig()
  const data = await request(config, `/v1/batch-draft-tasks/${encodeURIComponent(id)}/cancel`, {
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
async function deleteDraftTask(ctx) {
  const id = ctx.positional[1]
  if (!id) {
    throw new Error('用法: yongxu draft-tasks delete <id> --confirm [--json]')
  }
  if (!flagBool(ctx.flags, 'confirm')) {
    throw new Error('须 --confirm')
  }

  const config = await loadConfig()
  const data = await request(config, `/v1/batch-draft-tasks/${encodeURIComponent(id)}`, {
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
async function deleteCompletedDraftTasks(ctx) {
  if (!flagBool(ctx.flags, 'confirm')) {
    throw new Error('用法: yongxu draft-tasks delete-completed --confirm [--json]')
  }
  const config = await loadConfig()
  const data = await request(config, '/v1/batch-draft-tasks/delete-completed', {
    method: 'POST',
    body: { taskKind: 'draft', confirm: true }
  })
  if (flagBool(ctx.flags, 'json')) {
    printJson(data)
    return
  }
  printKeyValue(/** @type {Record<string, unknown>} */ (data))
}

/** @param {{ flags: Record<string, string | boolean> }} ctx */
async function runningSummary(ctx) {
  const config = await loadConfig()
  const data = await request(config, '/v1/batch-draft-tasks/running-summary')

  if (flagBool(ctx.flags, 'json')) {
    printJson(data)
    return
  }

  printKeyValue(/** @type {Record<string, unknown>} */ (data))
}
