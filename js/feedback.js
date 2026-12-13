/* Free ToolBase feedback widget - vanilla JS, no dependencies */
(function () {
  'use strict';

  var ENDPOINT = 'https://feedback-api.free-toolbase.com/';

  if (window.__ftbFeedbackLoaded) return;
  if (!ENDPOINT || ENDPOINT.indexOf('PLACEHOLDER') !== -1) return;
  window.__ftbFeedbackLoaded = true;

  var lang = (document.documentElement.lang || '').toLowerCase().indexOf('zh') === 0 ? 'zh' : '';
  if (!lang) lang = location.pathname.indexOf('/en/') === 0 ? 'en' : 'zh';

  var T = lang === 'zh' ? {
    btn: '反馈',
    title: '这个工具有问题？',
    subtitle: '告诉我们哪里不对，我们会定期查看并改进。',
    tags: [
      { v: 'bug', t: '结果不对' },
      { v: 'slow', t: '太慢' },
      { v: 'error', t: '报错了' },
      { v: 'idea', t: '功能建议' },
      { v: 'other', t: '其他' }
    ],
    placeholder: '简单描述一下问题（可选）',
    email: '邮箱（可选，便于回复你）',
    submit: '提交反馈',
    sending: '发送中…',
    success: '感谢反馈！我们会尽快查看。',
    error: '提交失败，请稍后再试，或发邮件至 dexshuang@google.com',
    close: '关闭'
  } : {
    btn: 'Feedback',
    title: 'Something wrong with this tool?',
    subtitle: 'Tell us what broke and we will look into it.',
    tags: [
      { v: 'bug', t: 'Wrong result' },
      { v: 'slow', t: 'Too slow' },
      { v: 'error', t: 'Error' },
      { v: 'idea', t: 'Feature idea' },
      { v: 'other', t: 'Other' }
    ],
    placeholder: 'Briefly describe the issue (optional)',
    email: 'Email (optional, so we can reply)',
    submit: 'Send feedback',
    sending: 'Sending…',
    success: 'Thanks! We will review it soon.',
    error: 'Failed to send. Please retry, or email dexshuang@google.com',
    close: 'Close'
  };

  var style = document.createElement('style');
  style.textContent = [
    '.ftb-fb-btn{position:fixed;left:16px;bottom:16px;z-index:999;display:flex;align-items:center;gap:6px;padding:10px 14px;border-radius:999px;background:#1e293b;color:#e2e8f0;border:1px solid rgba(148,163,184,.25);font-size:14px;font-family:inherit;line-height:1;cursor:pointer;box-shadow:0 4px 16px rgba(0,0,0,.35);transition:border-color .2s,transform .2s}',
    '.ftb-fb-btn:hover{border-color:#22d3ee;transform:translateY(-1px)}',
    '.ftb-fb-panel{position:fixed;left:16px;bottom:64px;width:340px;max-width:calc(100vw - 32px);background:#1e293b;color:#e2e8f0;border:1px solid rgba(148,163,184,.15);border-radius:12px;box-shadow:0 12px 40px rgba(0,0,0,.5);z-index:1000;padding:16px;font-family:inherit;font-size:14px;line-height:1.5}',
    '.ftb-fb-panel[hidden]{display:none}',
    '.ftb-fb-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:4px}',
    '.ftb-fb-head strong{font-size:15px;color:#e2e8f0}',
    '.ftb-fb-x{background:none;border:none;color:#94a3b8;font-size:16px;cursor:pointer;padding:2px 6px;border-radius:6px;line-height:1}',
    '.ftb-fb-x:hover{color:#e2e8f0;background:rgba(148,163,184,.1)}',
    '.ftb-fb-sub{color:#94a3b8;font-size:12.5px;margin:0 0 10px}',
    '.ftb-fb-tags{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px}',
    '.ftb-fb-tag{padding:4px 9px;border-radius:999px;border:1px solid rgba(148,163,184,.25);background:transparent;color:#94a3b8;font-size:12px;font-family:inherit;cursor:pointer;transition:all .15s}',
    '.ftb-fb-tag:hover{border-color:rgba(6,182,212,.5)}',
    '.ftb-fb-tag.on{background:rgba(6,182,212,.18);color:#22d3ee;border-color:rgba(6,182,212,.45)}',
    '.ftb-fb-panel textarea,.ftb-fb-panel input[type=email]{width:100%;box-sizing:border-box;background:#0f172a;border:1px solid rgba(148,163,184,.2);border-radius:8px;color:#e2e8f0;font-size:13.5px;font-family:inherit;padding:8px 10px;outline:none;margin-bottom:8px;resize:vertical}',
    '.ftb-fb-panel textarea:focus,.ftb-fb-panel input[type=email]:focus{border-color:rgba(6,182,212,.5)}',
    '.ftb-fb-hp{position:absolute !important;left:-9999px !important;top:-9999px !important;height:1px;width:1px;opacity:0}',
    '.ftb-fb-actions{display:flex;align-items:center;gap:10px}',
    '.ftb-fb-send{background:rgba(6,182,212,.2);color:#22d3ee;border:1px solid rgba(6,182,212,.35);border-radius:8px;padding:7px 14px;font-size:13.5px;font-family:inherit;cursor:pointer;transition:all .15s}',
    '.ftb-fb-send:hover:not(:disabled){background:rgba(6,182,212,.3)}',
    '.ftb-fb-send:disabled{opacity:.55;cursor:default}',
    '.ftb-fb-msg{color:#94a3b8;font-size:12px;flex:1;min-width:0}',
    '.ftb-fb-msg.err{color:#f87171}',
    '.ftb-fb-msg.ok{color:#4ade80}',
    '@media (max-width:420px){.ftb-fb-panel{left:8px;right:8px;width:auto;bottom:60px}.ftb-fb-btn{left:8px;bottom:8px}}'
  ].join('\n');
  document.head.appendChild(style);

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  }

  var btn = el('button', 'ftb-fb-btn');
  btn.type = 'button';
  btn.setAttribute('aria-expanded', 'false');
  btn.appendChild(document.createTextNode('\uD83D\uDCAC'));
  var btnLabel = el('span', '', T.btn);
  btn.appendChild(btnLabel);

  var panel = el('div', 'ftb-fb-panel');
  panel.hidden = true;
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', T.title);

  var head = el('div', 'ftb-fb-head');
  head.appendChild(el('strong', '', T.title));
  var closeBtn = el('button', 'ftb-fb-x', '\u2715');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', T.close);
  head.appendChild(closeBtn);
  panel.appendChild(head);
  panel.appendChild(el('p', 'ftb-fb-sub', T.subtitle));

  var selectedType = '';
  var tagsWrap = el('div', 'ftb-fb-tags');
  tagsWrap.setAttribute('role', 'group');
  var tagBtns = T.tags.map(function (t) {
    var b = el('button', 'ftb-fb-tag', t.t);
    b.type = 'button';
    b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', function () {
      var wasOn = b.classList.contains('on');
      tagBtns.forEach(function (x) {
        x.classList.remove('on');
        x.setAttribute('aria-pressed', 'false');
      });
      if (wasOn) {
        selectedType = '';
      } else {
        b.classList.add('on');
        b.setAttribute('aria-pressed', 'true');
        selectedType = t.v;
      }
      updateSendState();
    });
    tagsWrap.appendChild(b);
    return b;
  });
  panel.appendChild(tagsWrap);

  var msgInput = el('textarea');
  msgInput.rows = 3;
  msgInput.maxLength = 1000;
  msgInput.placeholder = T.placeholder;
  panel.appendChild(msgInput);

  var emailInput = el('input');
  emailInput.type = 'email';
  emailInput.maxLength = 254;
  emailInput.placeholder = T.email;
  emailInput.setAttribute('autocomplete', 'email');
  panel.appendChild(emailInput);

  var hp = el('input', 'ftb-fb-hp');
  hp.type = 'text';
  hp.name = 'website';
  hp.tabIndex = -1;
  hp.setAttribute('autocomplete', 'off');
  hp.setAttribute('aria-hidden', 'true');
  panel.appendChild(hp);

  var actions = el('div', 'ftb-fb-actions');
  var sendBtn = el('button', 'ftb-fb-send', T.submit);
  sendBtn.type = 'button';
  sendBtn.disabled = true;
  var statusMsg = el('span', 'ftb-fb-msg', '');
  actions.appendChild(sendBtn);
  actions.appendChild(statusMsg);
  panel.appendChild(actions);

  function updateSendState() {
    sendBtn.disabled = !(selectedType || msgInput.value.trim());
  }
  msgInput.addEventListener('input', updateSendState);

  function openPanel() {
    panel.hidden = false;
    btn.setAttribute('aria-expanded', 'true');
    setTimeout(function () { msgInput.focus(); }, 30);
  }
  function closePanel() {
    panel.hidden = true;
    btn.setAttribute('aria-expanded', 'false');
  }

  btn.addEventListener('click', function () {
    if (panel.hidden) openPanel(); else closePanel();
  });
  closeBtn.addEventListener('click', closePanel);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !panel.hidden) closePanel();
  });

  function validEmail(v) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
  }

  function setStatus(text, cls) {
    statusMsg.textContent = text;
    statusMsg.className = 'ftb-fb-msg' + (cls ? ' ' + cls : '');
  }

  sendBtn.addEventListener('click', function () {
    var message = msgInput.value.trim();
    var email = emailInput.value.trim();
    if (email && !validEmail(email)) {
      setStatus(lang === 'zh' ? '邮箱格式不正确' : 'Invalid email', 'err');
      return;
    }
    var h1 = document.querySelector('h1');
    var payload = {
      v: 1,
      type: selectedType || 'other',
      message: message,
      email: email || '',
      page: location.pathname,
      title: (h1 ? h1.textContent : document.title).trim().slice(0, 200),
      lang: lang,
      ua: navigator.userAgent.slice(0, 300),
      hp: hp.value,
      ts: Date.now()
    };

    sendBtn.disabled = true;
    setStatus(T.sending, '');

    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 10000) : null;

    fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      mode: 'cors',
      keepalive: true,
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (res) {
      if (timer) clearTimeout(timer);
      if (!res.ok) throw new Error('http ' + res.status);
      return res.json();
    }).then(function (data) {
      if (!data || !data.ok) throw new Error('bad response');
      setStatus(T.success, 'ok');
      sendBtn.textContent = T.submit;
      var formBits = [tagsWrap, msgInput, emailInput];
      formBits.forEach(function (n) { n.style.display = 'none'; });
      sendBtn.style.display = 'none';
      setTimeout(closePanel, 1800);
      btnLabel.textContent = lang === 'zh' ? '已反馈' : 'Sent';
    }).catch(function () {
      if (timer) clearTimeout(timer);
      setStatus(T.error, 'err');
      updateSendState();
    });
  });

  function mount() {
    document.body.appendChild(btn);
    document.body.appendChild(panel);
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }
})();
