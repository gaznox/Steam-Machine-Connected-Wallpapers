import {access,cp,mkdir,rm,writeFile} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import {join} from 'node:path'

const SCENES=[
  'Last Train Online',
  'Last Train Cycle Online',
  'Lantern Trail Online'
]

const FOLDER='Random Online'
const ARCHIVE='Random-Online-4K.zip'

async function exists(file){
  try{await access(file);return true}catch(e){if(e.code==='ENOENT')return false;throw e}
}

for(const scene of SCENES){
  if(!(await exists(join('dist',scene,'index.html'))) || !(await exists(join('dist',scene,'main.js')))){
    throw Error(`Missing dist/${scene}. Build all online scenes with PRESENCE_URL first.`)
  }
}

const out=join('dist',FOLDER)
await rm(out,{recursive:true,force:true})
await mkdir(out,{recursive:true})

for(const scene of SCENES){
  await cp(join('dist',scene),join(out,scene),{recursive:true})
}

const html=`<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<title>${FOLDER}</title><meta name="viewport" content="width=device-width,initial-scale=1">
<style>
html,body{margin:0;background:#060819;overflow:hidden;cursor:none;height:100vh}
</style>
<script>
(()=>{
  const scenes=${JSON.stringify(SCENES)};
  let last='';
  try{last=localStorage.getItem('smcw:last-random')||''}catch{}
  const pool=scenes.length>1?scenes.filter(s=>s!==last):scenes;
  let idx=0;
  try{
    const buf=new Uint32Array(1);
    crypto.getRandomValues(buf);
    idx=buf[0]%pool.length;
  }catch{
    idx=Math.floor(Math.random()*pool.length);
  }
  const pick=pool[idx];
  try{localStorage.setItem('smcw:last-random',pick)}catch{}
  location.replace('./'+encodeURIComponent(pick)+'/index.html');
})();
</script>
</head><body></body></html>`

await writeFile(join(out,'index.html'),html)
execFileSync('zip',['-q','-r','-FS',ARCHIVE,FOLDER],{cwd:'dist',stdio:'inherit'})
console.log('dist/'+ARCHIVE)
