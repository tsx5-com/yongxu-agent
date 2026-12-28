
import { request } from '../client.mjs'
import { loadConfig } from '../config.mjs'
import {
  formatAccountsList,
  printJson,
  printKeyValue,
  printListMeta
} from '../format.mjs'
import { flagBool, flagInt, flagString } from '../parse-args.mjs'

/**
 * @param {{ positional: string[], flags: Record<string, string | boolean> }} ctx
 */
export async function runAccounts(ctx) {
  const sub = ctx.positional[0]
  if (sub === 'list') {
    await listAccounts(ctx)
    return
  }
  if (sub === 'get') {
    await getAccount(ctx)
    return
  }
  if (sub === 'patch') {
    await patchAccount(ctx)
    return
  }
  if (sub === 'move-group') {
    await moveAccountGroup(ctx)
    return
  }
  if (sub === 'set-tags') {
    await setAccountTags(ctx)
    return
  }
  if (sub === 'set-tags-batch') {
    await setAccountTagsBatch(ctx)
    return
  }
  if (sub === 'bind-proxy') {
    await bindAccountProxy(ctx)
    return
  }
  throw new Error("用法  yongxu accounts list|get|patch|move-group|set-tags|set-tags-batch|bind-proxy")

}

/** @param {Record<string, string | boolean>} flags */
async function listAccounts(ctx) {
  const config = await loadConfig()
  const data = /** @type {{ items: Record<string, unknown>[], total: number, page: number, pageSize: number }} */ (
    await request(config, '/v1/accounts', {
      query: {
        groupId: flagString(ctx.flags, 'group'),
        tagId: flagString(ctx.flags, 'tag'),
        q: flagString(ctx.flags, 'q'),
        type: flagString(ctx.flags, 'type'),
        quickFilter: flagString(ctx.flags, 'quick-filter'),
        remark: flagString(ctx.flags, 'remark'),
        include: flagString(ctx.flags, 'include'),
        page: flagInt(ctx.flags, 'page'),
        pageSize: flagInt(ctx.flags, 'page-size') ?? flagInt(ctx.flags, 'pageSize')
      }
    })
  )

  if (flagBool(ctx.flags, 'json')) {
    printJson(data)
    return
  }

  formatAccountsList(data.items ?? [])
  printListMeta(data)
}

/** @param {{ positional: string[], flags: Record<string, string | boolean> }} ctx */
async function getAccount(ctx) {
  const id = ctx.positional[1]
  if (!id) {
    throw new Error('用法: yongxu accounts get <id> [--include stats|unread] [--json]')
  }

  const include = flagString(ctx.flags, 'include')
  const config = await loadConfig()
  const data = await request(config, `/v1/accounts/${encodeURIComponent(id)}`, {
    query: include ? { include } : undefined
  })

  if (flagBool(ctx.flags, 'json')) {
    printJson(data)
    return
  }

  printKeyValue(/** @type {Record<string, unknown>} */ (data))
}

