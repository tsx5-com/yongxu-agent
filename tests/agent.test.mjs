import test from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {mkdtempSync, rmSync, readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {randomBytes} from 'node:crypto'
import {fileURLToPath} from 'node:url'

function run(t,kind,args,input=''){
  const home=mkdtempSync(join(tmpdir(),'yx-agent-'))
  t.after(()=>rmSync(home,{recursive:true,force:true}))
  const env={HOME:home,APPDATA:home,USERPROFILE:home,PATH:process.env.PATH}
  if(process.platform==='win32')env.SystemRoot=process.env.SystemRoot
  const file=fileURLToPath(new URL('../yongxu-'+kind+'/src/index.mjs',import.meta.url))
  const result=spawnSync(process.execPath,[file,...args],{env,cwd:home,encoding:'utf8',input,timeout:10000})
  assert.ifError(result.error)
  return result
}

test('CLI documents all commands and the Skill uses known commands',t=>{
  const r=run(t,'cli',['--help'])
  assert.equal(r.status,0)
  const commands=new Set([...r.stdout.matchAll(/^  yongxu ([\w-]+ [\w-]+)/gm)].map(m=>m[1]))
  assert.equal(commands.size,94)
  const skill=readFileSync(new URL('../skills/yongxu-agent/SKILL.md',import.meta.url),'utf8')
  for(const [,command] of skill.matchAll(/^yongxu ([\w-]+ [\w-]+)/gm))assert(commands.has(command),command)
})

test('key input stays private and the endpoint is fixed',t=>{
  const input='yx_'+randomBytes(32).toString('base64url')
  const r=run(t,'cli',['auth','set-key'],input+'\n')
  assert.equal(r.status,0)
  assert.match(r.stdout,/127\.0\.0\.1:14320/)
  assert(!(r.stdout+r.stderr).includes(input))
  assert.notEqual(run(t,'cli',['auth','set-key'],'invalid\n').status,0)
  assert.notEqual(run(t,'cli',['auth','set-key','--base-url','http://example.invalid'],input+'\n').status,0)
})

test('MCP reports 93 unique tools without opening a user session',t=>{
  const r=run(t,'mcp',[],JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/list',params:{}})+'\n')
  assert.equal(r.status,0)
  const names=new Set(JSON.parse(r.stdout).result.tools.map(tool=>tool.name))
  assert.equal(names.size,93)
  assert(names.has('yongxu_status') && names.has('yongxu_list_accounts'))
})
