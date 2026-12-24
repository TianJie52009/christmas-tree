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
test('relaxed and parallel fingers trigger a full open pose on either hand',()=>{
  for(const left of [false,true]){
    const parallel=hand(0,0,left),p=parallel.worldLandmarks[0]
    for(const base of [5,9,13,17]){
      for(let j=1;j<=3;j++)p[base+j].x=p[base].x
    }
    assert.equal(measureHand(parallel).mode,'open')
    assert.equal(measureHand(hand(.5,0,left)).mode,'open')
    assert.equal(measureHand(hand(.68,0,left)).mode,'hold')
    assert.equal(measureHand(hand(1,0,left)).mode,'fist')
  }
})
test('two consecutive poses switch the tree, isolated readings do not',()=>{
  const filter=gestureFilter()
  const pose=(curl,now)=>filter(measureHand(hand(curl)),now).mode
  assert.equal(pose(.5,0),'hold')
  assert.equal(pose(.5,65),'open')
  assert.equal(pose(.68,130),'hold')
  assert.equal(pose(1,195),'hold')
  assert.equal(pose(.68,260),'hold')
  assert.equal(pose(1,325),'hold')
  assert.equal(pose(1,390),'fist')
  assert.equal(pose(.5,450),'hold')
  assert.equal(pose(.5,920),'open')
  assert.equal(pose(.5,985),'open')
})
test('edge-on holds, a more frontal back increases speed on either hand',()=>{
  for(const left of [false,true]){
    assert.equal(measureHand(hand(.1,90,left)).mode,'hold')
    const points=[100,115,135,155,180].map(a=>measureHand(hand(.1,a,left)))
    assert.ok(points.every((p,i)=>p.mode==='open'&&p.spin>0&&(!i||p.spin>points[i-1].spin)))
    assert.equal(points.at(-1).spin,1)
  }
})
test('lateral motion leaves spread and spin unchanged',()=>{
  for(const a of [0,140]){
    const pose=measureHand(hand(.39,a)),moved=measureHand(hand(.39,a,false,.19))
    assert.equal(moved.mode,pose.mode)
    assert.ok(Math.abs(moved.spin-pose.spin)<1e-6)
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
  assert.equal(filter(measureHand(hand(0)),900).mode,'hold')
  assert.equal(filter(measureHand(hand(0)),970).mode,'open')
  filter(pinch,1200)
  assert.equal(filter(pinch,1350).wish,true)
})
test('a back-facing fist closes the tree without interrupting rotation',()=>{
  for(const left of [false,true]){
    const filter=gestureFilter()
    for(const [i,curl] of [0,0,1,1,1].entries()){
      const signal=filter(measureHand(hand(curl,145,left)),i*65)
      assert.equal(signal.mode,i===1?'open':i<3?'hold':'fist')
      assert.ok(signal.spin>.6)
    }
  }
})
test('two hands can share control, regardless of detection order',()=>{
  for(const curl of [0,1]){
    const pose=hand(curl),back=hand(0,165,true),filter=gestureFilter()
    for(let i=0;i<4;i++){
      const hands=i%2?[pose,back]:[back,pose]
      const result=Object.fromEntries(Object.keys(pose).map(key=>[key,hands.flatMap(h=>h[key])]))
      const signal=filter(measureHand(result),65*i)
      assert.ok(signal.spin>.95)
      if(i>0)assert.equal(signal.mode,curl?'fist':'open')
    }
  }
})
test('a stationary wrist rejects jitter and outliers but follows a turn',()=>{
  const filter=gestureFilter()
  const wrist=(angle,i)=>filter(measureHand(hand(0,angle)),i*60).spin
  const start=wrist(132,0)
  for(let i=1;i<=50;i++){
    const angle=i===21?35:i===40?180:132+3*Math.sin(i*2.35)
    assert.equal(wrist(angle,i),start)
  }
  const next=[51,52,53,54,55,56,57,58].map(i=>wrist(178,i))
  assert.ok(next.every((v,i)=>!i||v>=next[i-1]))
  assert.ok(next[2]>.85)
  assert.equal(next.at(-1),1)
  for(let i=59;i<=65;i++)wrist(0,i)
  assert.equal(wrist(0,66),0)
})
test('loss of tracking clears the previous speed and fist confirmation',()=>{
  const filter=gestureFilter()
  filter(measureHand(hand(1,180)),0)
  assert.equal(filter(null,90),null)
  assert.deepEqual(filter(measureHand(hand(1)),140),{mode:'hold',spin:0})
  assert.equal(measureHand({landmarks:[],handedness:[]}),null)
})
test('a slow inference interval is not a tracking loss',()=>{
  const filter=gestureFilter()
  const first=filter(measureHand(hand(1,145)),0)
  const second=filter(measureHand(hand(1,146)),1300)
  assert.equal(second.mode,'fist')
  assert.equal(second.spin,first.spin)
})

function twoFingers(pair,angle=0,left=false){
  const pose=hand(1,angle,left),open=hand(0,angle,left)
  for(const i of pair){
    for(let j=1;j<=3;j++)pose.worldLandmarks[0][i+j]=open.worldLandmarks[0][i+j]
  }
  return pose
}
test('neither face of either hand mistakes any two fingers for an open palm',()=>{
  for(const left of [true,false])for(const angle of [0,165]){
    assert.equal(measureHand(hand(.5,angle,left)).mode,'open')
    for(const pair of [[5,9],[5,13],[5,17],[9,13],[9,17],[13,17]]){
      const pose=measureHand(twoFingers(pair,angle,left))
      assert.equal(pose.mode,pair[0]===5&&pair[1]===9?'victory':'hold')
    }
  }
})
test('parallel index and middle fingers are not a V',()=>{
  const pose=twoFingers([5,9]),p=pose.worldLandmarks[0]
  for(const i of [5,9])for(let j=1;j<=3;j++)p[i+j].x=p[i].x
  assert.equal(measureHand(pose).mode,'hold')
})
test('a sustained V replays once, even with a brief misread or a second open hand',()=>{
  const v=twoFingers([5,9]),open=hand(0,160,true)
  const pair=Object.fromEntries(Object.keys(v).map(k=>[k,[...open[k],...v[k]]]))
  const pose=measureHand(pair),filter=gestureFilter()
  assert.equal(pose.mode,'victory')
  assert.ok(pose.spin>.8)
  assert.equal(filter(pose,0).replay,false)
  assert.equal(filter(pose,300).replay,false)
  assert.equal(filter(pose,365).replay,true)
  assert.equal(filter(pose,800).replay,false)
  assert.equal(filter(measureHand(open),850).mode,'hold')
  assert.equal(filter(pose,930).replay,false)
  assert.equal(filter(pose,1600).replay,false)
  filter(measureHand(open),1700)
  filter(measureHand(open),2000)
  assert.equal(filter(pose,2090).replay,false)
  assert.equal(filter(pose,2450).replay,true)
})
test('a passing V during opening does not replay or trigger spread',()=>{
  const filter=gestureFilter(),v=measureHand(twoFingers([5,9])),open=measureHand(hand(0))
  assert.equal(filter(v,0).replay,false)
  assert.equal(filter(v,100).mode,'victory')
  assert.equal(filter(open,150).mode,'hold')
  assert.equal(filter(open,220).mode,'open')
})
