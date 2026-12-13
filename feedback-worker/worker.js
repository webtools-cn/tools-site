const ALLOWED_ORIGINS = new Set([
  'https://free-toolbase.com',
  'https://www.free-toolbase.com',
  'http://localhost:8000',
  'http://127.0.0.1:8000'
]);

const TYPES = new Set(['bug', 'slow', 'error', 'idea', 'other']);
const MAX_BODY = 8192;
const DAILY_LIMIT = 20;

function corsFor(origin) {
  const h = {
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin'
  };
  if (origin && ALLOWED_ORIGINS.has(origin)) h['Access-Control-Allow-Origin'] = origin;
  return h;
}

function json(data, status, cors) {
  return new Response(JSON.stringify(data), {
    status,
    headers: Object.assign({ 'Content-Type': 'application/json; charset=utf-8' }, cors)
  });
}

function str(v, max) {
  return typeof v === 'string' ? v.trim().slice(0, max) : '';
}

function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

function authed(request, env) {
  const h = request.headers.get('Authorization') || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : '';
  return Boolean(env.ADMIN_TOKEN) && safeEqual(token, env.ADMIN_TOKEN);
}

function csvCell(v) {
  const s = v === null || v === undefined ? '' : String(v);
  return '"' + s.replace(/"/g, '""') + '"';
}

async function sha256Hex(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf), b => b.toString(16).padStart(2, '0')).join('');
}

async function handleFeedback(request, env, cors) {
  if (!env.DB) {
    return json({ ok: false, error: 'db_not_bound' }, 500, cors);
  }

  const len = Number(request.headers.get('Content-Length') || 0);
  if (len > MAX_BODY) {
    return json({ ok: false, error: 'too_large' }, 413, cors);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: 'bad_json' }, 400, cors);
  }

  if (str(body.hp, 100)) {
    return json({ ok: true }, 200, cors);
  }

  const type = TYPES.has(body.type) ? body.type : 'other';
  const message = str(body.message, 1000);
  const email = str(body.email, 254);
  const page = str(body.page, 200);
  const title = str(body.title, 200);
  const lang = body.lang === 'en' ? 'en' : 'zh';
  const ua = str(body.ua, 300);

  if (!page.startsWith('/')) {
    return json({ ok: false, error: 'bad_page' }, 400, cors);
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return json({ ok: false, error: 'bad_email' }, 400, cors);
  }
  if (!message && type === 'other') {
    return json({ ok: false, error: 'empty' }, 400, cors);
  }

  const ip = request.headers.get('CF-Connecting-IP') || '0.0.0.0';
  const day = new Date().toISOString().slice(0, 10);
  const salt = env.IP_SALT || 'ftb-feedback';
  const ipHash = (await sha256Hex(`${ip}|${day}|${salt}`)).slice(0, 32);

  try {
    const todayStart = `${day}T00:00:00Z`;
    const row = await env.DB.prepare(
      'SELECT COUNT(*) AS c FROM feedback WHERE ip_hash = ?1 AND created_at >= ?2'
    ).bind(ipHash, todayStart).first();

    if (row && row.c >= DAILY_LIMIT) {
      return json({ ok: false, error: 'rate_limited' }, 429, cors);
    }

    await env.DB.prepare(
      'INSERT INTO feedback (type, message, email, page, title, lang, ua, ip_hash) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)'
    ).bind(type, message, email || null, page, title, lang, ua, ipHash).run();
  } catch (e) {
    return json({ ok: false, error: 'db_error' }, 500, cors);
  }

  return json({ ok: true }, 200, cors);
}

async function handleAdminList(url, env) {
  const status = url.searchParams.get('status');
  const limit = Math.min(Number(url.searchParams.get('limit')) || 200, 500);
  let q = 'SELECT id, created_at, type, message, email, page, title, lang, ua, status FROM feedback';
  const args = [];
  if (status === 'new' || status === 'done') {
    q += ' WHERE status = ?1';
    args.push(status);
  }
  q += ' ORDER BY id DESC LIMIT ' + limit;
  try {
    const r = await env.DB.prepare(q).bind(...args).all();
    return json({ ok: true, rows: r.results }, 200, {});
  } catch {
    return json({ ok: false, error: 'db_error' }, 500, {});
  }
}

