import {pack as trail} from '../scenes/lantern-trail/pack.js'
// Install a built package without changing Steam preferences or touching
// Valve's bundled screensavers. Updates preserve the last installed folder.
import {access,cp,lstat,mkdir,mkdtemp,rename,rm} from 'node:fs/promises'
import {homedir} from 'node:os'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

const names=new Map([['trail','Lantern Trail'],['trail-online','Lantern Trail Online'],['art','Last Train'],['check','skyline-check'],['online','Last Train Online'],
  ['cycle','Last Train Cycle'],['cycle-online','Last Train Cycle Online'],['random','Random Online']])
async function exists(file){
  try{await access(file);return true}catch(e){if(e.code==='ENOENT')return false;throw e}
}

export async function install(kind,{root,replace=false,source='dist'}={}){
  const folder=names.get(kind)
  if(!folder)throw Error('Choose trail, trail-online, art, check, online, cycle, cycle-online or random')
  const roots=root?[resolve(root)]:[
    '.steam/root','.local/share/Steam','.var/app/com.valvesoftware.Steam/.local/share/Steam'
  ].map(p=>join(homedir(),p))
  let steam
  for(const path of roots)if(await exists(join(path,'steamui','screensavers'))){steam=path;break}
  if(!steam)throw Error('Could not find Steam. Set STEAM_ROOT to a Steam directory with steamui/screensavers.')
  const from=join(source,folder)
  const isRandom=kind==='random'
  const files=isRandom?['index.html']:kind.startsWith('trail')?['index.html','main.js',...trail.textures.map(t=>t+'.png')]:['index.html','main.js','city.png','shadows.png','rail.png']
  if(kind==='cycle' || kind==='cycle-online'){
    files.push('sky.png')
    for(const exposure of ['dawn','day','dusk']){
      for(const layer of ['city','rail','shadows'])files.push(exposure+layer+'.png')
    }
  }
  for(const file of files)if(!(await exists(join(from,file))))throw Error('Build '+folder+' first')
  const overrides=join(steam,'config','uioverrides')
  const parent=join(overrides,'screensavers')
  const dest=join(parent,folder)
  const update=await exists(dest)
  if(update && (!replace || !(await lstat(dest)).isDirectory()))
    throw Error('Existing installation at '+dest+'. Use --replace to keep a backup and install the new folder.')
  await mkdir(parent,{recursive:true})
  const temp=await mkdtemp(join(overrides,'.skyline-install-'))
  let backup
  try{
    if(isRandom)await cp(from,temp,{recursive:true})
    else for(const file of files)await cp(join(from,file),join(temp,file))
    if(update){
      const dir=await mkdtemp(join(overrides,'skyline-backup-'))
      await rename(dest,join(dir,folder))
      backup=join(dir,folder)
    }
    await rename(temp,dest)
  }catch(e){
    if(backup && !(await exists(dest)))await rename(backup,dest)
    throw e
  }finally{await rm(temp,{recursive:true,force:true})}
  return {dest,backup}
}
if(import.meta.url===pathToFileURL(process.argv[1]).href){
  const {dest,backup}=await install(process.argv[2]||'art',{
    root:process.env.STEAM_ROOT,replace:process.argv.includes('--replace')
  })
  console.log('Installed',dest)
  if(backup)console.log('Backup',backup)
}
