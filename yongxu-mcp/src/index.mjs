#!/usr/bin/env node
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { loadConfig } from './config.mjs'
import { YongxuMcpError, request } from './client.mjs'
import { dispatchExtraTool, EXTRA_TOOLS } from './tools-extra.mjs'

const PROTOCOL_VERSION = '2024-11-05'
const SERVER_NAME = 'yongxu-mcp'
// 版本只在 package.json 里维护一份：这里曾是硬编码字面量，bump 时漏改过，
// 冒烟测试红了四个版本没人发现。同步读，别拖慢 stdio 启动。
const SERVER_VERSION = JSON.parse(
  readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../package.json'), 'utf8')
).version

const TOOLS = [
  {
    name: 'yongxu_status',
    description: '查询 Agent Bridge 与登录状态',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false }
  },
  {
    name: 'yongxu_list_accounts',
    description: "列出视频号账号（不含 cookie；统计/未读字段须 include='stats' 或 'unread'）",
    inputSchema: {
      type: 'object',
      properties: {
        groupId: { type: 'string', description: '分组 ID 筛选' },
        tagId: { type: 'string', description: '标签 ID 筛选' },
        q: { type: 'string', description: '搜索关键词' },
        type: {
          type: 'string',
          enum: ['all', 'finder'],
          description:
            '账号类型。永续只有视频号，all 与 finder 等价；省略即全部。不要传 official / cn / global / mini_program，Bridge 会返回 Invalid type'
        },
        quickFilter: {
          type: 'string',
          enum: [
            'all',
            'mainOnline',
            'mainOffline',
            'renewedToday',
            'notRenewedToday',
            'needsAttention',
            'withIp',
            'direct'
          ],
          description:
            '快捷筛选。在线/离线只认视频号；renewedToday / notRenewedToday 按距上次延续是否不足 8 小时；旧值 online / offline / creator* 仍按视频号在线解释'
        },
        remark: { type: 'string', description: '备注筛选' },
        include: {
          type: 'string',
          description:
            "传 'stats' 附带统计字段；传 'unread' 附带未读字段；可逗号组合如 stats,unread"
        },
        page: { type: 'integer', minimum: 1, description: '页码' },
        pageSize: { type: 'integer', minimum: 1, description: '每页条数' }
      },
      additionalProperties: false
    }
  },
  {
    name: 'yongxu_get_account',
    description: '获取单个视频号账号详情',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: '账号 ID' },
        include: { type: 'string', description: "传 'stats' / 'unread' 或 stats,unread" }
      },
      required: ['id'],
      additionalProperties: false
    }
  },
  {
    name: 'yongxu_list_manuscripts',
    description: '列出稿件',
    inputSchema: {
      type: 'object',
      properties: {
        q: { type: 'string', description: '搜索关键词' },
        categoryId: { type: 'string', description: '分类 ID 筛选' },
        assigned: { type: 'string', description: '是否已分配筛选' },
        saved: { type: 'string', description: '是否已存稿筛选' },
        cover: { type: 'string', description: '封面筛选' },
        page: { type: 'integer', minimum: 1, description: '页码' },
        pageSize: { type: 'integer', minimum: 1, description: '每页条数' }
      },
      additionalProperties: false
    }
  },
  {
    name: 'yongxu_get_manuscript',
    description: '获取单个稿件详情',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: '稿件 ID' },
        include: { type: 'string', description: '附加字段，如 content' }
      },
      required: ['id'],
      additionalProperties: false
    }
  },
  {
    name: 'yongxu_list_draft_tasks',
    description: '列出存稿任务',
    inputSchema: {
      type: 'object',
      properties: {
        q: { type: 'string', description: '搜索关键词' },
        status: { type: 'string', description: '任务状态筛选' },
        contentType: { type: 'string', description: '内容类型筛选' },
        completed: { type: 'string', description: '是否已完成筛选' },
        page: { type: 'integer', minimum: 1, description: '页码' },
        pageSize: { type: 'integer', minimum: 1, description: '每页条数' }
      },
      additionalProperties: false
    }
  },
  {
    name: 'yongxu_get_draft_task',
    description: '获取单个存稿任务详情',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: '存稿任务 ID' }
      },
      required: ['id'],
      additionalProperties: false
    }
  },
  {
    name: 'yongxu_list_publish_tasks',
    description: '列出发表任务',
    inputSchema: {
      type: 'object',
      properties: {
        q: { type: 'string', description: '搜索关键词' },
        status: { type: 'string', description: '任务状态筛选' },
        page: { type: 'integer', minimum: 1, description: '页码' },
        pageSize: { type: 'integer', minimum: 1, description: '每页条数' }
      },
      additionalProperties: false
    }
  },
  {
    name: 'yongxu_get_publish_task',
    description: '获取单个发表任务详情',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: '发表任务 ID' }
      },
      required: ['id'],
      additionalProperties: false
    }
  },
  {
    name: 'yongxu_list_groups',
    description: '列出分组',
    inputSchema: {
      type: 'object',
      properties: {
        q: { type: 'string', description: '搜索关键词' },
        page: { type: 'integer', minimum: 1, description: '页码' },
        pageSize: { type: 'integer', minimum: 1, description: '每页条数' }
      },
      additionalProperties: false
    }
  },
  {
    name: 'yongxu_get_group',
    description: '获取单个分组详情',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: '分组 ID' }
      },
      required: ['id'],
      additionalProperties: false
    }
  },
  {
    name: 'yongxu_list_tags',
    description: '列出标签',
    inputSchema: {
      type: 'object',
      properties: {
        q: { type: 'string', description: '搜索关键词' },
        page: { type: 'integer', minimum: 1, description: '页码' },
        pageSize: { type: 'integer', minimum: 1, description: '每页条数' }
      },
      additionalProperties: false
    }
  },
  {
    name: 'yongxu_get_tag',
    description: '获取单个标签详情',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: '标签 ID' }
      },
      required: ['id'],
      additionalProperties: false
    }
  },
  {
    name: 'yongxu_list_ip_proxies',
    description: '列出 IP 代理',
    inputSchema: {
      type: 'object',
      properties: {
        q: { type: 'string', description: '搜索关键词' },
        status: { type: 'string', description: '状态筛选' },
        groupId: { type: 'string', description: '分组 ID 筛选' },
        page: { type: 'integer', minimum: 1, description: '页码' },
        pageSize: { type: 'integer', minimum: 1, description: '每页条数' }
      },
      additionalProperties: false
    }
  },
  {
    name: 'yongxu_get_ip_proxy',
    description: '获取单个 IP 代理详情',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: 'IP 代理 ID' }
      },
      required: ['id'],
      additionalProperties: false
    }
  },
  {
    name: 'yongxu_list_categories',
    description: '列出稿件分类',
    inputSchema: {
      type: 'object',
      properties: {
        q: { type: 'string', description: '搜索关键词' },
        page: { type: 'integer', minimum: 1, description: '页码' },
        pageSize: { type: 'integer', minimum: 1, description: '每页条数' }
      },
      additionalProperties: false
    }
  },
  {
    name: 'yongxu_get_category',
    description: '获取单个稿件分类详情',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: '分类 ID' }
      },
      required: ['id'],
      additionalProperties: false
    }
  },
  {
    name: 'yongxu_list_employees',
    description: '列出员工',
    inputSchema: {
      type: 'object',
      properties: {
        q: { type: 'string', description: '搜索关键词' },
        page: { type: 'integer', minimum: 1, description: '页码' },
        pageSize: { type: 'integer', minimum: 1, description: '每页条数' }
      },
      additionalProperties: false
    }
  },
  {
    name: 'yongxu_get_employee',
    description: '获取单个员工详情',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: '员工 ID' }
      },
      required: ['id'],
      additionalProperties: false
    }
  },
  {
    name: 'yongxu_patch_account',
    description: '更新账号号主或备注（owner / remark1 / remark2，至少一项）',
    inputSchema: {
      type: 'object',
      properties: {
        accountId: { type: 'string', description: '账号 ID' },
        owner: { type: 'string', description: '号主' },
        remark1: { type: 'string', description: '备注 1' },
        remark2: { type: 'string', description: '备注 2' }
      },
      required: ['accountId'],
      additionalProperties: false
    }
  },
  {
    name: 'yongxu_move_account_group',
    description: '移动账号到指定分组（groupId 可为 "ungrouped" 表示移出分组）',
    inputSchema: {
      type: 'object',
      properties: {
        accountId: { type: 'string', description: '账号 ID' },
        groupId: { type: 'string', description: '目标分组 ID，或 "ungrouped"' }
      },
      required: ['accountId', 'groupId'],
      additionalProperties: false
    }
  },
  {
    name: 'yongxu_set_account_tags',
    description: '设置账号标签（全量替换 tagIds，空数组清空）',
    inputSchema: {
      type: 'object',
      properties: {
        accountId: { type: 'string', description: '账号 ID' },
        tagIds: {
          type: 'array',
          items: { type: 'string' },
          description: '标签 ID 列表'
        }
      },
      required: ['accountId', 'tagIds'],
      additionalProperties: false
    }
  },
  {
    name: 'yongxu_create_group',
    description: '创建分组',
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string', description: '分组名称' },
        description: { type: 'string', description: '分组描述' },
        color: { type: 'string', description: '颜色' },
        sort: { type: 'number', description: '排序值' }
      },
      required: ['name'],
      additionalProperties: false
    }
  },
  {
    name: 'yongxu_update_group',
    description: '更新分组',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: '分组 ID' },
        name: { type: 'string', description: '分组名称' },
        description: { type: ['string', 'null'], description: '分组描述，null 清空' },
        color: { type: 'string', description: '颜色' },
        sort: { type: 'number', description: '排序值' }
      },
      required: ['id'],
      additionalProperties: false
    }
  },
  {
    name: 'yongxu_delete_group',
    description: '删除分组（须 confirm=true）',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: '分组 ID' },
        confirm: { type: 'boolean', description: '须为 true 才执行删除' }
      },
      required: ['id', 'confirm'],
      additionalProperties: false
    }
  },
  {
    name: 'yongxu_create_tag',
    description: '创建标签',
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string', description: '标签名称' },
        color: { type: 'string', description: '颜色' },
        sort: { type: 'number', description: '排序值' }
      },
      required: ['name'],
      additionalProperties: false
    }
  },
  {
    name: 'yongxu_update_tag',
    description: '更新标签',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: '标签 ID' },
        name: { type: 'string', description: '标签名称' },
        color: { type: 'string', description: '颜色' },
        sort: { type: 'number', description: '排序值' }
      },
      required: ['id'],
      additionalProperties: false
    }
  },
  {
    name: 'yongxu_delete_tag',
    description: '删除标签（须 confirm=true）',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: '标签 ID' },
        confirm: { type: 'boolean', description: '须为 true 才执行删除' }
      },
      required: ['id', 'confirm'],
      additionalProperties: false
    }
  },
  {
    name: 'yongxu_move_ip_proxies',
    description: '批量移动 IP 代理到分组（groupId 可为 null 或 "ungrouped"）',
    inputSchema: {
      type: 'object',
      properties: {
        ids: {
          type: 'array',
          items: { type: 'string' },
          description: '代理 ID 列表'
        },
        groupId: { type: ['string', 'null'], description: '目标分组 ID' }
      },
      required: ['ids'],
      additionalProperties: false
    }
  },
  {
    name: 'yongxu_test_ip_proxy',
    description: '检测入库 IP 代理连通性并写回状态',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: '代理 ID' }
      },
      required: ['id'],
      additionalProperties: false
    }
  },
  {
    name: 'yongxu_bind_accounts_proxy',
    description: '批量绑定账号代理（direct / managed）',
    inputSchema: {
      type: 'object',
      properties: {
        accountIds: {
          type: 'array',
          items: { type: 'string' },
          description: '账号 ID 列表'
        },
        payload: {
          type: 'object',
          description:
            'BindAccountProxyPayload。direct: {mode:"direct"}；managed: {mode:"managed",ipProxyId}'
        }
      },
      required: ['accountIds', 'payload'],
      additionalProperties: false
    }
  },
  {
    name: 'yongxu_set_accounts_tags_batch',
    description: '批量为多个账号设标签',
    inputSchema: {
      type: 'object',
      properties: {
        accountIds: { type: 'array', items: { type: 'string' } },
        tagIds: { type: 'array', items: { type: 'string' } },
        mode: { type: 'string', enum: ['add', 'replace'], description: '默认 replace' }
      },
      required: ['accountIds', 'tagIds'],
      additionalProperties: false
    }
  },
  {
    name: 'yongxu_get_notify_summary',
    description: '消息提醒聚合态（侧栏红点/spinner）',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false }
  },
  {
    name: 'yongxu_get_batch_draft_running_summary',
    description: '存稿/发布任务运行中聚合态（侧栏 spinner）',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false }
  },
  {
    name: 'yongxu_patch_manuscript',
    description: '更新稿件 title/description/categoryId',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        title: { type: 'string' },
        description: { type: 'string' },
        categoryId: { type: ['string', 'null'] },
      },
      required: ['id'],
      additionalProperties: false
    }
  },
  {
    name: 'yongxu_delete_manuscript',
    description: '删除单篇稿件（须 confirm）',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        confirm: { type: 'boolean', description: '须 true' }
      },
      required: ['id', 'confirm'],
      additionalProperties: false
    }
  },
  {
    name: 'yongxu_bulk_delete_manuscripts',
    description: '批量删除稿件',
    inputSchema: {
      type: 'object',
      properties: {
        ids: { type: 'array', items: { type: 'string' } }
      },
      required: ['ids'],
      additionalProperties: false
    }
  },
  {
    name: 'yongxu_bulk_set_manuscript_category',
    description: '批量设置稿件分类',
    inputSchema: {
      type: 'object',
      properties: {
        ids: { type: 'array', items: { type: 'string' } },
        categoryId: { type: ['string', 'null'] }
      },
      required: ['ids', 'categoryId'],
      additionalProperties: false
    }
  },
  {
    name: 'yongxu_bulk_clear_manuscript_descriptions',
    description: '批量清空稿件描述',
    inputSchema: {
      type: 'object',
      properties: {
        ids: { type: 'array', items: { type: 'string' } }
      },
      required: ['ids'],
      additionalProperties: false
    }
  },
  {
    name: 'yongxu_create_manuscript_category',
    description: '创建稿件分类',
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string' },
        description: { type: ['string', 'null'] },
        color: { type: 'string' },
        sort: { type: 'number' }
      },
      required: ['name'],
      additionalProperties: false
    }
  },
  {
    name: 'yongxu_update_manuscript_category',
    description: '更新稿件分类',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        name: { type: 'string' },
        description: { type: ['string', 'null'] },
        color: { type: 'string' },
        sort: { type: 'number' }
      },
      required: ['id'],
      additionalProperties: false
    }
  },
  {
    name: 'yongxu_delete_manuscript_category',
    description: '删除稿件分类（须 confirm）',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        confirm: { type: 'boolean', description: '须 true' }
      },
      required: ['id', 'confirm'],
      additionalProperties: false
    }
  },
  {
    name: 'yongxu_create_batch_draft_task',
    description:
      '创建存稿任务（对齐 BatchDraftTaskCreateInput）。作者/原创须用 originalityConfig（禁止顶层 author/isOriginal/copyrightType）。省略 originalityConfig 时默认未声明原创。可选 start 创建后立即启动。',
    inputSchema: {
      type: 'object',
      properties: {
        accountId: { type: 'string', description: '账号 ID' },
        manuscriptIds: {
          type: 'array',
          items: { type: 'string' },
          description: '稿件 ID 列表'
        },
        contentMode: {
          type: 'string',
          description: 'article（默认图文）| note（贴图）'
        },
        mergeMode: {
          type: 'string',
          description: 'merge | separate；贴图强制 separate；省略则按稿件数推导'
        },
        uploadMode: {
          type: 'string',
          description: 'cdn | material；贴图强制 material；图文默认 cdn'
        },
        manuscriptsPerTweet: {
          type: 'number',
          description: '每条推文合并稿件数，1–8'
        },
        imageDedupEnabled: { type: 'boolean', description: '图片去重，默认 false' },
        noteEmptyDescriptionEnabled: { type: 'boolean', description: '图文存稿描述留空，默认 false' },
        autoClearAfterSave: { type: 'boolean', description: '存稿成功后清本地稿，默认 false' },
        options: {
          type: 'object',
          description: '话题标签：{ markTag: { tagType, tagKey?, shootInfo?, repostSource? } }'
        },
        commentConfig: {
          type: 'object',
          description:
            '{ needOpenComment, onlyFansCanComment, onlyFansDaysCanComment, autoElectComment }；省略则默认开留言'
        },
        originalityConfig: {
          type: 'object',
          description:
            '{ declareOriginal, useAccountName, manualAuthor(最多8字), allowFastReprint }；省略=未声明原创。禁止用顶层 author/isOriginal'
        },
        rewardConfig: {
          type: 'object',
          description: '{ enabled }；图文须已声明原创才生效，贴图可直接开；默认 enabled:false'
        },
        claimSourceConfig: {
          type: 'object',
          description:
            '{ claimSourceType: 0–6 }；0无需声明 1AI生成 2官方媒体/网络新闻 3剧情演绎 4个人观点 5健康医疗 6投资观点'
        },
        adConfig: {
          type: 'object',
          description:
            '{ insertAdMode:0|2, openCommentAd, openKeywordAd, categoriesList:string[] }；2=智能插入文中广告'
        },
        followUpPublishSchedule: {
          type: 'object',
          description: '存稿后跟进定时发表：{ dateLabel, hour, minute }；或 null'
        },
        start: { type: 'boolean', description: '创建后立即启动，默认 false' }
      },
      required: ['accountId', 'manuscriptIds'],
      additionalProperties: false
    }
  },
  {
    name: 'yongxu_start_batch_draft_task',
    description: '启动存稿任务',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: '存稿任务 ID' }
      },
      required: ['id'],
      additionalProperties: false
    }
  },
  {
    name: 'yongxu_cancel_batch_draft_task',
    description: '取消存稿任务',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: '存稿任务 ID' }
      },
      required: ['id'],
      additionalProperties: false
    }
  },
  {
    name: 'yongxu_delete_batch_draft_task',
    description: '删除存稿任务（须 confirm=true）',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: '存稿任务 ID' },
        confirm: { type: 'boolean', description: '须为 true 才执行删除' }
      },
      required: ['id', 'confirm'],
      additionalProperties: false
    }
  },
  {
    name: 'yongxu_create_publish_task_from_draft',
    description:
      '从存稿创建发表。平台定时：scheduleAt+scheduleMode=platform+start；本地定时发表及评论：scheduleAt+scheduleMode=local+followComment（勿 start）；立刻发表并评论：followComment+start',
    inputSchema: {
      type: 'object',
      properties: {
        draftTaskId: { type: 'string', description: '存稿任务 ID' },
        scheduleAt: {
          type: 'string',
          description: '定时发表，东八区 YYYY-MM-DDTHH:mm；与 scheduleMode 搭配'
        },
        scheduleMode: {
          type: 'string',
          enum: ['platform', 'local'],
          description:
            'platform=平台定时（默认，须 start）；local=本地定时发表及评论（须 followComment，勿 start，本机到点自动发）'
        },
        followComment: {
          type: 'string',
          description:
            '追评：local 定时必填；立刻发表并评论时不传 scheduleAt、传 followComment 并 start'
        },
        pinFollowComment: { type: 'boolean', description: '评论成功后置顶' },
        start: {
          type: 'boolean',
          description: '创建后立即启动。平台定时/立刻发表建议 true；本地定时勿传'
        }
      },
      required: ['draftTaskId'],
      additionalProperties: false
    }
  },
  {
    name: 'yongxu_start_publish_task',
    description: '启动单条发表任务',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: '发表任务 ID' }
      },
      required: ['id'],
      additionalProperties: false
    }
  },
  {
    name: 'yongxu_start_publish_tasks_batch',
    description: '批量启动发表任务',
    inputSchema: {
      type: 'object',
      properties: {
        ids: {
          type: 'array',
          items: { type: 'string' },
          description: '发表任务 ID 列表'
        }
      },
      required: ['ids'],
      additionalProperties: false
    }
  },
  {
    name: 'yongxu_cancel_publish_task',
    description: '取消发表任务',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: '发表任务 ID' }
      },
      required: ['id'],
      additionalProperties: false
    }
  },
  {
    name: 'yongxu_delete_publish_task',
    description: '删除发表任务（须 confirm=true）',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: '发表任务 ID' },
        confirm: { type: 'boolean', description: '须为 true 才执行删除' }
      },
      required: ['id', 'confirm'],
      additionalProperties: false
    }
  },
  {
    name: 'yongxu_start_all_pending_publish_tasks',
    description: '启动全部可见账号下待执行的发表任务',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false }
  }
]

