import {createServer} from 'node:http'
import {WebSocketServer} from 'ws'
import {Hub} from '../server/hub.js'
import {serveScene} from './serve-scene.js'
const server=createServer(serveScene)
const port=Number(process.env.PORT||5173)
const hub=new Hub()
const sockets=new WebSocketServer({server,path:'/presence',maxPayload:200,
  verifyClient:({origin})=>['http://127.0.0.1:'+port,'http://localhost:'+port].includes(origin)})
sockets.on('connection',socket=>{
  if(!hub.add(socket)){socket.close(1013);return}
  socket.on("error",()=>socket.terminate())
  socket.on("close",()=>hub.drop(socket))
  socket.on("message",(data,binary)=>hub.message(socket,binary?null:data.toString()))
})
setInterval(()=>hub.sweep(),1000).unref()
server.listen(port,'127.0.0.1',()=>console.log('Last Train · http://127.0.0.1:'+port+'/ · Cycle · http://127.0.0.1:'+port+'/cycle/ · Lantern Trail · http://127.0.0.1:'+port+'/trail/ · Maple Street · http://127.0.0.1:'+port+'/maple/'))
