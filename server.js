/**
 * 阿东的圣诞屋 - 零依赖 Node.js 服务器
 * 运行:  node server.js        (需要 Node.js >= 16)
 * 环境变量:
 *   PORT       监听端口, 默认 3000
 *   ADMIN_KEY  管理密码(用于删除照片/礼物/祝福), 默认 adong2026, 上线前务必修改
 */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = parseInt(process.env.PORT || '3000', 10);
const ADMIN_KEY = process.env.ADMIN_KEY || 'adong2026';
const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, 'public');
const DATA_DIR = path.join(ROOT, 'data');
const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
const DB_FILE = path.join(DATA_DIR, 'db.json');

const MAX_BODY = 4 * 1024 * 1024;        // 请求体上限 4MB
const MAX_IMAGE = 2.5 * 1024 * 1024;     // 单张图片上限 2.5MB
const MAX_PHOTOS = 300;
const MAX_GIFTS = 200;
const MAX_WISHES = 500;

fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// ---------------- 数据存储 ----------------
let db = { photos: [], gifts: [], wishes: [], stats: { visits: 0, santaSeen: 0, hearts: 0 } };
try {
  if (fs.existsSync(DB_FILE)) db = Object.assign(db, JSON.parse(fs.readFileSync(DB_FILE, 'utf8')));
} catch (e) { console.error('读取数据库失败, 使用空数据:', e.message); }

let saveTimer = null;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const tmp = DB_FILE + '.tmp';
    fs.writeFile(tmp, JSON.stringify(db), (err) => {
      if (err) return console.error('保存失败', err);
      fs.rename(tmp, DB_FILE, (e) => e && console.error('保存失败', e));
    });
  }, 300);
}

const uid = () => crypto.randomBytes(6).toString('hex');
const clean = (s, max) => String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);

// ---------------- 限流 ----------------
const buckets = new Map();
function limited(ip, key, ms) {
  const k = ip + '|' + key;
  const now = Date.now();
  const last = buckets.get(k) || 0;
  if (now - last < ms) return Math.ceil((ms - (now - last)) / 1000);
  buckets.set(k, now);
  return 0;
}
setInterval(() => { const t = Date.now() - 3600e3; for (const [k, v] of buckets) if (v < t) buckets.delete(k); }, 600e3);

