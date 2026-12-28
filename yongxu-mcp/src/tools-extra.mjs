import { YongxuMcpError, request } from './client.mjs'

/** @param {Record<string, unknown>} args @param {string} key */
function requireString(args, key) {
  const value = args[key]
  if (typeof value !== 'string' || !value.trim()) throw new YongxuMcpError(`${key} 必填`)
  return value.trim()
}

/** @param {unknown} value @param {string} key */
function requireIds(value, key) {
  if (!Array.isArray(value) || value.length === 0 || !value.every((item) => typeof item === 'string')) {
    throw new YongxuMcpError(`${key} 须为非空字符串数组`)
  }
  return value
}

function confirm(args) {
  if (args.confirm !== true) throw new YongxuMcpError('删除须 confirm: true')
}

const obj = (properties) => ({
  type: 'object',
  properties,
  additionalProperties: false
})

export const EXTRA_TOOLS = [
  tool('yongxu_bulk_set_manuscript_descriptions', '批量设置图文描述', obj({
    ids: { type: 'array', items: { type: 'string' } },
    description: { type: 'string' }
  })),
  tool('yongxu_delete_saved_unassigned_manuscripts', '清除已存稿且未分配的图文', obj({ confirm: { type: 'boolean' } })),
  tool('yongxu_delete_completed_draft_tasks', '清除已完成的图文存稿任务', obj({ confirm: { type: 'boolean' } })),
  tool('yongxu_update_publish_schedule', '修改图文定时发表时间，scheduleAt 为东八区 YYYY-MM-DDTHH:mm', obj({
    id: { type: 'string' },
    scheduleAt: { type: 'string' }
  })),
  tool('yongxu_delete_completed_publish_tasks', '清除已发表的图文发表任务', obj({ confirm: { type: 'boolean' } })),
  tool('yongxu_list_videos', '列出视频素材', obj({
    q: { type: 'string' },
    categoryId: { type: 'string' },
    page: { type: 'integer' },
    pageSize: { type: 'integer' }
  })),
  tool('yongxu_get_video', '获取单个视频', obj({ id: { type: 'string' } })),
  tool('yongxu_patch_video', '修改视频短标题、描述或分类', obj({
    id: { type: 'string' },
    shortTitle: { type: 'string' },
    description: { type: 'string' },
    categoryId: { type: 'string' }
  })),
  tool('yongxu_delete_video', '删除视频', obj({
    id: { type: 'string' },
    confirm: { type: 'boolean' },
    deleteLocalFile: { type: 'boolean' }
  })),
  tool('yongxu_bulk_delete_videos', '批量删除视频', obj({
    ids: { type: 'array', items: { type: 'string' } },
    deleteLocalFile: { type: 'boolean' }
  })),
  tool('yongxu_bulk_set_video_category', '批量设置视频分类', obj({
    ids: { type: 'array', items: { type: 'string' } },
    categoryId: { type: 'string' }
  })),
  tool('yongxu_bulk_set_video_descriptions', '批量设置视频描述', obj({
    ids: { type: 'array', items: { type: 'string' } },
    description: { type: 'string' }
  })),
  tool('yongxu_bulk_clear_video_descriptions', '批量清空视频描述', obj({
    ids: { type: 'array', items: { type: 'string' } }
  })),
  tool('yongxu_delete_saved_unassigned_videos', '清除已存稿且未分配的视频', obj({
    confirm: { type: 'boolean' },
    deleteLocalFile: { type: 'boolean' }
  })),
  tool('yongxu_list_video_categories', '列出视频分类', obj({ q: { type: 'string' }, page: { type: 'integer' }, pageSize: { type: 'integer' } })),
  tool('yongxu_get_video_category', '获取视频分类', obj({ id: { type: 'string' } })),
  tool('yongxu_create_video_category', '新建视频分类', obj({
    name: { type: 'string' },
    description: { type: 'string' },
    color: { type: 'string' }
  })),
  tool('yongxu_update_video_category', '修改视频分类', obj({
    id: { type: 'string' },
    name: { type: 'string' },
    description: { type: 'string' },
    color: { type: 'string' }
  })),
  tool('yongxu_delete_video_category', '删除视频分类', obj({ id: { type: 'string' }, confirm: { type: 'boolean' } })),
  tool('yongxu_list_video_tasks', '列出视频存稿或发表任务。taskKind 为 draft 或 publish', obj({
    q: { type: 'string' },
    status: { type: 'string' },
    taskKind: { type: 'string' },
    page: { type: 'integer' },
    pageSize: { type: 'integer' }
  })),
  tool('yongxu_get_video_task', '获取视频任务', obj({ id: { type: 'string' } })),
  tool('yongxu_create_video_task', '创建视频存稿。options.markTag 为话题标签', obj({
    accountId: { type: 'string' },
    videoIds: { type: 'array', items: { type: 'string' } },
    autoClearAfterSave: { type: 'boolean' },
    options: { type: 'object' },
    start: { type: 'boolean' }
  })),
  tool('yongxu_start_video_task', '执行视频任务', obj({ id: { type: 'string' } })),
  tool('yongxu_cancel_video_task', '取消视频任务', obj({ id: { type: 'string' } })),
  tool('yongxu_delete_video_task', '删除视频任务', obj({ id: { type: 'string' }, confirm: { type: 'boolean' } })),
  tool('yongxu_create_video_publish_from_draft', '从已完成视频存稿创建发表。platform=平台定时；local=本地定时发表及评论（须 followComment）', obj({
    draftTaskId: { type: 'string' },
    scheduleAt: { type: 'string' },
    scheduleMode: { type: 'string', enum: ['platform', 'local'] },
    followComment: { type: 'string' },
    pinFollowComment: { type: 'boolean' },
    start: { type: 'boolean' }
  })),
  tool('yongxu_update_video_schedule', '修改视频定时发表时间', obj({
    id: { type: 'string' },
    scheduleAt: { type: 'string' }
  })),
  tool('yongxu_delete_completed_video_tasks', '清除已完成的视频存稿或已发表任务', obj({
    taskKind: { type: 'string', enum: ['draft', 'publish'] },
    confirm: { type: 'boolean' }
  })),
  tool('yongxu_get_video_running_summary', '视频存稿/发表运行聚合态', obj({})),
  tool('yongxu_list_comment_tasks', '列出评论任务。source 为 after_publish 或 video_after_publish', obj({
    q: { type: 'string' },
    source: { type: 'string' },
    page: { type: 'integer' },
    pageSize: { type: 'integer' }
  })),
  tool('yongxu_get_comment_task', '获取评论任务', obj({ id: { type: 'string' } })),
  tool('yongxu_create_comment_task', '对已发表作品创建评论并开始执行', obj({
    content: { type: 'string' },
    source: { type: 'string' },
    pinComment: { type: 'boolean' },
    items: { type: 'array', items: { type: 'object' } }
  })),
  tool('yongxu_start_comment_task', '执行评论任务', obj({ id: { type: 'string' } })),
  tool('yongxu_start_failed_comment_task', '重试评论任务中的失败项', obj({ id: { type: 'string' } })),
  tool('yongxu_start_comment_tasks_batch', '批量执行评论任务', obj({ ids: { type: 'array', items: { type: 'string' } } })),
  tool('yongxu_delete_comment_task', '删除评论任务', obj({ id: { type: 'string' }, confirm: { type: 'boolean' } })),
  tool('yongxu_delete_comment_tasks_batch', '批量删除评论任务', obj({
    ids: { type: 'array', items: { type: 'string' } },
    confirm: { type: 'boolean' }
  })),
  tool('yongxu_delete_successful_comment_tasks', '清除已评论成功的任务', obj({
    confirm: { type: 'boolean' },
    source: { type: 'string' }
  })),
  tool(
    'yongxu_published_work_short_link',
    '按账号+作品类型+exportId 查询已发表作品短链；有 short_url 缓存不重拉',
    obj({
      accountId: { type: 'string' },
      workType: { type: 'string', enum: ['video', 'image_text'] },
      exportId: { type: 'string' }
    })
  ),
  tool(
    'yongxu_publish_task_short_links',
    '批量查询图文发表任务已发表明细短链；有 short_url 缓存不重拉',
    obj({ taskId: { type: 'string' } })
  ),
  tool(
    'yongxu_video_task_short_links',
    '批量查询视频发表任务已发表明细短链（别名，走 video-tasks 路径）；有 short_url 缓存不重拉',
    obj({ taskId: { type: 'string' } })
  )
]

