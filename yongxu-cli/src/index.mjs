#!/usr/bin/env node

import { YongxuCliError } from './client.mjs'
import { runAccounts } from './commands/accounts.mjs'
import { runAuthSetKey, runAuthStatus } from './commands/auth.mjs'
import { runCategories } from './commands/categories.mjs'
import { runCommentTasks } from './commands/comment-tasks.mjs'
import { runDraftTasks } from './commands/draft-tasks.mjs'
import { runEmployees } from './commands/employees.mjs'
import { runGroups } from './commands/groups.mjs'
import { runIpProxies } from './commands/ip-proxies.mjs'
import { runManuscripts } from './commands/manuscripts.mjs'
import { runNotify } from './commands/notify.mjs'
import { runPublishedWorks } from './commands/published-works.mjs'
import { runPublishTasks } from './commands/publish-tasks.mjs'
import { runTags } from './commands/tags.mjs'
import { runVideoCategories } from './commands/video-categories.mjs'
import { runVideoTasks } from './commands/video-tasks.mjs'
import { runVideos } from './commands/videos.mjs'
import { EXIT_BUSINESS } from './exit-codes.mjs'
import { parseArgs } from './parse-args.mjs'

const USAGE = "永续本机命令行\n\n  yongxu auth set-key\n  yongxu auth status [--json]\n  yongxu accounts list [--json] [--group <id>] [--tag <id>] [--q <text>] [--type all|finder] [--quick-filter all|mainOnline|mainOffline] [--include stats|unread] [--page <n>] [--page-size <n>]\n  yongxu accounts get <id> [--json] [--include stats|unread]\n  yongxu accounts patch <id> [--owner <text>] [--remark1 <text>] [--remark2 <text>] [--json]\n  yongxu accounts move-group <id> --group <groupId|ungrouped> [--json]\n  yongxu accounts set-tags <id> --tags <id1,id2,...> [--json]\n  yongxu accounts set-tags-batch --accounts <id1,id2,...> --tags <id1,id2,...> [--mode add|replace] [--json]\n  yongxu accounts bind-proxy --accounts <id1,id2,...> --mode direct|managed [--ip-proxy-id <id>] [--json]\n  yongxu manuscripts list [--json] [--category <id>] [--q <text>] [--page <n>] [--page-size <n>]\n  yongxu manuscripts get <id> [--json] [--include content]\n  yongxu manuscripts patch <id> [--title <text>] [--description <text>] [--category <id>] [--json]\n  yongxu manuscripts delete <id> --confirm [--json]\n  yongxu manuscripts bulk-delete --ids <id1,id2,...> [--json]\n  yongxu manuscripts bulk-set-category --ids <id1,id2,...> --category <id|uncategorized> [--json]\n  yongxu manuscripts bulk-set-descriptions --ids <id1,id2,...> --description <text> [--json]\n  yongxu manuscripts bulk-clear-descriptions --ids <id1,id2,...> [--json]\n  yongxu manuscripts delete-saved-unassigned --confirm [--json]\n  yongxu draft-tasks list [--json] [--q <text>] [--status <status>] [--page <n>] [--page-size <n>]\n  yongxu draft-tasks get <id> [--json]\n  yongxu draft-tasks create --account <id> --manuscripts <id1,id2,...> [--content-mode article|note] [--image-dedup] [--note-empty-description] [--auto-clear-after-save] [--payload-file <json>] [--start] [--json]\n  yongxu draft-tasks start <id> [--json]\n  yongxu draft-tasks cancel <id> [--json]\n  yongxu draft-tasks delete <id> --confirm [--json]\n  yongxu draft-tasks delete-completed --confirm [--json]\n  yongxu draft-tasks running-summary [--json]\n  yongxu publish-tasks list [--json] [--q <text>] [--status <status>] [--page <n>] [--page-size <n>]\n  yongxu publish-tasks get <id> [--json]\n  yongxu publish-tasks from-draft --draft-task <存稿任务ID> [--schedule <YYYY-MM-DDTHH:mm>] [--schedule-mode platform|local] [--comment <text>] [--pin-comment] [--start] [--json]\n  yongxu publish-tasks start <id> [--json]\n  yongxu publish-tasks start-batch --ids <id1,id2,...> [--json]\n  yongxu publish-tasks start-all-pending [--json]\n  yongxu publish-tasks cancel <id> [--json]\n  yongxu publish-tasks delete <id> --confirm [--json]\n  yongxu publish-tasks update-schedule <id> --schedule <YYYY-MM-DDTHH:mm> [--json]\n  yongxu publish-tasks delete-completed --confirm [--json]\n  yongxu publish-tasks short-links <taskId> [--json]\n  yongxu published-works short-link --account <id> --work-type video|image_text --export-id <id> [--json]\n  yongxu videos list [--json] [--q <text>] [--category <id>] [--page <n>] [--page-size <n>]\n  yongxu videos get <id> [--json]\n  yongxu videos patch <id> [--title <text>] [--description <text>] [--category <id>] [--json]\n  yongxu videos delete <id> --confirm [--json]\n  yongxu videos bulk-delete --ids <id1,id2,...> [--json]\n  yongxu videos bulk-set-category --ids <id1,id2,...> --category <id|uncategorized> [--json]\n  yongxu videos bulk-set-descriptions --ids <id1,id2,...> --description <text> [--json]\n  yongxu videos bulk-clear-descriptions --ids <id1,id2,...> [--json]\n  yongxu videos delete-saved-unassigned --confirm [--json]\n  yongxu video-categories list [--json] [--q <text>] [--page <n>] [--page-size <n>]\n  yongxu video-categories get <id> [--json]\n  yongxu video-categories create --name <text> [--description <text>] [--color <hex>] [--json]\n  yongxu video-categories update <id> [--name <text>] [--description <text>] [--color <hex>] [--json]\n  yongxu video-categories delete <id> --confirm [--json]\n  yongxu video-tasks list [--json] [--q <text>] [--status <status>] [--kind draft|publish] [--page <n>] [--page-size <n>]\n  yongxu video-tasks get <id> [--json]\n  yongxu video-tasks create --account <id> --videos <id1,id2,...> [--auto-clear-after-save] [--payload-file <json>] [--start] [--json]\n  yongxu video-tasks start <id> [--json]\n  yongxu video-tasks cancel <id> [--json]\n  yongxu video-tasks delete <id> --confirm [--json]\n  yongxu video-tasks from-draft --draft-task <id> [--schedule <YYYY-MM-DDTHH:mm>] [--schedule-mode platform|local] [--comment <text>] [--pin-comment] [--start] [--json]\n  yongxu video-tasks update-schedule <id> --schedule <YYYY-MM-DDTHH:mm> [--json]\n  yongxu video-tasks delete-completed --kind draft|publish --confirm [--json]\n  yongxu video-tasks running-summary [--json]\n  yongxu video-tasks short-links <taskId> [--json]\n  yongxu comment-tasks list [--json] [--q <text>] [--source after_publish|video_after_publish] [--page <n>] [--page-size <n>]\n  yongxu comment-tasks get <id> [--json]\n  yongxu comment-tasks create --content <text> --payload-file <json> [--source after_publish|video_after_publish] [--pin-comment] [--json]\n  yongxu comment-tasks start <id> [--json]\n  yongxu comment-tasks start-failed <id> [--json]\n  yongxu comment-tasks start-batch --ids <id1,id2,...> [--json]\n  yongxu comment-tasks delete <id> --confirm [--json]\n  yongxu comment-tasks delete-batch --ids <id1,id2,...> --confirm [--json]\n  yongxu comment-tasks delete-success --confirm [--source after_publish|video_after_publish] [--json]\n  yongxu groups list [--json] [--q <text>] [--page <n>] [--page-size <n>]\n  yongxu groups get <id> [--json]\n  yongxu groups create --name <name> [--description <text>] [--color <color>] [--sort <n>] [--json]\n  yongxu groups update <id> [--name <name>] [--description <text>] [--color <color>] [--sort <n>] [--json]\n  yongxu groups delete <id> --confirm [--json]\n  yongxu tags list [--json] [--q <text>] [--page <n>] [--page-size <n>]\n  yongxu tags get <id> [--json]\n  yongxu tags create --name <name> [--color <color>] [--sort <n>] [--json]\n  yongxu tags update <id> [--name <name>] [--color <color>] [--sort <n>] [--json]\n  yongxu tags delete <id> --confirm [--json]\n  yongxu ip-proxies list [--json] [--q <text>] [--status <status>] [--group <id>] [--page <n>] [--page-size <n>]\n  yongxu ip-proxies get <id> [--json]\n  yongxu ip-proxies move-group --ids <id1,id2,...> --group <groupId|ungrouped> [--json]\n  yongxu ip-proxies test <id> [--json]\n  yongxu categories list [--json] [--q <text>] [--page <n>] [--page-size <n>]\n  yongxu categories get <id> [--json]\n  yongxu categories create --name <name> [--description <text>] [--color <color>] [--sort <n>] [--json]\n  yongxu categories update <id> [--name <name>] [--description <text>] [--color <color>] [--sort <n>] [--json]\n  yongxu categories delete <id> --confirm [--json]\n  yongxu notify summary [--json]\n  yongxu employees list [--json] [--q <text>] [--page <n>] [--page-size <n>]\n  yongxu employees get <id> [--json]\n\n退出码  0 成功  1 业务或参数错误  2 授权错误  3 连接失败\n"

