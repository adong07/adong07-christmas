import {mkdirSync} from 'node:fs'
import {join} from 'node:path'

// Visitor log: in-memory ring buffer + local SQLite when available.
// On Render free tier the disk is ephemeral, so records reset on restart/redeploy.
const MAX = 500
const memory = []
let db = null
try {
  const dir = process.env.DATA_DIR || 'data'
  mkdirSync(dir, {recursive: true})
  const {DatabaseSync} = await import('node:sqlite')
  db = new DatabaseSync(join(dir, 'visitors.sqlite'))
  db.exec('CREATE TABLE IF NOT EXISTS visitors (id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT, ip TEXT, name TEXT, room INTEGER, ua TEXT)')
  const rows = db.prepare('SELECT at,ip,name,room,ua FROM visitors ORDER BY id DESC LIMIT ?').all(MAX)
  memory.push(...rows.reverse())
} catch { db = null }

export function clientIp(req) {
  const fwd = req?.headers?.['x-forwarded-for']
  const raw = (typeof fwd === 'string' && fwd.split(',')[0].trim()) || req?.socket?.remoteAddress || ''
  return raw.replace(/^::ffff:/, '').slice(0, 64)
}

export function shortUa(ua = '') {
  const os = /Android/i.test(ua) ? 'Android' : /iPhone|iPad/i.test(ua) ? 'iOS' :
    /Windows/i.test(ua) ? 'Windows' : /Macintosh/i.test(ua) ? 'macOS' : /Linux/i.test(ua) ? 'Linux' : '未知系统'
  const browser = /MicroMessenger/i.test(ua) ? '微信' : /Edg\//i.test(ua) ? 'Edge' :
    /Chrome\//i.test(ua) ? 'Chrome' : /Safari\//i.test(ua) ? 'Safari' : /Firefox\//i.test(ua) ? 'Firefox' : '未知浏览器'
  return os + ' · ' + browser
}

export function recordVisitor({ip, name, room, ua}) {
  const entry = {at: new Date().toISOString(), ip: ip || '', name: name || '', room: room || null, ua: shortUa(ua)}
  memory.push(entry)
  if (memory.length > MAX) memory.splice(0, memory.length - MAX)
  try {
    db?.prepare('INSERT INTO visitors (at,ip,name,room,ua) VALUES (?,?,?,?,?)')
      .run(entry.at, entry.ip, entry.name, entry.room, entry.ua)
    db?.exec(`DELETE FROM visitors WHERE id NOT IN (SELECT id FROM visitors ORDER BY id DESC LIMIT ${MAX})`)
  } catch {}
  return entry
}

export function listVisitors(limit = 100) {
  const n = Math.max(1, Math.min(MAX, parseInt(limit) || 100))
  return memory.slice(-n).reverse()
}
