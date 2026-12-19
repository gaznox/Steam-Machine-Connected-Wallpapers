import {Room,TIERS,MAX_MEMBERS,GRACE_MS,LEASE_MS} from './room.js'

// Same message handling for the local server and Cloudflare. Coalesce bursts
// into one snapshot per viewer rather than broadcasting once per arrival.
export class Hub {
  constructor({schedule=setTimeout,clock=Date.now}={}){
    this.clock=clock
    this.peers=new Map()
    this.byToken=new Map()
    this.pending=false
    this.room=new Room(TIERS,room=>{
      if(this.pending)return
      this.pending=true
      schedule(()=>{
        this.pending=false
        room.broadcast()
      },100)
    })
    this.schedule=schedule
  }
  add(ws,attachment){
    if(this.peers.size>=MAX_MEMBERS+64)return false
    const now=this.clock()
    const peer={deadline:attachment?.expires??now+GRACE_MS}
    this.peers.set(ws,peer)
    if(attachment?.token){
      this.seat(ws,peer,attachment,attachment)
    }else ws.serializeAttachment?.({expires:peer.deadline})
    return true
  }
  seat(ws,peer,{token,size},restore){
    const now=this.clock()
    const old=this.byToken.get(token)
    const send=(counts,self)=>{
      if(ws.readyState!==1 || ws.bufferedAmount>16_384)return
      try{ws.send(JSON.stringify({v:1,counts,self}))}catch{this.drop(ws)}
    }
    peer.lease=this.room.enter(token,size,send,now,restore)
    peer.token=token
    this.byToken.set(token,ws)
    if(old && old!==ws)this.drop(old,1000)
    this.save(ws,peer)
  }
  save(ws,peer){
    const a=peer.lease.snapshot()
    peer.deadline=a.expires
    peer.renewAfter=a.expires-LEASE_MS+2000
    ws.serializeAttachment?.(a)
  }
  message(ws,data){
    const peer=this.peers.get(ws)
    const now=this.clock()
    if(!peer)return
    if(now>=peer.deadline || typeof data!=='string' || data.length>200){
      this.drop(ws,1008)
      return
    }
    if(!peer.lease){
      if(data==='probe'){
        ws.send('ready-v1')
        this.drop(ws,1000)
        return
      }
      try{
        const hello=JSON.parse(data)
        if(hello.v!==1)throw Error('Incompatible client')
        this.seat(ws,peer,hello)
      }catch{this.drop(ws,1008)}
    }else if(data==='leave'){
      peer.lease.leave()
      this.drop(ws,1000)
    }else if(data==='renew' && now>=peer.renewAfter && peer.lease.renew(now)){
      this.save(ws,peer)
    }else this.drop(ws,1008)
  }
  drop(ws,code){
    const peer=this.peers.get(ws)
    if(!peer)return
    this.peers.delete(ws)
    if(peer.token && this.byToken.get(peer.token)===ws)this.byToken.delete(peer.token)
    if(peer.lease?.current()){
      peer.lease.lost(this.clock())
      // A short timer keeps the object resident only during reconnect grace.
      this.schedule(()=>this.room.sweep(this.clock()),GRACE_MS)
    }
    if(ws.readyState===1)ws.serializeAttachment?.(null)
    if(code && ws.readyState<2)ws.close(code)
  }
  sweep(){
    const now=this.clock()
    this.room.sweep(now)
    for(const [ws,peer] of this.peers)if(now>=peer.deadline)this.drop(ws,1000)
  }
  nextDeadline(){
    let end=Infinity
    for(const peer of this.peers.values())end=Math.min(end,peer.deadline)
    return end
  }
}
