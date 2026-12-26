/* A stand-in for Cloud Firestore, for testing accounts on your own computer without Java or a real project.
   It keeps everything in memory, speaks the small part of the REST interface that js/cloud.js uses, and applies
   the same ownership rule as firestore.rules. Start it next to the Firebase Auth emulator; see README.md.

   GET  /dump          everything that is stored
   POST /mode/offline  every request fails, as without a connection   (/mode/online switches back) */
import http from 'node:http';

const docs = new Map(), PORT = +(process.argv[2] || 8080);
let clock = 0, mode = 'online';
const stamp = () => new Date(Date.UTC(2026, 0, 1) + ++clock * 1000).toISOString().replace('.000Z', '.000000Z');
const uidOf = req => { try { return JSON.parse(Buffer.from((req.headers.authorization || '').split('.')[1], 'base64url')).user_id; } catch (e) { return null; } };
const mine = (uid, name) => !!uid && name.split('/documents/')[1].startsWith('users/' + uid) && ['', '/'].includes(name.split('/documents/')[1].slice(6 + uid.length, 7 + uid.length));
const fail = (res, code, status) => { res.writeHead(code, {'content-type': 'application/json'}); res.end(JSON.stringify({error: {code, status, message: status}})); };
const okShape = d => { const f = d.fields || {}, k = Object.keys(f).sort().join(); return (k === 'at,j,rev,v' || k === 'at,j,v') && typeof f.j.stringValue === 'string' && f.j.stringValue.length < 900000; };

http.createServer(async (req, res) => {
  res.setHeader('access-control-allow-origin', '*'); res.setHeader('access-control-allow-headers', '*, authorization, content-type, x-goog-api-client, x-goog-request-params, google-cloud-resource-prefix, x-firebase-gmpid, x-firebase-appcheck'); res.setHeader('access-control-allow-methods', '*');
  if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }
  if (req.url === '/dump') { res.writeHead(200, {'content-type': 'application/json'}); res.end(JSON.stringify(Object.fromEntries([...docs].map(([k, d]) => [k.split('/documents/')[1], d.fields])))); return; }
  if (req.url.startsWith('/mode/')) { mode = req.url.slice(6); res.writeHead(204); res.end(); return; }
  if (mode === 'offline') { req.socket.destroy(); return; }
  let body = ''; for await (const c of req) body += c;
  const q = JSON.parse(body || '{}'), uid = uidOf(req), url = decodeURIComponent(req.url.split('?')[0]), send = o => { res.writeHead(200, {'content-type': 'application/json'}); res.end(JSON.stringify(o)); };
  if (url.endsWith(':batchGet')) {
    if (!q.documents.every(n => mine(uid, n))) return fail(res, 403, 'PERMISSION_DENIED');
    return send(q.documents.map(n => docs.has(n) ? {found: docs.get(n), readTime: stamp()} : {missing: n, readTime: stamp()}));
  }
  if (url.endsWith(':commit')) {
    for (const w of q.writes || []) {
      const n = w.update ? w.update.name : w.delete || w.verify, d = docs.get(n), c = w.currentDocument || {};
      if (!mine(uid, n) || (w.update && !okShape(w.update))) return fail(res, 403, 'PERMISSION_DENIED');
      if ((c.exists === true && !d) || (c.exists === false && d) || (c.updateTime && (!d || Date.parse(d.updateTime) !== Date.parse(c.updateTime)))) return fail(res, 400, 'FAILED_PRECONDITION');
    }
    const t = stamp();
    for (const w of q.writes || []) { if (w.update) docs.set(w.update.name, {name: w.update.name, fields: w.update.fields, createTime: (docs.get(w.update.name) || {createTime: t}).createTime, updateTime: t}); else if (w.delete) docs.delete(w.delete); }
    return send({writeResults: (q.writes || []).map(() => ({updateTime: t})), commitTime: t});
  }
  if (url.endsWith(':runQuery')) {
    const parent = url.slice(url.indexOf('/v1/') + 4, -':runQuery'.length), col = q.structuredQuery.from[0].collectionId;
    if (!mine(uid, parent)) return fail(res, 403, 'PERMISSION_DENIED');
    const hit = [...docs].filter(([k]) => k.startsWith(parent + '/' + col + '/') && !k.slice((parent + '/' + col + '/').length).includes('/'));
    return send(hit.length ? hit.map(([, d]) => ({document: d, readTime: stamp()})) : [{readTime: stamp()}]);
  }
  fail(res, 404, 'NOT_FOUND');
}).listen(PORT, '127.0.0.1', () => console.log('Stand-in database on http://127.0.0.1:' + PORT));
