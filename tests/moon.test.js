import assert from 'node:assert/strict'
import test from 'node:test'
import {lunarPhase,moonPosition,moonPainter} from '../engine/moon.js'
import {pack} from '../scenes/last-train-cycle/pack.js'
import {createCanvas} from '@napi-rs/canvas'

// Reference UTC phases from Fred Espenak's catalog for 2026.
// https://www.astropixels.com/ephemeris/phasescat/phases2001.html
const phases=['12-09T00:52','12-17T05:43','12-24T01:28','12-30T19:00']
const instant=t=>Date.parse('2026-'+t+'Z')
test('lunar longitudes line up at published new, quarter, full and last quarter instants',()=>{
  for(const row of [
    ['01-18T19:52','01-26T04:48','02-01T22:09','02-09T12:43'],
    ['06-15T02:54','06-21T21:55','06-29T23:57','07-07T19:29'],
    phases
  ]){
    row.forEach((t,i)=>{
      const {angle,lit}=lunarPhase(instant(t))
      assert(Math.abs((angle-i*90+540)%360-180)<.2,t+' '+angle)
      assert(Math.abs(lit-[0,.5,1,.5][i])<.002)
    })
  }
})
test('the same absolute time gives the same phase, with the correct bright side',()=>{
  const evening=lunarPhase(Date.parse('2026-12-19T20:00:00-08:00'))
  assert.deepEqual(evening,lunarPhase(instant('12-20T04:00')))
  assert(evening.waxing && evening.lit>.75 && evening.lit<.82)
  const after=lunarPhase(instant('12-27T07:00'))
  assert(!after.waxing && after.lit>.5 && after.lit<1)
})
test('phase moves moonrise, moonset and midnight continuously on the local clock',()=>{
  const at=(i,h)=>moonPosition(pack.cycle,h,instant(phases[i]),0)
  for(let h=0;h<24;h++)assert.equal(at(0,h),null)
  assert(at(1,19) && !at(1,4))
  assert(!at(3,19) && at(3,4))
  assert(at(2,19).x<at(2,23).x && at(2,23).x<at(2,5).x)
  assert(at(2,19).y>at(2,23).y && at(2,23).y<at(2,5).y)
  assert.equal(at(2,8),null)
  assert(Math.abs(at(2,23.99999).x-at(2,0).x)<.001)
  assert(at(2,18.5).visibility<at(2,19).visibility)
})
test('quarter discs reverse illumination and respect skyline occlusion',()=>{
  const mask=createCanvas(400,400),c=createCanvas(400,400).getContext('2d')
  const m=mask.getContext('2d')
  m.fillStyle='white'
  m.fillRect(0,0,400,205)
  const paint=moonPainter(createCanvas,mask,1,1,pack.cycle.moon)
  for(const waxing of [false,true]){
    c.clearRect(0,0,400,400)
    paint(c,{x:200,y:200,lit:.5,waxing,visibility:1,daylight:0})
    const red=x=>c.getImageData(x,200,1,1).data[0]
    assert.equal(red(207)>red(193),waxing)
    assert.equal(c.getImageData(200,208,1,1).data[3],0)
  }
})