/** @param {{ positional: string[], flags: Record<string, string | boolean> }} ctx */
async function patchAccount(ctx) {
  const id = ctx.positional[1]
  if (!id) {
    throw new Error('用法: yongxu accounts patch <id> [--owner <text>] [--remark1 <text>] [--remark2 <text>]')
  }

  /** @type {Record<string, string>} */
  const body = {}
  const owner = flagString(ctx.flags, 'owner')
  const remark1 = flagString(ctx.flags, 'remark1')
  const remark2 = flagString(ctx.flags, 'remark2')
  if (owner !== undefined) body.owner = owner
  if (remark1 !== undefined) body.remark1 = remark1
  if (remark2 !== undefined) body.remark2 = remark2
  if (Object.keys(body).length === 0) {
    throw new Error('至少提供一个可更新字段: --owner / --remark1 / --remark2')
  }

  const config = await loadConfig()
  const data = await request(config, `/v1/accounts/${encodeURIComponent(id)}`, {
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
async function moveAccountGroup(ctx) {
  const id = ctx.positional[1]
  const groupId = flagString(ctx.flags, 'group')
  if (!id || groupId === undefined) {
    throw new Error('用法: yongxu accounts move-group <id> --group <groupId|ungrouped>')
  }

  const config = await loadConfig()
  const data = await request(config, `/v1/accounts/${encodeURIComponent(id)}/move-group`, {
    method: 'POST',
    body: { groupId }
  })

  if (flagBool(ctx.flags, 'json')) {
    printJson(data)
    return
  }

  printKeyValue(/** @type {Record<string, unknown>} */ (data))
}

/** @param {{ positional: string[], flags: Record<string, string | boolean> }} ctx */
async function setAccountTags(ctx) {
  const id = ctx.positional[1]
  const tagsRaw = flagString(ctx.flags, 'tags')
  if (!id || tagsRaw === undefined) {
    throw new Error('用法: yongxu accounts set-tags <id> --tags <id1,id2,...>')
  }

  const tagIds = tagsRaw
    .split(',')
    .map((value) => value.trim())
    .filter((value) => value.length > 0)

  const config = await loadConfig()
  const data = await request(config, `/v1/accounts/${encodeURIComponent(id)}/tags`, {
    method: 'PUT',
    body: { tagIds }
  })

  if (flagBool(ctx.flags, 'json')) {
    printJson(data)
    return
  }

  printKeyValue(/** @type {Record<string, unknown>} */ (data))
}

/** @param {{ positional: string[], flags: Record<string, string | boolean> }} ctx */
async function setAccountTagsBatch(ctx) {
  const accountsRaw = flagString(ctx.flags, 'accounts')
  const tagsRaw = flagString(ctx.flags, 'tags')
  const mode = flagString(ctx.flags, 'mode') ?? 'replace'
  if (!accountsRaw || tagsRaw === undefined) {
    throw new Error(
      '用法: yongxu accounts set-tags-batch --accounts <id1,id2,...> --tags <id1,id2,...> [--mode add|replace] [--json]'
    )
  }
  if (mode !== 'add' && mode !== 'replace') {
    throw new Error('mode 须为 add 或 replace')
  }

  const accountIds = accountsRaw
    .split(',')
    .map((value) => value.trim())
    .filter((value) => value.length > 0)
  const tagIds = tagsRaw
    .split(',')
    .map((value) => value.trim())
    .filter((value) => value.length > 0)

  const config = await loadConfig()
  const data = await request(config, '/v1/accounts/set-tags-batch', {
    method: 'POST',
    body: { accountIds, tagIds, mode }
  })

  if (flagBool(ctx.flags, 'json')) {
    printJson(data)
    return
  }

  printKeyValue(/** @type {Record<string, unknown>} */ (data))
}

/** @param {Record<string, string | boolean>} flags */
async function buildBindPayload(flags) {
  const mode = flagString(flags, 'mode')
  if (!mode) {
    throw new Error('bind-proxy 须 --mode direct|managed')
  }
  if (mode === 'direct') {
    return { mode: 'direct' }
  }
  if (mode === 'managed') {
    const ipProxyId = flagString(flags, 'ip-proxy-id')
    if (!ipProxyId) {
      throw new Error('managed 模式须 --ip-proxy-id')
    }
    /** @type {Record<string, unknown>} */
    const payload = { mode: 'managed', ipProxyId }
    return payload
  }
  throw new Error('请选择 direct 或 managed')
}

/** @param {{ flags: Record<string, string | boolean> }} ctx */
async function bindAccountProxy(ctx) {
  const accountsRaw = flagString(ctx.flags, 'accounts')
  if (!accountsRaw) {
    throw new Error(
      '用法: yongxu accounts bind-proxy --accounts <id1,id2,...> --mode direct|managed [--ip-proxy-id <id>] [--json]'
    )
  }

  const accountIds = accountsRaw
    .split(',')
    .map((value) => value.trim())
    .filter((value) => value.length > 0)
  if (accountIds.length === 0) {
    throw new Error('accounts 不可为空')
  }

  const payload = await buildBindPayload(ctx.flags)
  const config = await loadConfig()
  const data = await request(config, '/v1/accounts/bind-proxy', {
    method: 'POST',
    body: { accountIds, payload }
  })

  if (flagBool(ctx.flags, 'json')) {
    printJson(data)
    return
  }

  printKeyValue(/** @type {Record<string, unknown>} */ (data))
}
