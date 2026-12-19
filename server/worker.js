import {Hub} from './hub.js'

// Installed screensavers are hosted in Steam's mapped HTTPS browser.
// Permit only that origin family or one explicitly configured staging site.
export function allowedOrigin(origin,extra){
  return !!origin && (/^https:\/\/uioverride-[a-z0-9+%._-]+\.steamscreensavers\.host$/i.test(origin)
    || (origin===extra && origin.startsWith('https://')))
}
export default {
  async fetch(request,env){
    const url=new URL(request.url)
    if(request.method!=='GET')return new Response(null,{status:405})
    if(url.pathname==='/health')return Response.json({service:'last-train',protocol:1})
    if(url.pathname!=='/presence' || url.search)return new Response(null,{status:404})
    if(request.headers.get('Upgrade')?.toLowerCase()!=='websocket')
      return new Response(null,{status:426})
    if(!allowedOrigin(request.headers.get('Origin'),env.STAGING_ORIGIN))
      return new Response(null,{status:403})
    const key=request.headers.get('CF-Connecting-IP')
    if(!key || !(await env.JOINS.limit({key})).success)
      return new Response(null,{status:429})
    return env.SKYLINE.get(env.SKYLINE.idFromName('world-v1')).fetch(request)
  }
}

export class Skyline {
  constructor(ctx){
    this.ctx=ctx
    this.hub=new Hub()
    for(const ws of ctx.getWebSockets()){
      const a=ws.deserializeAttachment()
      if(a && ws.readyState===1)this.hub.add(ws,a)
    }
    this.hub.sweep()
  }
  async fetch(){
    const pair=new WebSocketPair()
    const [client,server]=Object.values(pair)
    this.ctx.acceptWebSocket(server)
    if(!this.hub.add(server)){
      server.close(1013)
      return new Response(null,{status:503})
    }
    const alarm=await this.ctx.storage.getAlarm()
    const next=this.hub.nextDeadline()
    if(Number.isFinite(next) && (alarm===null || alarm>next))await this.ctx.storage.setAlarm(next)
    return new Response(null,{status:101,webSocket:client})
  }
  webSocketMessage(ws,data){this.hub.message(ws,data)}
  webSocketClose(ws,code){
    this.hub.drop(ws)
    if(code!==1006 && ws.readyState!==3)ws.close()
  }
  webSocketError(ws){this.hub.drop(ws,1011)}
  async alarm(){
    this.hub.sweep()
    const next=this.hub.nextDeadline()
    if(Number.isFinite(next))await this.ctx.storage.setAlarm(next)
  }
}