/** @param {string} name @param {string} description @param {object} inputSchema */
function tool(name, description, inputSchema) {
  return { name, description, inputSchema }
}

/**
 * @param {import('./config.mjs').YongxuConfig} config
 * @param {string} name
 * @param {Record<string, unknown>} args
 */
export async function dispatchExtraTool(config, name, args) {
  switch (name) {
    case 'yongxu_bulk_set_manuscript_descriptions':
      return request(config, '/v1/manuscripts/bulk-set-descriptions', {
        method: 'POST',
        body: { ids: requireIds(args.ids, 'ids'), description: requireString(args, 'description') }
      })
    case 'yongxu_delete_saved_unassigned_manuscripts':
      confirm(args)
      return request(config, '/v1/manuscripts/delete-saved-unassigned', { method: 'POST', body: { confirm: true } })
    case 'yongxu_delete_completed_draft_tasks':
      confirm(args)
      return request(config, '/v1/batch-draft-tasks/delete-completed', {
        method: 'POST',
        body: { taskKind: 'draft', confirm: true }
      })
    case 'yongxu_update_publish_schedule':
      return request(config, `/v1/publish-tasks/${encodeURIComponent(requireString(args, 'id'))}/schedule`, {
        method: 'POST',
        body: { scheduleAt: requireString(args, 'scheduleAt') }
      })
    case 'yongxu_delete_completed_publish_tasks':
      confirm(args)
      return request(config, '/v1/publish-tasks/delete-completed', {
        method: 'POST',
        body: { taskKind: 'publish', confirm: true }
      })
    case 'yongxu_list_videos':
      return request(config, '/v1/videos', { query: args })
    case 'yongxu_get_video':
      return request(config, `/v1/videos/${encodeURIComponent(requireString(args, 'id'))}`)
    case 'yongxu_patch_video':
      return request(config, `/v1/videos/${encodeURIComponent(requireString(args, 'id'))}`, {
        method: 'PATCH',
        body: args
      })
    case 'yongxu_delete_video':
      confirm(args)
      return request(config, `/v1/videos/${encodeURIComponent(requireString(args, 'id'))}`, {
        method: 'DELETE',
        body: { confirm: true, deleteLocalFile: args.deleteLocalFile === true }
      })
    case 'yongxu_bulk_delete_videos':
      return request(config, '/v1/videos/bulk-delete', {
        method: 'POST',
        body: { ids: requireIds(args.ids, 'ids'), deleteLocalFile: args.deleteLocalFile === true }
      })
    case 'yongxu_bulk_set_video_category':
      return request(config, '/v1/videos/bulk-set-category', {
        method: 'POST',
        body: { ids: requireIds(args.ids, 'ids'), categoryId: args.categoryId ?? null }
      })
    case 'yongxu_bulk_set_video_descriptions':
      return request(config, '/v1/videos/bulk-set-descriptions', {
        method: 'POST',
        body: { ids: requireIds(args.ids, 'ids'), description: requireString(args, 'description') }
      })
    case 'yongxu_bulk_clear_video_descriptions':
      return request(config, '/v1/videos/bulk-clear-descriptions', {
        method: 'POST',
        body: { ids: requireIds(args.ids, 'ids') }
      })
    case 'yongxu_delete_saved_unassigned_videos':
      confirm(args)
      return request(config, '/v1/videos/delete-saved-unassigned', {
        method: 'POST',
        body: { confirm: true, deleteLocalFile: args.deleteLocalFile === true }
      })
    case 'yongxu_list_video_categories':
      return request(config, '/v1/video-categories', { query: args })
    case 'yongxu_get_video_category':
      return request(config, `/v1/video-categories/${encodeURIComponent(requireString(args, 'id'))}`)
    case 'yongxu_create_video_category':
      return request(config, '/v1/video-categories', { method: 'POST', body: args })
    case 'yongxu_update_video_category':
      return request(config, `/v1/video-categories/${encodeURIComponent(requireString(args, 'id'))}`, {
        method: 'PATCH',
        body: args
      })
    case 'yongxu_delete_video_category':
      confirm(args)
      return request(config, `/v1/video-categories/${encodeURIComponent(requireString(args, 'id'))}`, {
        method: 'DELETE',
        body: { confirm: true }
      })
    case 'yongxu_list_video_tasks':
      return request(config, '/v1/video-tasks', { query: args })
    case 'yongxu_get_video_task':
      return request(config, `/v1/video-tasks/${encodeURIComponent(requireString(args, 'id'))}`)
    case 'yongxu_create_video_task':
      return request(config, '/v1/video-tasks', { method: 'POST', body: args })
    case 'yongxu_start_video_task':
      return request(config, `/v1/video-tasks/${encodeURIComponent(requireString(args, 'id'))}/start`, {
        method: 'POST',
        body: {}
      })
    case 'yongxu_cancel_video_task':
      return request(config, `/v1/video-tasks/${encodeURIComponent(requireString(args, 'id'))}/cancel`, {
        method: 'POST',
        body: {}
      })
    case 'yongxu_delete_video_task':
      confirm(args)
      return request(config, `/v1/video-tasks/${encodeURIComponent(requireString(args, 'id'))}`, {
        method: 'DELETE',
        body: { confirm: true }
      })
    case 'yongxu_create_video_publish_from_draft':
      return request(config, '/v1/video-tasks/from-draft', { method: 'POST', body: args })
    case 'yongxu_update_video_schedule':
      return request(config, `/v1/video-tasks/${encodeURIComponent(requireString(args, 'id'))}/schedule`, {
        method: 'POST',
        body: { scheduleAt: requireString(args, 'scheduleAt') }
      })
    case 'yongxu_delete_completed_video_tasks':
      confirm(args)
      return request(config, '/v1/video-tasks/delete-completed', { method: 'POST', body: args })
    case 'yongxu_get_video_running_summary':
      return request(config, '/v1/video-tasks/running-summary')
    case 'yongxu_list_comment_tasks':
      return request(config, '/v1/comment-tasks', { query: args })
    case 'yongxu_get_comment_task':
      return request(config, `/v1/comment-tasks/${encodeURIComponent(requireString(args, 'id'))}`)
    case 'yongxu_create_comment_task':
      return request(config, '/v1/comment-tasks', { method: 'POST', body: args })
    case 'yongxu_start_comment_task':
      return request(config, `/v1/comment-tasks/${encodeURIComponent(requireString(args, 'id'))}/start`, {
        method: 'POST',
        body: {}
      })
    case 'yongxu_start_failed_comment_task':
      return request(config, `/v1/comment-tasks/${encodeURIComponent(requireString(args, 'id'))}/start-failed`, {
        method: 'POST',
        body: {}
      })
    case 'yongxu_start_comment_tasks_batch':
      return request(config, '/v1/comment-tasks/start-batch', {
        method: 'POST',
        body: { ids: requireIds(args.ids, 'ids') }
      })
    case 'yongxu_delete_comment_task':
      confirm(args)
      return request(config, `/v1/comment-tasks/${encodeURIComponent(requireString(args, 'id'))}`, {
        method: 'DELETE',
        body: { confirm: true }
      })
    case 'yongxu_delete_comment_tasks_batch':
      confirm(args)
      return request(config, '/v1/comment-tasks/delete-batch', {
        method: 'POST',
        body: { ids: requireIds(args.ids, 'ids'), confirm: true }
      })
    case 'yongxu_delete_successful_comment_tasks':
      confirm(args)
      return request(config, '/v1/comment-tasks/delete-success', { method: 'POST', body: args })
    case 'yongxu_published_work_short_link': {
      const workType = requireString(args, 'workType')
      if (workType !== 'video' && workType !== 'image_text') {
        throw new YongxuMcpError('workType 须为 video 或 image_text')
      }
      return request(config, '/v1/published-works/short-link', {
        query: {
          accountId: requireString(args, 'accountId'),
          workType,
          exportId: requireString(args, 'exportId')
        }
      })
    }
    case 'yongxu_publish_task_short_links':
      return request(
        config,
        `/v1/publish-tasks/${encodeURIComponent(requireString(args, 'taskId'))}/short-links`
      )
    case 'yongxu_video_task_short_links':
      return request(
        config,
        `/v1/video-tasks/${encodeURIComponent(requireString(args, 'taskId'))}/short-links`
      )
    default:
      throw new YongxuMcpError(`未知工具: ${name}`, { code: 'UNKNOWN_TOOL' })
  }
}