async function handleAdminStatus(request, env) {
  let b;
  try {
    b = await request.json();
  } catch {
    return json({ ok: false, error: 'bad_json' }, 400, {});
  }
  const id = Number(b && b.id);
  const status = b && b.status;
  if (!Number.isInteger(id) || (status !== 'new' && status !== 'done')) {
    return json({ ok: false, error: 'bad_input' }, 400, {});
  }
  try {
    await env.DB.prepare('UPDATE feedback SET status = ?1 WHERE id = ?2').bind(status, id).run();
    return json({ ok: true }, 200, {});
  } catch {
    return json({ ok: false, error: 'db_error' }, 500, {});
  }
}

async function handleAdminExport(env) {
  const header = ['id', 'created_at', 'type', 'status', 'lang', 'page', 'title', 'message', 'email', 'ua'];
  try {
    const r = await env.DB.prepare(
      'SELECT id, created_at, type, status, lang, page, title, message, email, ua FROM feedback ORDER BY id DESC LIMIT 5000'
    ).all();
    const lines = [header.join(',')];
    for (const row of r.results) lines.push(header.map(h => csvCell(row[h])).join(','));
    return new Response('\uFEFF' + lines.join('\r\n'), {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="feedback.csv"',
        'Cache-Control': 'no-store'
      }
    });
  } catch {
    return json({ ok: false, error: 'db_error' }, 500, {});
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get('Origin') || '';

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsFor(origin) });
    }

    if (request.method === 'GET' && (url.pathname === '/admin' || url.pathname === '/admin/')) {
      return new Response(ADMIN_HTML, {
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-store',
          'X-Robots-Tag': 'noindex, nofollow'
        }
      });
    }

    if (request.method === 'GET' && url.pathname === '/admin/list') {
      if (!authed(request, env)) return json({ ok: false, error: 'unauthorized' }, 401, {});
      return handleAdminList(url, env);
    }

    if (request.method === 'POST' && url.pathname === '/admin/status') {
      if (!authed(request, env)) return json({ ok: false, error: 'unauthorized' }, 401, {});
      return handleAdminStatus(request, env);
    }

    if (request.method === 'GET' && url.pathname === '/admin/export') {
      if (!authed(request, env)) return json({ ok: false, error: 'unauthorized' }, 401, {});
      return handleAdminExport(env);
    }

    if (request.method === 'GET' && url.pathname === '/health') {
      return json({ ok: true }, 200, corsFor(origin));
    }

    if (request.method !== 'POST' || url.pathname !== '/') {
      return json({ ok: false, error: 'not_found' }, 404, corsFor(origin));
    }

    return handleFeedback(request, env, corsFor(origin));
  }
};

