import {createCanvas,loadImage} from '@napi-rs/canvas';import fs from 'node:fs';
const names=['cove','winter','alley','canyon','canal','harvest'],labels=['1 · Lighthouse Cove','2 · Winter Pass','3 · Lantern Alley','4 · Canyon Camp','5 · Canal Dusk','6 · Harvest Moon'];
const w=960,h=540,g=16,cv=createCanvas(w*2+g*3,(h+48)*3+g),c=cv.getContext('2d');c.fillStyle='#111';c.fillRect(0,0,cv.width,cv.height);c.imageSmoothingEnabled=false;
for(let i=0;i<6;i++){const im=await loadImage(`${names[i]}.png`),x=g+(i%2)*(w+g),y=g+Math.floor(i/2)*(h+48);c.drawImage(im,x,y,w,h);c.fillStyle='#eee';c.font='bold 26px sans-serif';c.fillText(labels[i],x,y+h+34)}
fs.writeFileSync('all-six.png',cv.toBuffer('image/png'));
