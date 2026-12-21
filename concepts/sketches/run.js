import {all} from './scenes.js';
const names=process.argv.slice(2).length?process.argv.slice(2):Object.keys(all);
for(const n of names){all[n]().save(new URL(`./${n}.png`,import.meta.url).pathname);console.log('wrote',n)}