// ---------------- 实时推送 (SSE) ----------------
const clients = new Map(); // res -> {cid,name,avatar}
const chats = []; // 内存态聊天, 重启清空
function broadcast(type, data) {
  const msg = `event: ${type}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const c of clients.keys()) { try { c.write(msg); } catch (e) {} }
}
function broadcastOnline() { broadcast('online', { count: clients.size, players: [...clients.values()] }); }
setInterval(() => { for (const c of clients.keys()) { try { c.write(': ping\n\n'); } catch (e) {} } }, 25000);

// ---------------- 工具 ----------------
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2'
};

function getIP(req) {
  return (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress || '?';
}
function json(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(body);
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY) { reject(new Error('内容太大了')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}); }
      catch (e) { reject(new Error('数据格式错误')); }
    });
    req.on('error', reject);
  });
}
function serveFile(res, file, cacheSecs) {
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('404'); }
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
      'Content-Length': st.size,
      'Cache-Control': cacheSecs ? `public, max-age=${cacheSecs}` : 'no-cache'
    });
    fs.createReadStream(file).pipe(res);
  });
}

// 在树上分配一个挂照片的位置 (圆锥面, 高度 0~1, 角度)
function treeSlot() {
  const h = 0.12 + Math.random() * 0.68;
  return { h: +h.toFixed(3), a: +(Math.random() * Math.PI * 2).toFixed(3) };
}

// ---------------- 路由 ----------------
async function api(req, res, url) {
  const ip = getIP(req);
  const p = url.pathname;
  const m = req.method;

  if (p === '/api/events' && m === 'GET') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform',
      'Connection': 'keep-alive', 'X-Accel-Buffering': 'no'
    });
    res.write('retry: 3000\n\n');
    const player = { cid: clean(url.searchParams.get('cid'), 20), name: clean(url.searchParams.get('name'), 20) || '神秘访客', avatar: ['🎄','⛄','🦌','🎅','🔔','🍪','⭐','🧦'].includes(url.searchParams.get('avatar')) ? url.searchParams.get('avatar') : '🎄' };
    clients.set(res, player);
    broadcastOnline();
    broadcast('join', player);
    req.on('close', () => { clients.delete(res); broadcastOnline(); broadcast('leave', player); });
    return;
  }

  if (p === '/api/state' && m === 'GET') {
    db.stats.visits++; save();
    return json(res, 200, {
      photos: db.photos, gifts: db.gifts, wishes: db.wishes.slice(-80),
      stats: db.stats, online: clients.size, players: [...clients.values()], chats: chats.slice(-50)
    });
  }

  if (p === '/api/photo' && m === 'POST') {
    const wait = limited(ip, 'photo', 15000);
    if (wait) return json(res, 429, { error: `挂得太快啦, ${wait} 秒后再试` });
    const b = await readBody(req);
    const mt = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(b.image || '');
    if (!mt) return json(res, 400, { error: '只支持 jpg / png / webp 图片' });
    const buf = Buffer.from(mt[2], 'base64');
    if (buf.length > MAX_IMAGE) return json(res, 400, { error: '图片太大了' });
    // 校验文件头
    const ok = (buf[0] === 0xff && buf[1] === 0xd8) || (buf[0] === 0x89 && buf[1] === 0x50) || (buf.slice(8, 12).toString() === 'WEBP');
    if (!ok) return json(res, 400, { error: '图片文件无效' });
    const id = uid();
    const ext = mt[1] === 'jpeg' ? 'jpg' : mt[1];
    const fname = `${id}.${ext}`;
    fs.writeFileSync(path.join(UPLOAD_DIR, fname), buf);
    const photo = {
      id, url: `/uploads/${fname}`, name: clean(b.name, 20) || '神秘访客',
      caption: clean(b.caption, 80), likes: 0, time: Date.now(), ...treeSlot(),
      frame: ['gold', 'red', 'green', 'silver'].includes(b.frame) ? b.frame : 'gold'
    };
    db.photos.push(photo);
    while (db.photos.length > MAX_PHOTOS) {
      const old = db.photos.shift();
      fs.unlink(path.join(UPLOAD_DIR, path.basename(old.url)), () => {});
      broadcast('photo:remove', { id: old.id });
    }
    save();
    broadcast('photo:add', photo);
    return json(res, 200, photo);
  }

  let mm;
  if ((mm = /^\/api\/photo\/([a-f0-9]+)\/like$/.exec(p)) && m === 'POST') {
    if (limited(ip, 'like' + mm[1], 3000)) return json(res, 429, { error: '慢一点点~' });
    const ph = db.photos.find((x) => x.id === mm[1]);
    if (!ph) return json(res, 404, { error: '照片不存在' });
    ph.likes++; save();
    broadcast('photo:like', { id: ph.id, likes: ph.likes });
    return json(res, 200, { likes: ph.likes });
  }

  if (p === '/api/gift' && m === 'POST') {
    const wait = limited(ip, 'gift', 10000);
    if (wait) return json(res, 429, { error: `礼物太多啦, ${wait} 秒后再放` });
    const b = await readBody(req);
    const msg = clean(b.message, 200);
    if (!msg) return json(res, 400, { error: '给礼物写一句话吧' });
    const gift = {
      id: uid(), from: clean(b.from, 20) || '神秘人', to: clean(b.to, 20) || '所有人',
      message: msg, emoji: clean(b.emoji, 4) || '🎁',
      color: /^#[0-9a-fA-F]{6}$/.test(b.color) ? b.color : '#c0392b',
      ribbon: /^#[0-9a-fA-F]{6}$/.test(b.ribbon) ? b.ribbon : '#f1c40f',
      size: Math.min(1.4, Math.max(0.7, Number(b.size) || 1)),
      opens: 0, time: Date.now(),
      x: +((Math.random() - 0.5) * 2).toFixed(3), z: +((Math.random() - 0.5) * 2).toFixed(3)
    };
    db.gifts.push(gift);
    while (db.gifts.length > MAX_GIFTS) broadcast('gift:remove', { id: db.gifts.shift().id });
    save();
    broadcast('gift:add', gift);
    return json(res, 200, gift);
  }

  if ((mm = /^\/api\/gift\/([a-f0-9]+)\/open$/.exec(p)) && m === 'POST') {
    const g = db.gifts.find((x) => x.id === mm[1]);
    if (!g) return json(res, 404, { error: '礼物不见了' });
    if (!limited(ip, 'open' + g.id, 5000)) { g.opens++; save(); broadcast('gift:open', { id: g.id, opens: g.opens }); }
    return json(res, 200, g);
  }

  if (p === '/api/wish' && m === 'POST') {
    const wait = limited(ip, 'wish', 3000);
    if (wait) return json(res, 429, { error: `说得太快啦, ${wait} 秒后再说` });
    const b = await readBody(req);
    const text = clean(b.text, 60);
    if (!text) return json(res, 400, { error: '写点什么吧' });
    const w = { id: uid(), name: clean(b.name, 20) || '路过的人', text, time: Date.now() };
    db.wishes.push(w);
    if (db.wishes.length > MAX_WISHES) db.wishes.splice(0, db.wishes.length - MAX_WISHES);
    save();
    broadcast('wish', w);
    return json(res, 200, w);
  }

  if (p === '/api/chat' && m === 'POST') {
    const wait = limited(ip, 'chat', 1200);
    if (wait) return json(res, 429, { error: `说得太快啦, ${wait} 秒后再说` });
    const b = await readBody(req);
    const text = clean(b.text, 80);
    if (!text) return json(res, 400, { error: '写点什么吧' });
    const c = { id: uid(), cid: clean(b.cid, 20), name: clean(b.name, 20) || '路过的人', avatar: clean(b.avatar, 4) || '🎄', text, time: Date.now() };
    chats.push(c); if (chats.length > 100) chats.splice(0, chats.length - 100);
    broadcast('chat', c);
    return json(res, 200, c);
  }

  // 实时互动: 表情 / 摇树 / 烟花 (不存储, 只广播)
  if (p === '/api/react' && m === 'POST') {
    if (limited(ip, 'react', 400)) return json(res, 429, { error: 'slow' });
    const b = await readBody(req);
    const kind = ['emoji', 'shake', 'firework', 'snowball', 'heart'].includes(b.kind) ? b.kind : 'emoji';
    const emoji = ['❤️', '🎄', '⛄', '✨', '🔔', '🦌', '🍪', '😱'].includes(b.emoji) ? b.emoji : '❤️';
    if (kind === 'heart') { db.stats.hearts = (db.stats.hearts || 0) + 1; save(); }
    broadcast('react', { kind, emoji, cid: clean(b.cid, 20), name: clean(b.name, 20), hearts: db.stats.hearts || 0, x: Math.min(1, Math.max(0, Number(b.x) || 0.5)), y: Math.min(1, Math.max(0, Number(b.y) || 0.5)) });
    return json(res, 200, { ok: true });
  }

  if (p === '/api/santa' && m === 'POST') {
    if (!limited(ip, 'santa', 20000)) { db.stats.santaSeen++; save(); }
    return json(res, 200, { santaSeen: db.stats.santaSeen });
  }

  // 管理: 删除  DELETE /api/admin/(photo|gift|wish)/:id   头 x-admin-key
  if ((mm = /^\/api\/admin\/(photo|gift|wish)\/([a-f0-9]+)$/.exec(p)) && m === 'DELETE') {
    const key = req.headers['x-admin-key'] || url.searchParams.get('key');
    if (key !== ADMIN_KEY) return json(res, 403, { error: '管理密码错误' });
    const list = mm[1] === 'photo' ? db.photos : mm[1] === 'gift' ? db.gifts : db.wishes;
    const i = list.findIndex((x) => x.id === mm[2]);
    if (i < 0) return json(res, 404, { error: '不存在' });
    const [item] = list.splice(i, 1);
    if (mm[1] === 'photo') fs.unlink(path.join(UPLOAD_DIR, path.basename(item.url)), () => {});
    save();
    broadcast(mm[1] + ':remove', { id: item.id });
    return json(res, 200, { ok: true });
  }

  json(res, 404, { error: 'not found' });
}

const server = http.createServer(async (req, res) => {
  let url;
  try { url = new URL(req.url, 'http://x'); } catch (e) { res.writeHead(400); return res.end(); }
  try {
    if (url.pathname.startsWith('/api/')) return await api(req, res, url);
    if (url.pathname.startsWith('/uploads/')) {
      return serveFile(res, path.join(UPLOAD_DIR, path.basename(url.pathname)), 86400 * 30);
    }
    let rel = decodeURIComponent(url.pathname);
    if (rel === '/' || rel === '') rel = '/index.html';
    const file = path.normalize(path.join(PUBLIC_DIR, rel));
    if (!file.startsWith(PUBLIC_DIR)) { res.writeHead(403); return res.end(); }
    serveFile(res, file, rel.startsWith('/vendor/') ? 86400 * 7 : 0);
  } catch (e) {
    if (!res.headersSent) json(res, 400, { error: e.message || '出错了' });
  }
});

server.listen(PORT, () => {
  console.log(`🎄 阿东的圣诞屋已启动:  http://localhost:${PORT}`);
  if (ADMIN_KEY === 'adong2026') console.log('⚠️  提示: 请设置环境变量 ADMIN_KEY 修改默认管理密码');
});