/**
 * @param {Record<string, unknown>} args
 * @returns {Record<string, string | number | undefined>}
 */
function pickQuery(args, keys) {
  /** @type {Record<string, string | number | undefined>} */
  const query = {}
  for (const key of keys) {
    const value = args[key]
    if (value !== undefined && value !== null && value !== '') {
      query[key] = /** @type {string | number} */ (value)
    }
  }
  return query
}

/**
 * @param {Record<string, unknown>} args
 * @param {string[]} keys
 * @returns {Record<string, unknown>}
 */
function pickBody(args, keys) {
  /** @type {Record<string, unknown>} */
  const body = {}
  for (const key of keys) {
    if (args[key] !== undefined) {
      body[key] = args[key]
    }
  }
  return body
}

/**
 * @param {Record<string, unknown>} args
 * @param {string} key
 * @returns {string}
 */
function requireString(args, key) {
  const value = args[key]
  if (typeof value !== 'string' || !value) {
    throw new YongxuMcpError(`缺少参数 ${key}`)
  }
  return value
}

/**
 * @param {Record<string, unknown>} args
 */
function requireConfirm(args) {
  if (args.confirm !== true) {
    throw new YongxuMcpError('删除须设置 confirm=true')
  }
}

// Only advertise fields handled by this desktop version.
for(const tool of [...TOOLS,...EXTRA_TOOLS]){
  const fields=tool.inputSchema.properties
  delete fields.deleteLocalFile
  if(tool.name.startsWith('yongxu_list_')){
    for(const key of ['assigned','saved','cover','contentType','completed','remark'])delete fields[key]
    if(fields.quickFilter)fields.quickFilter.enum=['all','mainOnline','mainOffline']
  }
  if(tool.name==='yongxu_create_batch_draft_task'){
    for(const key of ['mergeMode','uploadMode','manuscriptsPerTweet','commentConfig','originalityConfig',
      'rewardConfig','claimSourceConfig','adConfig','followUpPublishSchedule'])delete fields[key]
    tool.description='创建图文存稿任务，提交前在当前账号页确认'
  }
  if(['yongxu_create_batch_draft_task','yongxu_create_video_task'].includes(tool.name)){
    fields.options={type:'object',description:'原工作台配置中的 markTag、originalDeclaration 或 bgm'}
  }
}

