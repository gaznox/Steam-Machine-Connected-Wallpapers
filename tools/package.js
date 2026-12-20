import {build} from 'esbuild'
import {copyFile,mkdir,writeFile} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'

// An online artifact is opt-in and cannot replace the offline artwork.
export function validateURL(value){
  if(!value)return ''
  const u=new URL(value)
  if(u.protocol!=='wss:' || u.username || u.password || u.search || u.hash || u.pathname!=='/presence')
    throw Error('Set PRESENCE_URL to a wss://host/presence endpoint without credentials or query parameters')
  return u.href
}

export async function packageScene(pack,endpoint='',probe=false){
  const title=pack.name+(probe?' Check':endpoint?' Online':'')
  const folder=probe?'skyline-check':endpoint?pack.name.toLowerCase().replaceAll(' ','-')+'-online':pack.name
  const out='dist/'+folder
  await mkdir(out,{recursive:true})
  const files=[...new Set([...pack.textures,...pack.sky?.textures||[]])].map(name=>name+'.png')
  if(folder!==pack.name)for(const f of files)await copyFile('dist/'+pack.name+'/'+f,out+'/'+f)
  await writeFile(out+'/index.html',`<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<title>${title}</title><meta name="viewport" content="width=device-width,initial-scale=1">
<style>
html,body{margin:0;background:#060819;overflow:hidden;cursor:none}
body{display:grid;place-items:center;height:100vh}
canvas{width:min(100vw,177.777778vh);height:auto;display:block}
${probe?'output{position:fixed;left:5vw;bottom:7vh;padding:1.4em 1.8em;background:#080e29eb;border-left:4px solid #ffbf7e;color:#eef2ff;font:clamp(15px,1.65vw,42px)/1.6 monospace;white-space:pre-line}':''}
</style><script src="main.js" defer></script></head>
<body><canvas width="3840" height="2160" aria-label="${title}"></canvas>${probe?'<output>Checking Steam view…</output>':''}</body></html>`)
  await build({absWorkingDir:process.cwd(),entryPoints:[probe?'engine/probe.js':'engine/main.js'],bundle:true,outfile:out+'/main.js',
    // A scene with its own renderer replaces the shared city renderer.
    plugins:pack.renderer?[{name:'scene-renderer',setup(b){b.onResolve({filter:/^\.\/renderer\.js$/},()=>({path:process.cwd()+'/scenes/'+pack.renderer+'/render.js'}))
      if(pack.live)b.onResolve({filter:/^\.\/live\.js$/},()=>({path:process.cwd()+'/scenes/'+pack.renderer+'/live.js'}))}}]:[],
    define:{SCENE:JSON.stringify(pack),ENDPOINT:JSON.stringify(validateURL(endpoint))}})
  const archive=title.replaceAll(' ','-')+'-4K.zip'
  execFileSync('zip',['-q','-FS',archive,...['index.html','main.js',...files].map(f=>folder+'/'+f)],{cwd:'dist',stdio:'inherit'})
  console.log('dist/'+archive)
}
