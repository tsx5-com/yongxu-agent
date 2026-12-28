import { request } from '../client.mjs'
import { loadConfig } from '../config.mjs'
import {
  formatCategoriesList,
  printJson,
  printKeyValue,
  printListMeta
} from '../format.mjs'
import { flagBool, flagInt, flagString } from '../parse-args.mjs'

/**
 * @param {{ positional: string[], flags: Record<string, string | boolean> }} ctx
 */
export async function runCategories(ctx) {
  const sub = ctx.positional[0]
  if (sub === 'list') {
    await listCategories(ctx)
    return
  }
  if (sub === 'get') {
    await getCategory(ctx)
    return
  }
  if (sub === 'create') {
    await createCategory(ctx)
    return
  }
  if (sub === 'update') {
    await updateCategory(ctx)
    return
  }
  if (sub === 'delete') {
    await deleteCategory(ctx)
    return
  }
  throw new Error('用法: yongxu categories list|get|create|update|delete')
}

/** @param {{ flags: Record<string, string | boolean> }} ctx */
async function listCategories(ctx) {
  const config = await loadConfig()
  const data = /** @type {{ items: Record<string, unknown>[], total: number, page: number, pageSize: number }} */ (
    await request(config, '/v1/manuscript-categories', {
      query: {
        q: flagString(ctx.flags, 'q'),
        page: flagInt(ctx.flags, 'page'),
        pageSize: flagInt(ctx.flags, 'page-size') ?? flagInt(ctx.flags, 'pageSize')
      }
    })
  )

  if (flagBool(ctx.flags, 'json')) {
    printJson(data)
    return
  }

  formatCategoriesList(data.items ?? [])
  printListMeta(data)
}

/** @param {{ positional: string[], flags: Record<string, string | boolean> }} ctx */
async function getCategory(ctx) {
  const id = ctx.positional[1]
  if (!id) {
    throw new Error('用法: yongxu categories get <id>')
  }

  const config = await loadConfig()
  const data = await request(config, `/v1/manuscript-categories/${encodeURIComponent(id)}`)

  if (flagBool(ctx.flags, 'json')) {
    printJson(data)
    return
  }

  printKeyValue(/** @type {Record<string, unknown>} */ (data))
}

/** @param {{ flags: Record<string, string | boolean> }} ctx */
async function createCategory(ctx) {
  const name = flagString(ctx.flags, 'name')
  if (!name?.trim()) {
    throw new Error(
      '用法: yongxu categories create --name <name> [--description <text>] [--color <color>] [--sort <n>] [--json]'
    )
  }

  /** @type {Record<string, unknown>} */
  const body = { name: name.trim() }
  const description = flagString(ctx.flags, 'description')
  const color = flagString(ctx.flags, 'color')
  const sort = flagInt(ctx.flags, 'sort')
  if (description !== undefined) body.description = description
  if (color !== undefined) body.color = color
  if (sort !== undefined) body.sort = sort

  const config = await loadConfig()
  const data = await request(config, '/v1/manuscript-categories', { method: 'POST', body })

  if (flagBool(ctx.flags, 'json')) {
    printJson(data)
    return
  }

  printKeyValue(/** @type {Record<string, unknown>} */ (data))
}

/** @param {{ positional: string[], flags: Record<string, string | boolean> }} ctx */
async function updateCategory(ctx) {
  const id = ctx.positional[1]
  if (!id) {
    throw new Error(
      '用法: yongxu categories update <id> [--name <name>] [--description <text>] [--color <color>] [--sort <n>] [--json]'
    )
  }

  /** @type {Record<string, unknown>} */
  const body = {}
  const name = flagString(ctx.flags, 'name')
  const description = flagString(ctx.flags, 'description')
  const color = flagString(ctx.flags, 'color')
  const sort = flagInt(ctx.flags, 'sort')
  if (name !== undefined) body.name = name
  if (description !== undefined) body.description = description
  if (color !== undefined) body.color = color
  if (sort !== undefined) body.sort = sort
  if (Object.keys(body).length === 0) {
    throw new Error('至少提供一个可更新字段: --name / --description / --color / --sort')
  }

  const config = await loadConfig()
  const data = await request(config, `/v1/manuscript-categories/${encodeURIComponent(id)}`, {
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
async function deleteCategory(ctx) {
  const id = ctx.positional[1]
  if (!id || !flagBool(ctx.flags, 'confirm')) {
    throw new Error('用法: yongxu categories delete <id> --confirm [--json]')
  }

  const config = await loadConfig()
  const data = await request(config, `/v1/manuscript-categories/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    body: { confirm: true }
  })

  if (flagBool(ctx.flags, 'json')) {
    printJson(data)
    return
  }

  printKeyValue(/** @type {Record<string, unknown>} */ (data))
}
