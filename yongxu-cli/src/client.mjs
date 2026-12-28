// Fail before a request when the installed application cannot honor an option.
function validateRequest(url,method,body){
  if(url.origin!=='http://127.0.0.1:14320'||url.username||url.password)throw Error('仅支持本机工作台')
  for(const name of ['assigned','saved','cover','contentType','completed','remark']){
    if(url.searchParams.get(name))throw Error('该筛选条件请在工作台选择')
  }
  const quick=url.searchParams.get('quickFilter')
  if(quick&&!['mainOnline','mainOffline','all'].includes(quick))throw Error('此状态筛选请在工作台选择')
  if(['tagId','groupId'].some(key=>url.searchParams.get(key)?.includes(',')))throw Error('请选择单个分组或标签')
  if(!body)return
  if(body.deleteLocalFile||body.options?.deleteLocalVideoOnClear)throw Error('本机工具保留本地源文件')
  if(method==='POST'&&['/v1/video-tasks','/v1/batch-draft-tasks'].includes(url.pathname)){
    const keys=['accountId','videoIds','manuscriptIds','start','taskKind','contentMode','options','autoClearAfterSave',
      'noteEmptyDescriptionEnabled','imageDedupEnabled']
    if(Object.keys(body).some(k=>!keys.includes(k))||body.taskKind&&body.taskKind!=='draft'||
      Object.keys(body.options||{}).some(k=>!['originalDeclaration','markTag','bgm'].includes(k)))
      throw Error('请在工作台核对扩展发表选项')
  }
}

import { EXIT_AUTH, EXIT_BUSINESS, EXIT_CONNECTION, mapBridgeErrorToExitCode } from './exit-codes.mjs'

export class YongxuCliError extends Error {
  /**
   * @param {string} message
   * @param {{ code?: string, exitCode?: number, cause?: unknown }} [options]
   */
  constructor(message, options = {}) {
    super(message)
    this.name = 'YongxuCliError'
    this.code = options.code
    this.exitCode = options.exitCode ?? EXIT_BUSINESS
    if (options.cause !== undefined) {
      this.cause = options.cause
    }
  }
}

/**
 * @typedef {object} YongxuConfig
 * @property {string} baseUrl
 * @property {string} apiKey
 */

/**
 * @param {string} baseUrl
 * @param {string} path
 * @param {Record<string, string | number | undefined>} [query]
 */
function buildUrl(baseUrl, path, query) {
  const url = new URL(path, baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`)
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== '') {
        url.searchParams.set(key, String(value))
      }
    }
  }
  return url
}

/**
 * @param {YongxuConfig} config
 * @param {string} path
 * @param {{ query?: Record<string, string | number | undefined>, auth?: boolean, method?: string, body?: Record<string, unknown> }} [options]
 */
export async function request(config, path, options = {}) {
  const method = options.method ?? 'GET'
  const auth = options.auth !== false
  const url = buildUrl(config.baseUrl, path, options.query)
  validateRequest(url,method,options.body)
  const headers = { Accept: 'application/json' }

  if (auth) {
    if (!config.apiKey) {
      throw new YongxuCliError('未配置 API Key，请先运行: yongxu auth set-key', {
        code: 'MISSING_API_KEY',
        exitCode: EXIT_AUTH
      })
    }
    headers.Authorization = `Bearer ${config.apiKey}`
  }

  /** @type {RequestInit} */
  const init = { method, headers }
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json'
    init.body = JSON.stringify(options.body)
  }

  let response
  try {
    response = await fetch(url, {...init,redirect:'error',signal:AbortSignal.timeout(60000)})
  } catch (error) {
    throw new YongxuCliError(
      `无法连接 Agent Bridge（${config.baseUrl}）。请确认永续已启动且已在设置中启用 Bridge。`,
      { code: 'CONNECTION_FAILED', exitCode: EXIT_CONNECTION, cause: error }
    )
  }

  let body
  try {
    body = await response.json()
  } catch (error) {
    throw new YongxuCliError(`Bridge 返回非 JSON 响应（HTTP ${response.status}）`, {
      code: 'INVALID_RESPONSE',
      exitCode: EXIT_CONNECTION,
      cause: error
    })
  }

  if (body && typeof body === 'object' && body.ok === true) {
    return body.data
  }

  const bridgeCode =
    body && typeof body === 'object' && body.error && typeof body.error.code === 'string'
      ? body.error.code
      : undefined
  const bridgeMessage =
    body && typeof body === 'object' && body.error && typeof body.error.message === 'string'
      ? body.error.message
      : `HTTP ${response.status}`

  throw new YongxuCliError(bridgeMessage, {
    code: bridgeCode,
    exitCode: mapBridgeErrorToExitCode(bridgeCode)
  })
}

/** @param {YongxuConfig} config */
export async function getHealth(config) {
  return request(config, '/health', { auth: false })
}

/** @param {YongxuConfig} config */
export async function getStatus(config) {
  return request(config, '/v1/status')
}
