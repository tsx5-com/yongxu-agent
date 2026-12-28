
import { request } from '../client.mjs'
import { loadConfig } from '../config.mjs'
import {
  formatIpProxiesList,
  printJson,
  printKeyValue,
  printListMeta
} from '../format.mjs'
import { flagBool, flagInt, flagString } from '../parse-args.mjs'

/**
 * @param {{ positional: string[], flags: Record<string, string | boolean> }} ctx
 */
export async function runIpProxies(ctx) {
  const sub = ctx.positional[0]
  if (sub === 'list') {
    await listIpProxies(ctx)
    return
  }
  if (sub === 'get') {
    await getIpProxy(ctx)
    return
  }
  if (sub === 'move-group') {
    await moveIpProxyGroup(ctx)
    return
  }
  if (sub === 'test') {
    await testIpProxy(ctx)
    return
  }
  throw new Error("用法  yongxu ip-proxies list|get|move-group|test")

}

/** @param {Record<string, string | boolean>} flags */
function parseCsvIds(raw) {
  return raw
    .split(',')
    .map((value) => value.trim())
    .filter((value) => value.length > 0)
}

/** @param {string} filePath */
async function listIpProxies(ctx) {
  const config = await loadConfig()
  const data = /** @type {{ items: Record<string, unknown>[], total: number, page: number, pageSize: number }} */ (
    await request(config, '/v1/ip-proxies', {
      query: {
        q: flagString(ctx.flags, 'q'),
        status: flagString(ctx.flags, 'status'),
        groupId: flagString(ctx.flags, 'group'),
        page: flagInt(ctx.flags, 'page'),
        pageSize: flagInt(ctx.flags, 'page-size') ?? flagInt(ctx.flags, 'pageSize')
      }
    })
  )

  if (flagBool(ctx.flags, 'json')) {
    printJson(data)
    return
  }

  formatIpProxiesList(data.items ?? [])
  printListMeta(data)
}

/** @param {{ positional: string[], flags: Record<string, string | boolean> }} ctx */
async function getIpProxy(ctx) {
  const id = ctx.positional[1]
  if (!id) {
    throw new Error('用法: yongxu ip-proxies get <id>')
  }

  const config = await loadConfig()
  const data = await request(config, `/v1/ip-proxies/${encodeURIComponent(id)}`)

  if (flagBool(ctx.flags, 'json')) {
    printJson(data)
    return
  }

  printKeyValue(/** @type {Record<string, unknown>} */ (data))
}

/** @param {{ flags: Record<string, string | boolean> }} ctx */
async function moveIpProxyGroup(ctx) {
  const idsRaw = flagString(ctx.flags, 'ids')
  const groupId = flagString(ctx.flags, 'group')
  if (!idsRaw || groupId === undefined) {
    throw new Error('用法: yongxu ip-proxies move-group --ids <id1,id2,...> --group <groupId|ungrouped> [--json]')
  }

  const config = await loadConfig()
  const data = await request(config, '/v1/ip-proxies/move-group', {
    method: 'POST',
    body: { ids: parseCsvIds(idsRaw), groupId }
  })

  if (flagBool(ctx.flags, 'json')) {
    printJson(data)
    return
  }

  printKeyValue(/** @type {Record<string, unknown>} */ (data))
}

/** @param {{ positional: string[], flags: Record<string, string | boolean> }} ctx */
async function testIpProxy(ctx) {
  const id = ctx.positional[1]
  if (!id) {
    throw new Error('用法: yongxu ip-proxies test <id> [--json]')
  }

  const config = await loadConfig()
  const data = await request(config, `/v1/ip-proxies/${encodeURIComponent(id)}/test`, {
    method: 'POST'
  })

  if (flagBool(ctx.flags, 'json')) {
    printJson(data)
    return
  }

  printKeyValue(/** @type {Record<string, unknown>} */ (data))
}
