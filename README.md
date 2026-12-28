# 永续 Agent

用熟悉的 AI 助手查询视频号账号、分组、稿件、视频和任务，或按授权维护备注和标签。支持 Windows x64、Mac Apple 芯片和 Mac Intel。需要 Node.js 24 或更高版本、同一台电脑上运行的永续 0.2.14 或更高版本及有效使用权限。

[接入教程](https://yongxu.ykt.cc/agent) · [中文 Skill](skills/yongxu-agent/SKILL.md) · [更新记录](CHANGELOG.md)

## 在本机连接

1. 打开永续并登录，在「系统设置」启用 Agent Bridge，生成本机 API Key。始终让工作台保持运行。
2. 在本机终端安装。下面的命令将两个命令安装到 npm 的全局命令目录。没有额外运行依赖，也无需安装脚本。

```sh
npm install -g --ignore-scripts https://github.com/tsx5-com/yongxu-agent/archive/refs/heads/main.tar.gz
yongxu auth set-key
```

3. 按提示在终端粘贴密钥并回车。输入时不显示字符。不要将密钥写进命令参数、聊天或 MCP 配置。然后执行以下只读命令。

```sh
yongxu auth status --json
yongxu accounts list --page-size 5 --json
yongxu --help
```

如不希望全局安装，下载仓库并解压，在根目录用 `node yongxu-cli/src/index.mjs` 代替 `yongxu`。例如 `node yongxu-cli/src/index.mjs auth set-key`。也可以在本地指定版本的仓库目录执行 `npm install -g --ignore-scripts .`。

## 接入 AI 助手

- **Skill**　安装命令后，将 [skills/yongxu-agent](skills/yongxu-agent) 整个文件夹放进助手的技能目录，例如 Codex 的 `~/.agents/skills/yongxu-agent/`。重新打开助手，试着说「用永续列出前五个账号的名称和状态，只查询」。Skill 提供操作说明，执行命令需要本机 CLI。
- **MCP**　支持标准输入输出的工具可选择下方配置。若宿主找不到命令，使用 `node` 和已解压的 `yongxu-mcp/src/index.mjs` 绝对路径作为唯一参数。无需同时配置两种方式。

```json
{
  "mcpServers": {
    "yongxu": { "command": "yongxu-mcp", "args": [] }
  }
}
```

先调用 `yongxu_status` 和 `yongxu_list_accounts`。当前有 94 条命令（含本地授权）和 93 项 MCP 工具。启动任务、修改资料、删除和批量操作会影响当前工作区，请先核实对象。扫码、发表和回复仍需在对应账号页面确认。

## 授权和故障排查

- 仅连接本机 `127.0.0.1:14320`。连接失败时检查客户端版本、开关和端口占用。无需开放防火墙或配置远程地址。旧版工作台请先升级。
- CLI 与 MCP 共用本机授权。Windows 保存在 `%APPDATA%\\永续\\Agent\\.env`，macOS 保存在 `~/Library/Application Support/永续/Agent/.env`。如通过凭据管理工具注入 `YONGXU_API_KEY`，环境变量优先。禁止上传这些文件或密钥。
- 员工按分组授权。更换账号、员工重新登录、权限变更或授权失效时请重新生成并设置密钥。工具不会读取浏览器登录凭据。AI 宿主可能将查询结果交给模型服务，只启用可信宿主并控制返回字段。
- 停用时在永续撤销密钥，关闭 Agent Bridge，移除宿主配置。全局安装可用 `npm uninstall -g yongxu-agent` 卸载。卸载不会替你撤销授权。
- 开发检查执行 `npm test`，无需连接真实工作区。命令退出码 0 为成功，1 为参数或业务错误，2 为授权异常，3 为连接失败。

## 来源及许可

基于 [montisan 的 Skill](https://github.com/montisan/skills/tree/3fc876e7b893bec7660222efbf58cc648c8db680/haoshi-agent)、[@haoshi/cli 1.2.0](https://www.npmjs.com/package/@haoshi/cli/v/1.2.0) 和 [@haoshi/mcp 1.2.0](https://www.npmjs.com/package/@haoshi/mcp/v/1.2.0) 适配，遵循 [MIT 许可](LICENSE)。修改包含本机授权存储、固定端口、工作台命令范围、参数校验、员工权限提示和 MCP 消息兼容。本仓库仅分发 Agent 工具，不包含客户端、服务器或用户数据。
