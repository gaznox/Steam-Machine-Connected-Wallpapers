import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdir,mkdtemp,rm,readFile,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {install} from '../tools/install.js'

test('install targets the override folder, preserves prior versions and ignores Steam defaults',async t=>{
  const root=await mkdtemp(join(tmpdir(),'train-install-'))
  t.after(()=>rm(root,{force:true,recursive:true}))
  const source=join(root,'builds')
  await assert.rejects(install('art',{root,source}),/find Steam/)
  await mkdir(join(root,'steamui/screensavers/bouncinglogo'),{recursive:true})
  await mkdir(join(source,'Last Train'),{recursive:true})
  const original=join(root,'steamui/screensavers/bouncinglogo/index.html')
  await writeFile(original,'Steam')
  for(const file of ['index.html','main.js','city.png','shadows.png','rail.png','cut.png','surface.png','roofs.png','plants.png'])
    await writeFile(join(source,'Last Train',file),'first')
  const {dest}=await install('art',{root,source})
  assert.equal(dest,join(root,'config/uioverrides/screensavers/last-train'))
  await assert.rejects(install('art',{root,source}),/Existing installation/)
  await writeFile(join(source,'Last Train/main.js'),'second')
  const {backup}=await install('art',{root,source,replace:true})
  assert.equal(await readFile(join(backup,'main.js'),'utf8'),'first')
  assert.equal(await readFile(join(dest,'main.js'),'utf8'),'second')
  assert.equal(await readFile(original,'utf8'),'Steam')
  await assert.rejects(install('online',{root,source}),/Build/)
})