async function dispatchTool(name, args) {
  const config = await loadConfig()

  switch (name) {
    case 'yongxu_status':
      return request(config, '/v1/status')
    case 'yongxu_list_accounts':
      return request(config, '/v1/accounts', {
        query: pickQuery(args, [
          'groupId',
          'tagId',
          'q',
          'type',
          'quickFilter',
          'remark',
          'include',
          'page',
          'pageSize'
        ])
      })
    case 'yongxu_get_account': {
      const id = args.id
      if (typeof id !== 'string' || !id) {
        throw new YongxuMcpError('缺少参数 id')
      }
      return request(config, `/v1/accounts/${encodeURIComponent(id)}`, {
        query: pickQuery(args, ['include'])
      })
    }
    case 'yongxu_list_manuscripts':
      return request(config, '/v1/manuscripts', {
        query: pickQuery(args, [
          'q',
          'categoryId',
          'assigned',
          'saved',
          'cover',
          'page',
          'pageSize'
        ])
      })
    case 'yongxu_get_manuscript': {
      const id = args.id
      if (typeof id !== 'string' || !id) {
        throw new YongxuMcpError('缺少参数 id')
      }
      const include = typeof args.include === 'string' ? args.include : undefined
      return request(config, `/v1/manuscripts/${encodeURIComponent(id)}`, {
        query: include ? { include } : undefined
      })
    }
    case 'yongxu_list_draft_tasks':
      return request(config, '/v1/batch-draft-tasks', {
        query: pickQuery(args, ['q', 'status', 'contentType', 'completed', 'page', 'pageSize'])
      })
    case 'yongxu_get_draft_task': {
      const id = args.id
      if (typeof id !== 'string' || !id) {
        throw new YongxuMcpError('缺少参数 id')
      }
      return request(config, `/v1/batch-draft-tasks/${encodeURIComponent(id)}`)
    }
    case 'yongxu_list_publish_tasks':
      return request(config, '/v1/publish-tasks', {
        query: pickQuery(args, ['q', 'status', 'page', 'pageSize'])
      })
    case 'yongxu_get_publish_task': {
      const id = args.id
      if (typeof id !== 'string' || !id) {
        throw new YongxuMcpError('缺少参数 id')
      }
      return request(config, `/v1/publish-tasks/${encodeURIComponent(id)}`)
    }
    case 'yongxu_list_groups':
      return request(config, '/v1/groups', {
        query: pickQuery(args, ['q', 'page', 'pageSize'])
      })
    case 'yongxu_get_group': {
      const id = args.id
      if (typeof id !== 'string' || !id) {
        throw new YongxuMcpError('缺少参数 id')
      }
      return request(config, `/v1/groups/${encodeURIComponent(id)}`)
    }
    case 'yongxu_list_tags':
      return request(config, '/v1/tags', {
        query: pickQuery(args, ['q', 'page', 'pageSize'])
      })
    case 'yongxu_get_tag': {
      const id = args.id
      if (typeof id !== 'string' || !id) {
        throw new YongxuMcpError('缺少参数 id')
      }
      return request(config, `/v1/tags/${encodeURIComponent(id)}`)
    }
    case 'yongxu_list_ip_proxies':
      return request(config, '/v1/ip-proxies', {
        query: pickQuery(args, ['q', 'status', 'groupId', 'page', 'pageSize'])
      })
    case 'yongxu_get_ip_proxy': {
      const id = args.id
      if (typeof id !== 'string' || !id) {
        throw new YongxuMcpError('缺少参数 id')
      }
      return request(config, `/v1/ip-proxies/${encodeURIComponent(id)}`)
    }
    case 'yongxu_list_categories':
      return request(config, '/v1/manuscript-categories', {
        query: pickQuery(args, ['q', 'page', 'pageSize'])
      })
    case 'yongxu_get_category': {
      const id = args.id
      if (typeof id !== 'string' || !id) {
        throw new YongxuMcpError('缺少参数 id')
      }
      return request(config, `/v1/manuscript-categories/${encodeURIComponent(id)}`)
    }
    case 'yongxu_list_employees':
      return request(config, '/v1/employees', {
        query: pickQuery(args, ['q', 'page', 'pageSize'])
      })
    case 'yongxu_get_employee': {
      const id = args.id
      if (typeof id !== 'string' || !id) {
        throw new YongxuMcpError('缺少参数 id')
      }
      return request(config, `/v1/employees/${encodeURIComponent(id)}`)
    }
    case 'yongxu_patch_account': {
      const accountId = requireString(args, 'accountId')
      const body = pickBody(args, ['owner', 'remark1', 'remark2'])
      if (Object.keys(body).length === 0) {
        throw new YongxuMcpError('至少提供一个可更新字段：owner、remark1、remark2')
      }
      return request(config, `/v1/accounts/${encodeURIComponent(accountId)}`, {
        method: 'PATCH',
        body
      })
    }
    case 'yongxu_move_account_group': {
      const accountId = requireString(args, 'accountId')
      const groupId = requireString(args, 'groupId')
      return request(config, `/v1/accounts/${encodeURIComponent(accountId)}/move-group`, {
        method: 'POST',
        body: { groupId }
      })
    }
    case 'yongxu_set_account_tags': {
      const accountId = requireString(args, 'accountId')
      const tagIds = args.tagIds
      if (!Array.isArray(tagIds) || !tagIds.every((x) => typeof x === 'string')) {
        throw new YongxuMcpError('tagIds 必须为字符串数组')
      }
      return request(config, `/v1/accounts/${encodeURIComponent(accountId)}/tags`, {
        method: 'PUT',
        body: { tagIds }
      })
    }
    case 'yongxu_create_group': {
      const name = requireString(args, 'name')
      return request(config, '/v1/groups', {
        method: 'POST',
        body: { ...pickBody(args, ['description', 'color', 'sort']), name }
      })
    }
    case 'yongxu_update_group': {
      const id = requireString(args, 'id')
      const body = pickBody(args, ['name', 'description', 'color', 'sort'])
      if (Object.keys(body).length === 0) {
        throw new YongxuMcpError('至少提供一个可更新字段：name、description、color、sort')
      }
      return request(config, `/v1/groups/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body
      })
    }
    case 'yongxu_delete_group': {
      const id = requireString(args, 'id')
      requireConfirm(args)
      return request(config, `/v1/groups/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        body: { confirm: true }
      })
    }
    case 'yongxu_create_tag': {
      const name = requireString(args, 'name')
      return request(config, '/v1/tags', {
        method: 'POST',
        body: { ...pickBody(args, ['color', 'sort']), name }
      })
    }
    case 'yongxu_update_tag': {
      const id = requireString(args, 'id')
      const body = pickBody(args, ['name', 'color', 'sort'])
      if (Object.keys(body).length === 0) {
        throw new YongxuMcpError('至少提供一个可更新字段：name、color、sort')
      }
      return request(config, `/v1/tags/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body
      })
    }
    case 'yongxu_delete_tag': {
      const id = requireString(args, 'id')
      requireConfirm(args)
      return request(config, `/v1/tags/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        body: { confirm: true }
      })
    }
    case 'yongxu_move_ip_proxies': {
      const ids = args.ids
      if (!Array.isArray(ids) || !ids.every((x) => typeof x === 'string')) {
        throw new YongxuMcpError('ids 必须为字符串数组')
      }
      /** @type {Record<string, unknown>} */
      const body = { ids }
      if (args.groupId !== undefined) {
        body.groupId = args.groupId
      }
      return request(config, '/v1/ip-proxies/move-group', { method: 'POST', body })
    }
    case 'yongxu_test_ip_proxy': {
      const id = requireString(args, 'id')
      return request(config, `/v1/ip-proxies/${encodeURIComponent(id)}/test`, { method: 'POST' })
    }
    case 'yongxu_bind_accounts_proxy': {
      const accountIds = args.accountIds
      if (!Array.isArray(accountIds) || !accountIds.every((x) => typeof x === 'string')) {
        throw new YongxuMcpError('accountIds 必须为字符串数组')
      }
      const payload = args.payload
      if(!['direct','managed'].includes(payload?.mode)||Object.keys(payload).some(k=>!['mode','ipProxyId'].includes(k)))throw new YongxuMcpError('请选择本机直连或已保存的 IP')
      if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
        throw new YongxuMcpError('payload 无效')
      }
      return request(config, '/v1/accounts/bind-proxy', {
        method: 'POST',
        body: { accountIds, payload }
      })
    }
    case 'yongxu_set_accounts_tags_batch': {
      const accountIds = args.accountIds
      const tagIds = args.tagIds
      if (!Array.isArray(accountIds) || !accountIds.every((x) => typeof x === 'string')) {
        throw new YongxuMcpError('accountIds 必须为字符串数组')
      }
      if (!Array.isArray(tagIds) || !tagIds.every((x) => typeof x === 'string')) {
        throw new YongxuMcpError('tagIds 必须为字符串数组')
      }
      /** @type {Record<string, unknown>} */
      const body = { accountIds, tagIds }
      if (args.mode !== undefined) body.mode = args.mode
      return request(config, '/v1/accounts/set-tags-batch', { method: 'POST', body })
    }
    case 'yongxu_get_notify_summary':
      return request(config, '/v1/notify/summary')
    case 'yongxu_get_batch_draft_running_summary':
      return request(config, '/v1/batch-draft-tasks/running-summary')
    case 'yongxu_patch_manuscript': {
      const id = requireString(args, 'id')
      /** @type {Record<string, unknown>} */
      const patchBody = pickBody(args, ['title', 'description', 'categoryId', 'content'])
      if (Object.keys(patchBody).length === 0) {
        throw new YongxuMcpError('至少提供一个可更新字段')
      }
      return request(config, `/v1/manuscripts/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: patchBody
      })
    }
    case 'yongxu_delete_manuscript': {
      const id = requireString(args, 'id')
      requireConfirm(args)
      return request(config, `/v1/manuscripts/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        body: { confirm: true }
      })
    }
    case 'yongxu_bulk_delete_manuscripts': {
      const ids = args.ids
      if (!Array.isArray(ids) || ids.length === 0 || !ids.every((x) => typeof x === 'string')) {
        throw new YongxuMcpError('ids 须为非空字符串数组')
      }
      return request(config, '/v1/manuscripts/bulk-delete', { method: 'POST', body: { ids } })
    }
    case 'yongxu_bulk_set_manuscript_category': {
      const ids = args.ids
      if (!Array.isArray(ids) || ids.length === 0 || !ids.every((x) => typeof x === 'string')) {
        throw new YongxuMcpError('ids 须为非空字符串数组')
      }
      if (!('categoryId' in args)) {
        throw new YongxuMcpError('缺少参数 categoryId')
      }
      return request(config, '/v1/manuscripts/bulk-set-category', {
        method: 'POST',
        body: { ids, categoryId: args.categoryId ?? null }
      })
    }
    case 'yongxu_bulk_clear_manuscript_descriptions': {
      const ids = args.ids
      if (!Array.isArray(ids) || ids.length === 0 || !ids.every((x) => typeof x === 'string')) {
        throw new YongxuMcpError('ids 须为非空字符串数组')
      }
      return request(config, '/v1/manuscripts/bulk-clear-descriptions', { method: 'POST', body: { ids } })
    }
    case 'yongxu_create_manuscript_category': {
      const name = requireString(args, 'name')
      return request(config, '/v1/manuscript-categories', {
        method: 'POST',
        body: { ...pickBody(args, ['description', 'color', 'sort']), name }
      })
    }
    case 'yongxu_update_manuscript_category': {
      const id = requireString(args, 'id')
      const categoryBody = pickBody(args, ['name', 'description', 'color', 'sort'])
      if (Object.keys(categoryBody).length === 0) {
        throw new YongxuMcpError('至少提供一个可更新字段')
      }
      return request(config, `/v1/manuscript-categories/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: categoryBody
      })
    }
    case 'yongxu_delete_manuscript_category': {
      const id = requireString(args, 'id')
      requireConfirm(args)
      return request(config, `/v1/manuscript-categories/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        body: { confirm: true }
      })
    }
    case 'yongxu_create_batch_draft_task': {
      const accountId = requireString(args, 'accountId')
      const manuscriptIds = args.manuscriptIds
      if (
        !Array.isArray(manuscriptIds) ||
        manuscriptIds.length === 0 ||
        !manuscriptIds.every((x) => typeof x === 'string')
      ) {
        throw new YongxuMcpError('manuscriptIds 须为非空字符串数组')
      }
      /** @type {Record<string, unknown>} */
      const body = {
        ...pickBody(args, [
          'contentMode',
          'mergeMode',
          'uploadMode',
          'manuscriptsPerTweet',
          'imageDedupEnabled',
          'noteEmptyDescriptionEnabled',
          'autoClearAfterSave',
          'options',
          'commentConfig',
          'originalityConfig',
          'rewardConfig',
          'claimSourceConfig',
          'adConfig',
          'followUpPublishSchedule',
          'start'
        ]),
        accountId,
        manuscriptIds
      }
      return request(config, '/v1/batch-draft-tasks', { method: 'POST', body })
    }
    case 'yongxu_start_batch_draft_task': {
      const id = requireString(args, 'id')
      return request(config, `/v1/batch-draft-tasks/${encodeURIComponent(id)}/start`, {
        method: 'POST',
        body: {}
      })
    }
    case 'yongxu_cancel_batch_draft_task': {
      const id = requireString(args, 'id')
      return request(config, `/v1/batch-draft-tasks/${encodeURIComponent(id)}/cancel`, {
        method: 'POST',
        body: {}
      })
    }
    case 'yongxu_delete_batch_draft_task': {
      const id = requireString(args, 'id')
      requireConfirm(args)
      return request(config, `/v1/batch-draft-tasks/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        body: { confirm: true }
      })
    }
    case 'yongxu_create_publish_task_from_draft': {
      const draftTaskId = requireString(args, 'draftTaskId')
      /** @type {Record<string, unknown>} */
      const body = {
        draftTaskId,
        scheduleAt: args.scheduleAt,
        scheduleMode: args.scheduleMode,
        followComment: args.followComment,
        pinFollowComment: args.pinFollowComment === true,
        start: args.start === true
      }
      return request(config, '/v1/publish-tasks/from-draft', { method: 'POST', body })
    }
    case 'yongxu_start_publish_task': {
      const id = requireString(args, 'id')
      return request(config, `/v1/publish-tasks/${encodeURIComponent(id)}/start`, {
        method: 'POST',
        body: {}
      })
    }
    case 'yongxu_start_publish_tasks_batch': {
      const ids = args.ids
      if (!Array.isArray(ids) || ids.length === 0 || !ids.every((x) => typeof x === 'string')) {
        throw new YongxuMcpError('ids 须为非空字符串数组')
      }
      return request(config, '/v1/publish-tasks/start-batch', {
        method: 'POST',
        body: { ids }
      })
    }
    case 'yongxu_cancel_publish_task': {
      const id = requireString(args, 'id')
      return request(config, `/v1/publish-tasks/${encodeURIComponent(id)}/cancel`, {
        method: 'POST',
        body: {}
      })
    }
    case 'yongxu_delete_publish_task': {
      const id = requireString(args, 'id')
      requireConfirm(args)
      return request(config, `/v1/publish-tasks/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        body: { confirm: true }
      })
    }
    case 'yongxu_start_all_pending_publish_tasks':
      return request(config, '/v1/publish-tasks/start-all-pending', {
        method: 'POST',
        body: {}
      })
    default:
      return dispatchExtraTool(config, name, args)
  }
}

