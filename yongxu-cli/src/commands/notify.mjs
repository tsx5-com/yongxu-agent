import { request } from '../client.mjs'
import { loadConfig } from '../config.mjs'
import { printJson, printKeyValue } from '../format.mjs'
import { flagBool } from '../parse-args.mjs'

/**
 * @param {{ positional: string[], flags: Record<string, string | boolean> }} ctx
 */
export async function runNotify(ctx) {
  const sub = ctx.positional[0]
  if (sub === 'summary') {
    await notifySummary(ctx)
    return
  }
  throw new Error('用法: yongxu notify summary [--json]')
}

/** @param {{ flags: Record<string, string | boolean> }} ctx */
async function notifySummary(ctx) {
  const config = await loadConfig()
  const data = await request(config, '/v1/notify/summary')

  if (flagBool(ctx.flags, 'json')) {
    printJson(data)
    return
  }

  printKeyValue(/** @type {Record<string, unknown>} */ (data))
}
