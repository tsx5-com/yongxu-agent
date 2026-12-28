import { createInterface } from 'node:readline/promises'
import { stdin as input, stdout as output } from 'node:process'

import { getHealth, getStatus } from '../client.mjs'
import { DEFAULT_BASE_URL, loadConfig, saveConfig } from '../config.mjs'
import { formatAuthStatus, printJson } from '../format.mjs'
import { flagBool } from '../parse-args.mjs'

/**
 * @param {{ flags: Record<string, string | boolean> }} ctx
 */
export async function runAuthSetKey(ctx) {
  if(ctx.flags['base-url']||ctx.flags.baseUrl)throw Error('仅支持本机工作台')
  const baseUrl=DEFAULT_BASE_URL
  output.write('请输入本机 API Key（隐藏输入）\n')
  const {Writable}=await import('node:stream')
  const hidden=new Writable({write(_chunk,_encoding,done){done()}})
  const rl=createInterface({input,output:hidden,terminal:!!input.isTTY,historySize:0})
  let apiKey = ''
  try {
    apiKey = (await rl.question('')).trim()
  } finally {
    rl.close()
  }

  if (!apiKey) {
    throw new Error('API Key 不能为空')
  }

  await saveConfig({ baseUrl, apiKey })
  process.stdout.write(`已保存配置: ${baseUrl}\n`)
}

/**
 * @param {{ flags: Record<string, string | boolean> }} ctx
 */
export async function runAuthStatus(ctx) {
  const config = await loadConfig()
  const health = await getHealth(config)
  const status = await getStatus(config)

  if (flagBool(ctx.flags, 'json')) {
    printJson({ health, status, config: { baseUrl: config.baseUrl, hasApiKey: Boolean(config.apiKey) } })
    return
  }

  formatAuthStatus(health, status)
  process.stdout.write(`配置地址: ${config.baseUrl}\n`)
  process.stdout.write(`API Key: ${config.apiKey ? '已配置' : '未配置'}\n`)
}
