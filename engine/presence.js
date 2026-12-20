function token(){
  if(globalThis.crypto?.randomUUID)return crypto.randomUUID()
  if(!globalThis.crypto?.getRandomValues)return null
  const bytes=crypto.getRandomValues(new Uint8Array(16))
  bytes[6]=bytes[6]&15|64
  bytes[8]=bytes[8]&63|128
  return Array.from(bytes,(b,i)=>([4,6,8,10].includes(i)?'-':'')+b.toString(16).padStart(2,'0')).join('')
}

// A handshake only lives for this activation. Tick is driven exclusively by
// visible animation frames. A stalled WebSocket can't stall the artwork.
export function join(url,size,onState,connect=u=>new WebSocket(u),onOffline){
  const id=token()
  let socket,renew=0,retry=0,backoff=1000,expires=0,closed=false
  let time=0,deadline=0
  function disconnect(){
    const old=socket
    socket=null
    try{old?.close()}catch{}
  }
  function fail(){
    disconnect()
    retry=time+backoff*(.85+Math.random()*.3)
    backoff=Math.min(20000,backoff*2)
    if(!expires)onOffline?.()
  }
  function send(message){
    try{socket.send(message)}catch{fail()}
  }
  return {
    tick(now){
      if(closed || !id)return
      time=now
      if(expires && now>=expires){
        expires=0
        onState(null)
        if(socket)fail()
      }
      if(socket && deadline && now>=deadline)fail()
      if(!socket && now>=retry){
        let ws
        try{ws=socket=connect(url)}catch{fail();return}
        deadline=now+8000
        renew=Infinity
        ws.onopen=()=>{
          if(ws!==socket)return
          send(JSON.stringify({v:1,token:id,size}))
          renew=time+10000
        }
        ws.onmessage=({data})=>{
          if(ws!==socket || typeof data!=='string' || data.length>4096)return
          let msg
          try{msg=JSON.parse(data)}catch{return}
          const {counts,self}=msg||{}
          if(msg?.v!==1 || !Array.isArray(counts)||counts.length!==size ||
             counts.some(n=>!Number.isSafeInteger(n)||n<0||n>1024) ||
             !Number.isInteger(self)||!counts[self])return
          deadline=0
          expires=time+30000
          backoff=1000
          onState(counts,self)
        }
        ws.onclose=()=>{if(socket===ws)fail()}
        ws.onerror=()=>{if(socket===ws)fail()}
      }
      if(socket?.readyState===1 && now>=renew){
        send('renew')
        renew=now+10000
      }
    },
    close(){
      closed=true
      if(socket?.readyState===1)send('leave')
      disconnect()
    }
  }
}
