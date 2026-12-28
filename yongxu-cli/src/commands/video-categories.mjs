import { request } from '../client.mjs'
import { loadConfig } from '../config.mjs'
import { printJson, printKeyValue, printListMeta } from '../format.mjs'
import { flagBool, flagInt, flagString } from '../parse-args.mjs'

/** @param {{ positional: string[], flags: Record<string, string | boolean> }} ctx */
export async function runVideoCategories(ctx) {
  const sub = ctx.positional[0]
  if (sub === 'list') return list(ctx)
  if (sub === 'get') return get(ctx)
  if (sub === 'create') return create(ctx)
  if (sub === 'update') return update(ctx)
  if (sub === 'delete') return remove(ctx)
  throw new Error('用法: yongxu video-categories list|get|create|update|delete')
}

/** @param {{ flags: Record<string, string | boolean> }} ctx */
async function list(ctx) {
  const config = await loadConfig()
  const data = await request(config, '/v1/video-categories', {
    query: {
      q: flagString(ctx.flags, 'q'),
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
  if (!id) throw new Error('用法: yongxu video-categories get <id> [--json]')
  const config = await loadConfig()
  const data = await request(config, `/v1/video-categories/${encodeURIComponent(id)}`)
  if (flagBool(ctx.flags, 'json')) printJson(data)
  else printKeyValue(/** @type {Record<string, unknown>} */ (data))
}

/** @param {{ flags: Record<string, string | boolean> }} ctx */
async function create(ctx) {
  const name = flagString(ctx.flags, 'name')
  if (!name) throw new Error('用法: yongxu video-categories create --name <text> [--description <text>] [--color <hex>] [--json]')
  const config = await loadConfig()
  const data = await request(config, '/v1/video-categories', {
    method: 'POST',
    body: {
      name,
      description: flagString(ctx.flags, 'description'),
      color: flagString(ctx.flags, 'color')
    }
  })
  if (flagBool(ctx.flags, 'json')) printJson(data)
  else printKeyValue(/** @type {Record<string, unknown>} */ (data))
}

/** @param {{ positional: string[], flags: Record<string, string | boolean> }} ctx */
async function update(ctx) {
  const id = ctx.positional[1]
  if (!id) throw new Error('用法: yongxu video-categories update <id> [--name <text>] [--description <text>] [--color <hex>] [--json]')
  const config = await loadConfig()
  const data = await request(config, `/v1/video-categories/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: {
      name: flagString(ctx.flags, 'name'),
      description: flagString(ctx.flags, 'description'),
      color: flagString(ctx.flags, 'color')
    }
  })
  if (flagBool(ctx.flags, 'json')) printJson(data)
  else printKeyValue(/** @type {Record<string, unknown>} */ (data))
}

/** @param {{ positional: string[], flags: Record<string, string | boolean> }} ctx */
async function remove(ctx) {
  const id = ctx.positional[1]
  if (!id || !flagBool(ctx.flags, 'confirm')) {
    throw new Error('用法: yongxu video-categories delete <id> --confirm [--json]')
  }
  const config = await loadConfig()
  const data = await request(config, `/v1/video-categories/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    body: { confirm: true }
  })
  if (flagBool(ctx.flags, 'json')) printJson(data)
  else printKeyValue(/** @type {Record<string, unknown>} */ (data))
}