/**
 * @param {{ positional: string[], flags: Record<string, string | boolean> }} ctx
 */
async function dispatch(ctx) {
  const [domain, action] = ctx.positional

  if (!domain || ctx.flags.help === true) {
    process.stdout.write(USAGE)
    process.exit(domain ? EXIT_BUSINESS : 0)
  }

  if (domain === 'auth') {
    if (action === 'set-key') {
      await runAuthSetKey(ctx)
      return
    }
    if (action === 'status') {
      await runAuthStatus(ctx)
      return
    }
    throw new Error('用法: yongxu auth set-key|status')
  }

  if (domain === 'accounts') {
    await runAccounts({ positional: ctx.positional.slice(1), flags: ctx.flags })
    return
  }

  if (domain === 'manuscripts') {
    await runManuscripts({ positional: ctx.positional.slice(1), flags: ctx.flags })
    return
  }

  if (domain === 'draft-tasks') {
    await runDraftTasks({ positional: ctx.positional.slice(1), flags: ctx.flags })
    return
  }

  if (domain === 'videos') {
    await runVideos({ positional: ctx.positional.slice(1), flags: ctx.flags })
    return
  }

  if (domain === 'video-categories') {
    await runVideoCategories({ positional: ctx.positional.slice(1), flags: ctx.flags })
    return
  }

  if (domain === 'video-tasks') {
    await runVideoTasks({ positional: ctx.positional.slice(1), flags: ctx.flags })
    return
  }

  if (domain === 'comment-tasks') {
    await runCommentTasks({ positional: ctx.positional.slice(1), flags: ctx.flags })
    return
  }

  if (domain === 'publish-tasks') {
    await runPublishTasks({ positional: ctx.positional.slice(1), flags: ctx.flags })
    return
  }

  if (domain === 'published-works') {
    await runPublishedWorks({ positional: ctx.positional.slice(1), flags: ctx.flags })
    return
  }

  if (domain === 'groups') {
    await runGroups({ positional: ctx.positional.slice(1), flags: ctx.flags })
    return
  }

  if (domain === 'tags') {
    await runTags({ positional: ctx.positional.slice(1), flags: ctx.flags })
    return
  }

  if (domain === 'ip-proxies') {
    await runIpProxies({ positional: ctx.positional.slice(1), flags: ctx.flags })
    return
  }



  if (domain === 'categories') {
    await runCategories({ positional: ctx.positional.slice(1), flags: ctx.flags })
    return
  }

  if (domain === 'employees') {
    await runEmployees({ positional: ctx.positional.slice(1), flags: ctx.flags })
    return
  }

  if (domain === 'notify') {
    await runNotify({ positional: ctx.positional.slice(1), flags: ctx.flags })
    return
  }

  process.stderr.write(`未知命令: ${domain}\n\n`)
  process.stdout.write(USAGE)
  process.exit(EXIT_BUSINESS)
}

async function main() {
  const ctx = parseArgs(process.argv.slice(2))
  try {
    await dispatch(ctx)
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    process.stderr.write(`错误: ${message}\n`)
    const exitCode =
      error instanceof YongxuCliError && typeof error.exitCode === 'number'
        ? error.exitCode
        : EXIT_BUSINESS
    process.exit(exitCode)
  }
}

await main()