/**
 * @param {unknown} message
 * @returns {Promise<{ id?: string | number, result?: unknown, error?: { code: number, message: string } } | null>}
 */
async function handleMessage(message) {
  if (!message || typeof message !== 'object') {
    return null
  }

  const msg = /** @type {Record<string, unknown>} */ (message)
  const method = msg.method
  const id = msg.id
  const hasId = id !== undefined && id !== null

  if (typeof method !== 'string') {
    return hasId
      ? {
          id: /** @type {string | number} */ (id),
          error: { code: -32600, message: 'Invalid Request' }
        }
      : null
  }

  if (method === 'notifications/initialized' || method.startsWith('notifications/')) {
    return null
  }

  if (method === 'ping') return { id, result:{} }
  if (method === 'initialize') {
    return {
      id: /** @type {string | number} */ (id),
      result: {
        protocolVersion: msg.params?.protocolVersion==='2025-06-18'?'2025-06-18':PROTOCOL_VERSION,
        capabilities: { tools: {} },
        serverInfo: { name: SERVER_NAME, version: SERVER_VERSION }
      }
    }
  }

  if (method === 'tools/list') {
    return {
      id: /** @type {string | number} */ (id),
        result: { tools: [...TOOLS, ...EXTRA_TOOLS] }
    }
  }

  if (method === 'tools/call') {
    const params = msg.params
    const toolName =
      params &&
      typeof params === 'object' &&
      typeof (/** @type {Record<string, unknown>} */ (params).name) === 'string'
        ? /** @type {Record<string, unknown>} */ (params).name
        : undefined
    const toolArgs =
      params &&
      typeof params === 'object' &&
      /** @type {Record<string, unknown>} */ (params).arguments
        ? /** @type {Record<string, unknown>} */ (
            /** @type {Record<string, unknown>} */ (params).arguments
          )
        : {}

    if (!toolName) {
      return {
        id: /** @type {string | number} */ (id),
        error: { code: -32602, message: 'Missing tool name' }
      }
    }

    try {
      const data = await dispatchTool(toolName, toolArgs)
      return {
        id: /** @type {string | number} */ (id),
        result: {
          content: [{ type: 'text', text: JSON.stringify(data, null, 2) }]
        }
      }
    } catch (error) {
      const messageText = error instanceof Error ? error.message : String(error)
      return {
        id: /** @type {string | number} */ (id),
        result: {
          content: [{ type: 'text', text: messageText }],
          isError: true
        }
      }
    }
  }

  if (hasId) {
    return {
      id: /** @type {string | number} */ (id),
      error: { code: -32601, message: `Method not found: ${method}` }
    }
  }

  return null
}