const ADMIN_HTML = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="robots" content="noindex, nofollow">
<title>Free ToolBase · 反馈管理</title>
<style>
:root{--bg:#0f172a;--card:#1e293b;--border:rgba(148,163,184,.12);--text:#e2e8f0;--muted:#94a3b8;--primary:#06b6d4}
*{box-sizing:border-box;margin:0;padding:0}
body{background:var(--bg);color:var(--text);font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"PingFang SC","Microsoft YaHei",sans-serif;line-height:1.5}
.wrap{max-width:880px;margin:0 auto;padding:24px 16px}
h1{font-size:20px;margin-bottom:16px}
h1 span{color:var(--muted);font-size:13px;font-weight:400;margin-left:8px}
.card{background:var(--card);border:1px solid var(--border);border-radius:12px;padding:16px;margin-bottom:12px}
.login{max-width:380px;margin:12vh auto}
input[type=password]{width:100%;padding:10px 12px;border-radius:8px;border:1px solid rgba(148,163,184,.25);background:var(--bg);color:var(--text);font-size:14px;outline:none;margin-bottom:10px;font-family:inherit}
input[type=password]:focus{border-color:rgba(6,182,212,.5)}
.btn{padding:8px 14px;border-radius:8px;border:1px solid rgba(6,182,212,.35);background:rgba(6,182,212,.15);color:#22d3ee;font-size:13px;cursor:pointer;font-family:inherit}
.btn:hover{background:rgba(6,182,212,.25)}
.btn.ghost{border-color:var(--border);background:transparent;color:var(--muted)}
.btn.ghost:hover{color:var(--text);border-color:rgba(148,163,184,.35)}
.toolbar{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:16px}
.chip{padding:6px 12px;border-radius:999px;border:1px solid var(--border);background:transparent;color:var(--muted);font-size:13px;cursor:pointer;font-family:inherit}
.chip.on{background:rgba(6,182,212,.15);color:#22d3ee;border-color:rgba(6,182,212,.4)}
.spacer{flex:1}
.fb-item{border:1px solid var(--border);border-radius:10px;padding:12px 14px;margin-bottom:10px;background:var(--card)}
.fb-head{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:6px}
.badge{font-size:12px;padding:2px 8px;border-radius:999px;background:rgba(6,182,212,.15);color:#22d3ee}
.badge.done{background:rgba(34,197,94,.15);color:#4ade80}
.time{color:var(--muted);font-size:12px}
.fb-msg{white-space:pre-wrap;word-break:break-word;margin:6px 0}
.fb-meta{color:var(--muted);font-size:12px;display:flex;gap:14px;flex-wrap:wrap}
.fb-meta a{color:#22d3ee;text-decoration:none}
.fb-actions{margin-top:8px;display:flex;gap:8px}
.empty{color:var(--muted);text-align:center;padding:40px 0}
#err{color:#f87171;font-size:13px;margin-top:8px;min-height:18px}
</style>
</head>
<body>
<div class="wrap">
  <h1>Free ToolBase 反馈管理 <span id="sub"></span></h1>
  <div class="card login" id="loginCard">
    <input type="password" id="tokenInput" placeholder="管理令牌" autocomplete="current-password">
    <button class="btn" id="loginBtn">进入</button>
    <div id="err"></div>
  </div>
  <div id="main" hidden>
    <div class="toolbar">
      <button class="chip on" data-f="all">全部</button>
      <button class="chip" data-f="new">待处理</button>
      <button class="chip" data-f="done">已处理</button>
      <div class="spacer"></div>
      <button class="btn ghost" id="refreshBtn">刷新</button>
      <button class="btn ghost" id="exportBtn">导出 CSV</button>
      <button class="btn ghost" id="logoutBtn">退出</button>
    </div>
    <div id="list"></div>
  </div>
</div>
<script>
(function(){
  var TYPE = {bug:'结果不对', slow:'太慢', error:'报错', idea:'功能建议', other:'其他'};
  var token = localStorage.getItem('ftb_admin_token') || '';
  var filter = 'all';
  var loginCard = document.getElementById('loginCard');
  var main = document.getElementById('main');
  var listEl = document.getElementById('list');
  var errEl = document.getElementById('err');
  var subEl = document.getElementById('sub');

  function api(path, opts) {
    opts = opts || {};
    opts.headers = Object.assign({'Authorization': 'Bearer ' + token}, opts.headers || {});
    return fetch(path, opts).then(function(res){
      if (res.status === 401) { logout(true); throw new Error('unauthorized'); }
      if (!res.ok) throw new Error('http ' + res.status);
      return res;
    });
  }

  function logout(silent) {
    localStorage.removeItem('ftb_admin_token');
    token = '';
    main.hidden = true;
    loginCard.style.display = '';
    if (!silent) errEl.textContent = '';
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }

  function fmt(t) {
    var d = new Date(t);
    return isNaN(d.getTime()) ? t : d.toLocaleString('zh-CN', {hour12: false});
  }

  function render(rows) {
    listEl.textContent = '';
    subEl.textContent = '共 ' + rows.length + ' 条';
    if (!rows.length) { listEl.appendChild(el('div', 'empty', '暂无反馈')); return; }
    rows.forEach(function(r){
      var item = el('div', 'fb-item');
      var head = el('div', 'fb-head');
      head.appendChild(el('span', 'badge', TYPE[r.type] || r.type));
      if (r.status === 'done') head.appendChild(el('span', 'badge done', '已处理'));
      head.appendChild(el('span', 'time', fmt(r.created_at)));
      head.appendChild(el('span', 'time', r.lang === 'en' ? 'EN' : '中文'));
      item.appendChild(head);
      if (r.message) item.appendChild(el('div', 'fb-msg', r.message));
      var meta = el('div', 'fb-meta');
      var a = el('a', '', r.title || r.page);
      a.href = 'https://free-toolbase.com' + r.page;
      a.target = '_blank';
      a.rel = 'noopener';
      meta.appendChild(a);
      if (r.email) {
        var m = el('a', '', r.email);
        m.href = 'mailto:' + r.email;
        meta.appendChild(m);
      }
      item.appendChild(meta);
      var actions = el('div', 'fb-actions');
      var btn = el('button', 'btn ghost', r.status === 'done' ? '恢复待处理' : '标为已处理');
      btn.addEventListener('click', function(){
        var next = r.status === 'done' ? 'new' : 'done';
        api('/admin/status', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({id: r.id, status: next})
        }).then(function(){ load(); }).catch(function(e){
          if (e.message !== 'unauthorized') alert('操作失败: ' + e.message);
        });
      });
      actions.appendChild(btn);
      item.appendChild(actions);
      listEl.appendChild(item);
    });
  }

  function load() {
    var q = '/admin/list?limit=300' + (filter !== 'all' ? '&status=' + filter : '');
    api(q).then(function(res){ return res.json(); }).then(function(data){
      render(data.rows || []);
    }).catch(function(e){
      if (e.message !== 'unauthorized') errEl.textContent = '加载失败: ' + e.message;
    });
  }

  function enterApp() {
    loginCard.style.display = 'none';
    main.hidden = false;
    load();
  }

  document.getElementById('loginBtn').addEventListener('click', function(){
    var v = document.getElementById('tokenInput').value.trim();
    if (!v) return;
    token = v;
    errEl.textContent = '';
    api('/admin/list?limit=1').then(function(){
      localStorage.setItem('ftb_admin_token', token);
      enterApp();
    }).catch(function(e){
      errEl.textContent = e.message === 'unauthorized' ? '令牌不正确' : '登录失败: ' + e.message;
    });
  });

  document.getElementById('tokenInput').addEventListener('keydown', function(e){
    if (e.key === 'Enter') document.getElementById('loginBtn').click();
  });

  document.getElementById('refreshBtn').addEventListener('click', load);
  document.getElementById('logoutBtn').addEventListener('click', function(){ logout(false); });
  document.getElementById('exportBtn').addEventListener('click', function(){
    api('/admin/export').then(function(res){ return res.blob(); }).then(function(blob){
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'feedback-' + new Date().toISOString().slice(0, 10) + '.csv';
      a.click();
    }).catch(function(e){
      if (e.message !== 'unauthorized') alert('导出失败: ' + e.message);
    });
  });

  Array.prototype.forEach.call(document.querySelectorAll('.chip'), function(c){
    c.addEventListener('click', function(){
      Array.prototype.forEach.call(document.querySelectorAll('.chip'), function(x){ x.classList.remove('on'); });
      c.classList.add('on');
      filter = c.getAttribute('data-f');
      load();
    });
  });

  if (token) {
    api('/admin/list?limit=1').then(enterApp).catch(function(){});
  }
})();
</script>
</body>
</html>`;
