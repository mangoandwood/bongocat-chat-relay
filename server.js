import { createServer } from 'node:http'
import { WebSocketServer } from 'ws'

const port = Number(process.env.PORT || 8787)
const rooms = new Map()
const server = createServer((request, response) => {
  response.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' })
  response.end('BongoCat chat relay is running.')
})
const wss = new WebSocketServer({ server, maxPayload: 16 * 1024 })

wss.on('connection', (socket, request) => {
  const url = new URL(request.url, `http://${request.headers.host}`)
  const room = url.searchParams.get('room')?.trim()
  if (!room || room.length > 48) return socket.close(1008, 'Invalid room')

  if (!rooms.has(room)) rooms.set(room, new Set())
  const peers = rooms.get(room)
  if (peers.size >= 2) return socket.close(1008, 'Room is full')
  peers.add(socket)

  socket.on('message', (data) => {
    let message
    try {
      message = JSON.parse(data.toString())
    } catch {
      return
    }
    if (message.room !== room || typeof message.text !== 'string' || message.text.length > 2000) return
    const payload = JSON.stringify(message)
    for (const peer of peers) {
      if (peer !== socket && peer.readyState === peer.OPEN) peer.send(payload)
    }
  })

  socket.on('close', () => {
    peers.delete(socket)
    if (!peers.size) rooms.delete(room)
  })
})

server.listen(port, '0.0.0.0', () => {
  console.log(`BongoCat chat relay listening on port ${port}`)
})