/** @param {unknown} payload */
// The original transport used Content-Length. Select framing once on first input.
let original
function sendMessage(payload) {
  const body=JSON.stringify(payload)
  process.stdout.write(original?'Content-Length: '+Buffer.byteLength(body,'utf8')+'\r\n\r\n'+body:body+'\n')
}
function parseMessages(buffer) {
  if (buffer.length>4*1024*1024)throw Error('输入消息过长')
  if (original===undefined) {
    const text=buffer.subarray(0,64).toString('utf8').trimStart()
    if(!text)return {messages:[],remaining:buffer}
    original=/^c/i.test(text)
  }
  if(original)return parseFramed(buffer)
  const messages=[]
  let offset=0,end
  while((end=buffer.indexOf(10,offset))!==-1){
    const line=buffer.toString('utf8',offset,end).trim()
    offset=end+1
    if(!line)continue
    try{messages.push(JSON.parse(line))}
    catch{sendMessage({jsonrpc:'2.0',id:null,error:{code:-32700,message:'Parse error'}})}
  }
  return {messages,remaining:buffer.subarray(offset)}
}

function parseFramed(buffer) {
  /** @type {unknown[]} */
  const messages = []
  let offset = 0

  while (offset < buffer.length) {
    const headerEnd = buffer.indexOf('\r\n\r\n', offset, 'utf8')
    if (headerEnd === -1) {
      break
    }

    const headerText = buffer.toString('utf8', offset, headerEnd)
    const match = headerText.match(/Content-Length:\s*(\d+)/i)
    if (!match) {
      offset = headerEnd + 4
      continue
    }

    const contentLength = Number.parseInt(match[1], 10)
    const bodyStart = headerEnd + 4
    const bodyEnd = bodyStart + contentLength

    if (bodyEnd > buffer.length) {
      break
    }

    try {
      messages.push(JSON.parse(buffer.toString('utf8', bodyStart, bodyEnd)))
    } catch {
      // 跳过 malformed JSON
    }

    offset = bodyEnd
  }

  return { messages, remaining: buffer.subarray(offset) }
}

