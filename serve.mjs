import http from 'node:http'
import { networkInterfaces } from 'node:os'
import { createReadStream, readdirSync, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join, extname } from 'node:path'

const port = 1225
const root = fileURLToPath(new URL('./public/',import.meta.url))
const files = new Map()
const types = {
  '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8',
  '.js':'text/javascript; charset=utf-8', '.mjs':'text/javascript; charset=utf-8',
  '.wasm':'application/wasm', '.mp3':'audio/mpeg', '.woff2':'font/woff2',
  '.svg':'image/svg+xml', '.txt':'text/plain; charset=utf-8'
}
function index(dir,prefix=''){
  for(const entry of readdirSync(dir,{withFileTypes:true})){
    if(entry.name.startsWith('.'))continue
    const path=join(dir,entry.name), url=prefix+'/'+entry.name
    if(entry.isDirectory())index(path,url)
    else if(entry.isFile())files.set(url,path)
  }
}
index(root)
files.set('/',files.get('/index.html'))
const adapters=Object.entries(networkInterfaces())
  .filter(([name])=>!/virtual|vmware|vpn|vEthernet|tailscale|docker|loopback|zerotier|wsl/i.test(name))
  .flatMap(([,list])=>list.filter(n=>n.family==='IPv4'&&!n.internal&&/^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(n.address)))
const hosts=['127.0.0.1',...adapters.map(a=>a.address)]

function serve(req,res){
  const path=req.url.split('?')[0]
  const local=req.socket.localAddress==='127.0.0.1'
  const host=req.headers.host?.split(':')[0]
  if(!hosts.includes(host)&&host!=='localhost')return res.writeHead(403).end()
  if(local && req.socket.remoteAddress==='127.0.0.1' && path==='/__stop' && req.method==='POST' && req.headers['x-starlit-local']==='stop'){
    res.writeHead(204).end()
    for(const s of servers)s.close()
    setTimeout(()=>process.exit(0),350).unref()
    return
  }
  if(req.method!=='GET'&&req.method!=='HEAD')return res.writeHead(405).end()
  const file=files.get(path)
  if(!file)return res.writeHead(404).end()
  res.setHeader('Content-Type',types[extname(file)]||'application/octet-stream')
  res.setHeader('Cache-Control','no-cache')
  res.setHeader('X-Content-Type-Options','nosniff')
  // iOS Safari probes the media URL with a byte range before it plays.
  const size=statSync(file,{throwIfNoEntry:false})?.size
  if(size===undefined)return res.writeHead(404).end()
  const match=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range||'')
  const start=match?Number(match[1]):0
  const end=match?.[2]?Math.min(size-1,Number(match[2])):size-1
  if(start>end)return res.writeHead(416,{'Content-Range':'bytes */'+size}).end()
  res.setHeader('Accept-Ranges','bytes')
  res.setHeader('Content-Length',end-start+1)
  if(match){
    res.statusCode=206
    res.setHeader('Content-Range','bytes '+start+'-'+end+'/'+size)
  }
  if(req.method==='HEAD')return res.end()
  const stream=createReadStream(file,{start,end})
  stream.on('error',()=>{if(!res.headersSent)res.writeHead(404);res.end()})
  res.on('close',()=>stream.destroy())
  stream.pipe(res)
}
const servers=[]
if(process.argv.includes('--stop')){
  const req=http.request({host:'127.0.0.1',port,method:'POST',path:'/__stop',headers:{'X-Starlit-Local':'stop'}},res=>{
    console.log(res.statusCode===204?'预览已停止。':'未找到圣诞树预览。')
    res.resume()
  })
  req.on('error',()=>console.log('预览未启动。'))
  req.end()
}else{
  for(const host of hosts){
    const server=http.createServer(serve)
    servers.push(server)
    server.on('error',error=>{
      console.error(host+' 无法启动，'+(error.code==='EADDRINUSE'?'端口已占用。若已启动，请直接访问下方地址或先运行 stop-lan.cmd。':error.message))
      console.log('http://'+host+':'+port+'/')
      process.exitCode=1
    })
    server.listen(port,host,()=>console.log((host==='127.0.0.1'?'电脑本机  ':'同一局域网  ')+'http://'+host+':'+port+'/'))
  }
  if(!adapters.length)console.log('未发现可用的局域网 IPv4 地址。请连接 Wi-Fi 或网线后重启。')
  console.log('保持窗口开启。按 Ctrl+C 或双击 stop-lan.cmd 停止预览。')
  console.log('摄像头手势请在电脑本机或 HTTPS 网站测试。')
}
