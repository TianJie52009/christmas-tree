import {test} from 'node:test'
import assert from 'node:assert/strict'
import {measureHand,gestureFilter} from '../public/hands.js'

// Bend four fingers from an extended pose to a fist. Rotate the whole hand
// around the wrist from palm forward (0) to back forward (180 degrees).
function hand(curl,angle=0,left=false,dx=0){
  const coords=Array.from({length:21},()=>({x:0,y:0,z:0}))
  coords[4]={x:.09,y:-.08,z:0}
  for(const [i,x] of [[5,.031],[9,.009],[13,-.012],[17,-.032]]){
    coords[i]={x,y:-.085,z:0}
    for(let j=1;j<=3;j++){
      const tip=coords[i+j-1],a=curl*j*1.22
      coords[i+j]={x:tip.x+x*.36*(1-curl),y:tip.y-.028*Math.cos(a),z:tip.z-.028*Math.sin(a)}
    }
  }
  const t=angle*Math.PI/180
  const world=coords.map(({x,y,z})=>({
    x:(left?-1:1)*(x*Math.cos(t)+z*Math.sin(t))+dx,
    y,z:z*Math.cos(t)-x*Math.sin(t)
  }))
  return {worldLandmarks:[world],landmarks:[coords],handedness:[[{categoryName:left?'Left':'Right',score:.97}]]}
}
test('both palms spread continuously and hold a partial pose',()=>{
  for(const left of [false,true]){
    const poses=Array.from({length:41},(_,i)=>measureHand(hand(i/40,0,left)))
    assert.equal(poses[0].value,1)
    assert.equal(poses.at(-1).value,0)
    assert.ok(poses.every((p,i)=>p.mode==='spread'&&(!i||p.value<=poses[i-1].value)))
    assert.ok(poses.filter(p=>p.value>.1&&p.value<.9).length>=10)
  }
})
test('edge-on holds, a more frontal back increases speed on either hand',()=>{
  for(const left of [false,true]){
    assert.equal(measureHand(hand(.1,90,left)).mode,'hold')
    const points=[100,115,135,155,180].map(a=>measureHand(hand(.1,a,left)))
    assert.ok(points.every((p,i)=>p.mode==='spin'&&(!i||p.value>points[i-1].value)))
    assert.equal(points.at(-1).value,1)
  }
})
test('lateral motion leaves spread and spin unchanged',()=>{
  for(const a of [0,140]){
    const value=measureHand(hand(.39,a)).value
    assert.ok(Math.abs(measureHand(hand(.39,a,false,.19)).value-value)<1e-6)
  }
})
test('pinch fires once per hold and does not change spread',()=>{
  const filter=gestureFilter(),pose=hand(0)
  const p=pose.worldLandmarks[0]
  p[4]={...p[8]}
  const pinch=measureHand(pose)
  assert.equal(filter(pinch,0).mode,'pinch')
  assert.equal(filter(pinch,150).wish,true)
  assert.equal(filter(pinch,880).wish,false)
  assert.equal(filter(measureHand(hand(0)),900).mode,'spread')
  filter(pinch,1200)
  assert.equal(filter(pinch,1350).wish,true)
})
test('small tremors are suppressed and a lost hand clears the filter',()=>{
  const filter=gestureFilter()
  filter({mode:'spread',value:.4},50)
  assert.equal(filter({mode:'spread',value:.406},110).value,.4)
  const next=filter({mode:'spread',value:.7},160).value
  assert.ok(.4<next&&next<.7)
  assert.equal(filter(null,190),null)
  assert.equal(filter({mode:'spin',value:1},240).value,1)
  assert.equal(measureHand({landmarks:[],handedness:[]}),null)
})
