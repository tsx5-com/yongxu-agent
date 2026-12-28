import { request } from '../client.mjs'
import { loadConfig } from '../config.mjs'
import { printJson, printKeyValue } from '../format.mjs'
import { flagBool, flagString } from '../parse-args.mjs'

/**
 * @param {{ positional: string[], flags: Record<string, string | boolean> }} ctx
 */
export async function runPublishedWorks(ctx) {
  const sub = ctx.positional[0]
  if (sub === 'short-link') {
    await shortLink(ctx)
    return
  }
  throw new Error(
    '用法: yongxu published-works short-link --account <id> --work-type video|image_text --export-id <id> [--json]'
  )
}

/** @param {{ flags: Record<string, string | boolean> }} ctx */
async function shortLink(ctx) {
  const accountId = flagString(ctx.flags, 'account')
  const workType = flagString(ctx.flags, 'work-type')
  const exportId = flagString(ctx.flags, 'export-id')
  if (!accountId || !workType || !exportId) {
    throw new Error(
      '用法: yongxu published-works short-link --account <id> --work-type video|image_text --export-id <id> [--json]'
    )
  }
  if (workType !== 'video' && workType !== 'image_text') {
    throw new Error('--work-type 须为 video 或 image_text')
  }

  const config = await loadConfig()
  const data = await request(config, '/v1/published-works/short-link', {
    query: { accountId, workType, exportId }
  })

  if (flagBool(ctx.flags, 'json')) {
    printJson(data)
    return
  }

  printKeyValue(/** @type {Record<string, unknown>} */ (data))
}
