// Optional CLI and MCP clients share only a local, revocable Agent key.
import {mkdir,readFile,lstat,rename,unlink,writeFile} from 'node:fs/promises'
import {homedir} from 'node:os'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'

export const DEFAULT_BASE_URL='http://127.0.0.1:14320'
const root=process.platform==='win32'?(process.env.APPDATA||join(homedir(),'AppData','Roaming')):
  join(homedir(),'Library','Application Support')
const folder=join(root,'永续','Agent')
export const getConfigPath=()=>join(folder,'.env')
const pattern=/^yx_[a-zA-Z0-9_-]{43}$/
function checked(value){
  if(typeof value!=='string'||!pattern.test(value))throw Error('请使用永续系统设置中生成的本机 API Key')
  return value
}
async function verifyFolder(){
  const stat=await lstat(folder)
  if(!stat.isDirectory()||(process.platform!=='win32'&&(stat.uid!==process.getuid()||(stat.mode&0o077))))
    throw Error('请检查永续 Agent 目录和权限')
}
export async function loadConfig(){
  let apiKey=''
  if(process.env.YONGXU_API_KEY)apiKey=checked(process.env.YONGXU_API_KEY)
  else{
    try{
      await verifyFolder()
      const file=getConfigPath()
      const info=await lstat(file)
      if(!info.isFile()||info.size>256||(process.platform!=='win32'&&(info.uid!==process.getuid()||(info.mode&0o077))))
        throw Error('请检查永续 Agent 配置和权限')
      const entry=await readFile(file,'utf8')
      apiKey=checked(/^YONGXU_API_KEY=(\S+)\r?\n?$/.exec(entry)?.[1])
    }catch(error){if(error.code!=='ENOENT')throw error}
  }
  return {baseUrl:DEFAULT_BASE_URL,apiKey}
}
export async function saveConfig({baseUrl,apiKey}){
  if(baseUrl!==DEFAULT_BASE_URL)throw Error('只允许连接本机永续工作台')
  checked(apiKey)
  await mkdir(folder,{recursive:true,mode:0o700})
  await verifyFolder()
  const temp=join(folder,'.env-'+randomUUID())
  try{
    await writeFile(temp,'YONGXU_API_KEY='+apiKey+'\n',{flag:'wx',mode:0o600})
    await rename(temp,getConfigPath())
  }finally{await unlink(temp).catch(()=>{})}
}
