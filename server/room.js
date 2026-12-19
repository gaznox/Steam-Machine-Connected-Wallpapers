// All tiers share the same population. Only counts and the recipient's
// position leave this room. In particular, other viewers never see tokens.
export const LEASE_MS=30_000
export const GRACE_MS=5_000
export const MAX_MEMBERS=1024
export const TIERS=[32,64,100]
export const validToken=t=>typeof t==='string' &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(t)

export class Room {
  constructor(sizes=TIERS,notify=room=>room.broadcast()){
    this.tiers=new Map(sizes.map(size=>[size,Array(size).fill(0)]))
    this.members=new Map()
    this.notify=notify
  }
  send(m){
    m.send?.(this.tiers.get(m.size),m.positions.get(m.size))
  }
  broadcast(){
    for(const m of this.members.values())this.send(m)
  }
  enter(token,size,send,now,restore=null){
    if(!this.tiers.has(size)||!validToken(token))throw Error('Invalid lease')
    const prior=this.members.get(token)
    if(!prior && this.members.size>=MAX_MEMBERS)throw Error('Full room')
    const positions=prior?.positions || new Map()
    if(!prior){
      for(const [tier,counts] of this.tiers){
        const index=restore?.positions[tier] ?? counts.indexOf(Math.min(...counts))
        if(!Number.isInteger(index)||index<0||index>=tier)throw Error('Unknown position')
        positions.set(tier,index)
      }
      for(const [tier,index] of positions)this.tiers.get(tier)[index]++
    }
    const m={positions,send,size,expires:restore?.expires ?? now+LEASE_MS}
    this.members.set(token,m)
    if(!restore)this.notify(this)
    const current=()=>this.members.get(token)===m
    return {
      current,
      snapshot:()=>({token,size,expires:m.expires,positions:Object.fromEntries(positions)}),
      renew:time=>{
        if(!current() || !m.send || time>=m.expires)return false
        m.expires=time+LEASE_MS
        this.send(m)
        return true
      },
      lost:time=>{
        if(!current())return
        m.send=null
        m.expires=Math.min(m.expires,time+GRACE_MS)
      },
      leave:()=>{if(current()){this.release(token);this.notify(this)}}
    }
  }
  release(token){
    const m=this.members.get(token)
    if(!m)return
    for(const [tier,i] of m.positions)this.tiers.get(tier)[i]--
    this.members.delete(token)
  }
  sweep(now){
    const total=this.members.size
    for(const [token,m] of this.members)if(m.expires<=now)this.release(token)
    if(total!==this.members.size)this.notify(this)
  }
}