function main() {
  /** @type {Buffer} */
  let buffer = Buffer.alloc(0)
  let pending = 0
  let stdinEnded = false

  /** @param {() => void} done */
  function maybeExit(done) {
    if (stdinEnded && pending === 0) {
      done()
    }
  }

  process.stdin.on('data', (chunk) => {
    buffer = Buffer.concat([buffer, chunk])
    const { messages, remaining } = parseMessages(buffer)
    buffer = Buffer.from(remaining)

    for (const message of messages) {
      pending += 1
      void handleMessage(message)
        .then((response) => {
          if (response) {
            sendMessage({
              jsonrpc: '2.0',
              ...response
            })
          }
        })
        .catch((error) => {
          const msg = /** @type {Record<string, unknown>} */ (message)
          if (msg.id !== undefined && msg.id !== null) {
            sendMessage({
              jsonrpc: '2.0',
              id: msg.id,
              error: {
                code: -32603,
                message: error instanceof Error ? error.message : String(error)
              }
            })
          }
        })
        .finally(() => {
          pending -= 1
          maybeExit(() => { process.exitCode=0 })
        })
    }
  })

  process.stdin.on('end', () => {
    stdinEnded = true
    maybeExit(() => { process.exitCode=0 })
  })

  process.stdin.resume()
}

main()
