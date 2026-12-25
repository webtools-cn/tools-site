(() => {
  const zh = document.documentElement.lang.startsWith('zh');
  const tr = (cn, en) => zh ? cn : en;
  const root = tr('/', '/en/');
  const el = id => document.getElementById(id);
  const input = el('searchInput');
  const grid = el('toolsGrid');
  const defaults = Array.from(grid.childNodes);
  const tabs = el('catTabs');
  const filter = el('categoryFilter');
  const browse = el('browseCategory');
  const pageSize = 40;
  const labels = {
    'calc-tools': ['计算与综合', 'Calculators & more'], 'design-tools': ['设计', 'Design'],
    'text-tools': ['文本', 'Text'], 'office-tools': ['办公', 'Office'],
    'pdf-tools': ['PDF', 'PDF'], 'creative-tools': ['创意', 'Creative'],
    'gen-tools': ['生成器', 'Generators'], 'sports-tools': ['体育', 'Sports'],
    'seo-tools': ['SEO', 'SEO'], 'conv-tools': ['转换', 'Converters'],
    'color-tools': ['颜色', 'Color'], 'css-tools': ['CSS', 'CSS'],
    'travel-tools': ['旅行', 'Travel'], 'study-tools': ['学习', 'Study'],
    'video-tools': ['视频', 'Video'], 'data-tools': ['数据', 'Data']
  };
  const normalize = text => text.normalize('NFKC').trim().toLowerCase().replace(/\s+/g, ' ');
  const aliases = {
    'sunrise-sunset-calculator': ['日出', '日落', '日出时间', '日落时间', '日出日落', '日出日落时间', '落日', '落日时间',
      '日出时间计算公式', '日出日落时间计算公式', '日出時間', '日落時間', '日出日落時間',
      'sunrise', 'sunset', 'sunrise time', 'sunset time', 'sunset today', 'sunrise tomorrow', 'sunrise and sunset'],
    'tax-refund-calculator': ['退税', '个税退税', '退税计算', '退税金额怎么算出来的', '退税能退多少',
      '个税汇算', '退税金额怎么算', '退税计算器', 'tax refund', 'china tax refund'],
    'bonus-tax-calculator': ['年终奖', '年终奖个税', '年终奖计税', '奖金税', 'bonus tax'],
    'tax-bracket-calculator': ['个人所得税税率表', '个人所得税税率表计算器', '个税税率表', 'tax brackets'],
    'business-days-calculator': ['工作日', '工作日计算器', '工作日天数', '补班', '调休', '工作日计算',
      'business days', 'working days', 'workdays'],
    'battery-status': ['电池检测', '电池健康', '电池健康度', '电池状态', '笔记本电池健康度',
      '电池电量', 'battery status', 'battery test', 'battery health'],
    'battery-capacity-tester': ['电池容量', '电池容量单位', '毫安时转瓦时', 'mah to wh', 'wh to mah', 'battery capacity'],
    'browser-feature-detector': ['浏览器测试', '浏览器检测', '浏览器兼容性检测', '浏览器兼容性测试',
      'browser test', 'browser features'],
    'id-photo-cropper': ['证件照', '证件照裁剪', '报名照片', '一寸照片', '二寸照片', 'id photo', 'passport photo'],
    'hash-diff-checker': ['哈希比对', '哈希对比', '哈希值对比', '哈希值比对', 'hash compare', 'compare hashes'],
    'whois-domain-lookup': ['域名查询', '查域名', '域名信息', '域名注册信息', 'whois', 'domain lookup', 'domain search'],
    'dpi-calculator': ['dpi', 'dpi计算', 'dpi计算器', '屏幕像素密度', 'dpi calculator'],
    'ppi-calculator': ['ppi', 'ppi计算器', 'screen ppi', 'ppi calculator'],
    'resolution-calculator': ['分辨率计算', '分辨率计算器', '屏幕分辨率计算', 'screen resolution calculator'],
    'image-slideshow-generator': ['图片轮播', '照片轮播', 'image slideshow'],
    'image-threshold': ['图片二值化', '图像二值化', 'image threshold', 'binarize image'],
    'text-animation-generator': ['字体动画', '文字动效', '文字动画', 'animated text'],
    'audio-waveform-visualizer': ['音频波形', '波形分析', '音频波形图', 'audio waveform'],
    'skeleton-screen-generator': ['骨架屏', '骨架屏生成器', 'skeleton screen'],
    'receipt-maker': ['打印收据', '收据打印', 'print receipt'],
    'full-screen-clock': ['全屏时间', '全屏时钟', '全屏时间显示', '时钟全屏显示', '时间全屏显示',
      '时间显示全屏', '时钟在线全屏', 'full screen clock', 'fullscreen clock'],
    'reaction-test': ['反应力测试', '反应速度测试', 'reaction time test'],
    'typing-test': ['打字测试', '打字速度测试', 'typing speed test'],
    'metronome': ['节拍器', '鼓点节拍器', 'metronome'],
    'online-compass': ['指北针', '指南针', 'compass'],
    'character-count': ['字符数统计', '字符统计', '统计字符数', 'count characters'],
    'gray-code-converter': ['格雷码转二进制', '二进制转格雷码', 'gray code to binary'],
    'random-picker': ['随机抽选', '随机抽取', '随机抽选工具', 'random pick'],
    'acronym-finder': ['缩写', '英文缩写', '缩写含义', 'acronym', 'abbreviation'],
    'username-generator': ['用户名生成器', '生成用户名', 'username generator'],
    'currency-converter': ['汇率', '汇率换算', '汇率换算器', '货币换算', '货币换算器', '换算货币',
      '美元换算', 'currency converter', 'exchange rate'],
    'temperature-difference-calculator': ['温差', '温差计算', 'temperature difference'],
    'json-formatter': ['json格式化', 'json 格式化', 'format json', 'json formatter'],
    'pdf-merge': ['合并pdf', 'pdf合并', 'merge pdf', 'pdf merge'],
    'image-compressor': ['压缩图片', '压缩照片', '照片压缩', '图片压缩', 'compress image', 'compress photo']
  };
  const targets = new Map();
  for (const [slug, phrases] of Object.entries(aliases)) {
    for (const phrase of phrases) targets.set(normalize(phrase), slug + '/');
  }
  let catalog = null, pending = false, category = 'all', query = '';

  function preferredPath() {
    // Apply common modifiers to known aliases only; retain the full text for
    // ordinary title/description matches (e.g. an unrelated city or unit).
    const simple = query.replace(/^(?:今天|明天|今日|明日|在线)/, '')
      .replace(/(?:在线使用|在线|查询|查詢|计算|网页版|网站)$/, '');
    return targets.get(query) || targets.get(simple);
  }

  function rank(item, preferred, words) {
    if (!query) return 1;
    if (item.path === preferred) return 0;
    if (item.title === query || item.path === query + '/') return 1;
    if (item.title.includes(query)) return 2;
    if (item.slug.includes(query)) return 3;
    if (item.description.includes(query)) return 4;
    if (words.length > 1 && words.every(word => item.title.includes(word) || item.slug.includes(word))) return 5;
    return -1;
  }

  function element(tag, className, text) {
    const node = document.createElement(tag);
    node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function button(className, text, action) {
    const node = element('button', className, text);
    node.type = 'button';
    node.addEventListener('click', action);
    return node;
  }
  function card(item) {
    const node = element('a', 'tool-card');
    node.href = root + item.path;
    node.append(element('span', 'tool-name', item.name), element('span', 'tool-desc', item.text));
    return node;
  }
  function groupNode(group, matches) {
    const section = element('div', 'cat-group');
    section.dataset.cat = group.key;
    const cards = element('div', 'cat-cards');
    const header = button('cat-header', undefined, () => {
      cards.hidden = !cards.hidden;
      header.setAttribute('aria-expanded', String(!cards.hidden));
    });
    header.setAttribute('aria-expanded', 'true');
    header.append(element('span', 'cat-name', group.name), element('span', 'cat-count', String(matches.length)));
    let offset = 0;
    const more = button('load-more', '', event => appendPage(event.detail === 0));
    function appendPage(keyboard) {
      const next = matches.slice(offset, offset + pageSize).map(match => card(match.item));
      offset += next.length;
      cards.append(...next);
      if (offset < matches.length) {
        const count = matches.length - offset;
        more.textContent = tr(`显示更多（还有 ${count} 个）`, `Show more (${count} left)`);
        cards.appendChild(more);
      } else more.remove();
      if (keyboard) next[0]?.focus();
    }
    appendPage(false);
    section.append(header, cards);
    return section;
  }

  function render() {
    const home = !query && category === 'all';
    el('clearSearch').hidden = home;
    el('homeLinks').hidden = !home;
    filter.hidden = tabs.hidden = home || !catalog;
    el('noResults').hidden = true;
    el('loading').hidden = true;
    el('resultCount').textContent = '';
    grid.setAttribute('aria-busy', 'false');
    if (home) {
      browse.value = '';
      grid.replaceChildren(...defaults);
      return;
    }
    if (!catalog) {
      grid.replaceChildren();
      grid.setAttribute('aria-busy', 'true');
      el('loading').hidden = false;
      el('retrySearch').hidden = true;
      el('loadingText').textContent = tr('正在加载工具目录…', 'Loading tools…');
      load();
      return;
    }
    filter.value = category;
    for (const tab of tabs.children) {
      const selected = tab.dataset.cat === category;
      tab.classList.toggle('active', selected);
      tab.setAttribute('aria-pressed', String(selected));
    }
    const preferred = preferredPath(), words = query.split(' ');
    const groups = [];
    let count = 0;
    for (const group of catalog) {
      if (category !== 'all' && category !== group.key) continue;
      const matches = [];
      for (const item of group.items) {
        const score = rank(item, preferred, words);
        if (score >= 0) matches.push({item, score});
      }
      if (!matches.length) continue;
      matches.sort((a, b) => a.score - b.score);
      groups.push({group, matches, score: matches[0].score});
      count += matches.length;
    }
    groups.sort((a, b) => a.score - b.score);
    grid.replaceChildren(...groups.map(({group, matches}) => groupNode(group, matches)));
    el('resultCount').textContent = tr(`${count} 个工具`, `${count} ${count === 1 ? 'tool' : 'tools'}`);
    el('noResults').hidden = count > 0;
  }

  function setCategory(key) {
    category = key;
    render();
  }
  async function load() {
    if (pending) return;
    pending = true;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch(tr('/tools-data-cn.json', '/tools-data-en.json'), {signal: controller.signal});
      if (!response.ok) throw new Error('Catalog unavailable');
      const data = await response.json();
      let total = 0;
      const groups = Object.entries(data).map(([key, rows]) => {
        const items = rows.map(([, name, text, path]) => {
          if (!/^[a-z0-9_-]+\/$/i.test(path)) throw new Error('Invalid tool path');
          return {name, text, path, title: normalize(name), description: normalize(text),
            slug: normalize(path.slice(0, -1).replace(/-/g, ' '))};
        });
        total += items.length;
        return {key, name: labels[key] ? tr(...labels[key]) : key, items};
      }).sort((a, b) => b.items.length - a.items.length);
      if (!total) throw new Error('Empty catalog');
      catalog = groups;
      el('statCats').textContent = catalog.length;
      const all = {key: 'all', name: tr('全部', 'All')};
      filter.replaceChildren(...[all, ...catalog].map(({key, name}) =>
        new Option(tr('分类：', 'Category: ') + name, key)));
      tabs.replaceChildren(...[all, ...catalog].map(({key, name}) => {
        const tab = button('cat-tab', name, () => setCategory(key));
        tab.dataset.cat = key;
        return tab;
      }));
    } catch {
      grid.setAttribute('aria-busy', 'false');
      el('loadingText').textContent = tr('目录加载失败，请检查网络后重试。', 'Could not load tools. Check your connection and retry.');
      el('retrySearch').hidden = false;
      return;
    } finally {
      pending = false;
      clearTimeout(timeout);
    }
    // Always render the latest text or selection, even after a slow first load.
    render();
  }

  function search() {
    query = normalize(input.value);
    setCategory('all');
  }
  function clearSearch() {
    input.value = '';
    search();
    input.focus();
  }
  input.addEventListener('input', event => { if (!event.isComposing) search(); });
  input.addEventListener('compositionend', search);
  input.addEventListener('keydown', event => {
    if (event.isComposing) return;
    if (event.key === 'Escape') clearSearch();
    if (event.key === 'Enter' && query) grid.querySelector('.tool-card')?.focus();
  });
  el('clearSearch').addEventListener('click', clearSearch);
  el('resetSearch').addEventListener('click', clearSearch);
  el('retrySearch').addEventListener('click', render);
  filter.addEventListener('change', () => setCategory(filter.value));
  // Every category is available before the first search. Fetch the full list
  // only once the user actually chooses a category or types a query.
  for (const [key, name] of Object.entries(labels)) browse.add(new Option(tr(...name), key));
  browse.hidden = false;
  browse.addEventListener('change', () => {
    if (browse.value) openCategory(browse.value);
  });
  function openCategory(key) {
    setCategory(key);
    el('tools').scrollIntoView({block: 'start'});
    input.focus({preventScroll: true});
  }
  grid.querySelectorAll('button[data-category]').forEach(header => {
    header.addEventListener('click', () => openCategory(header.dataset.category));
  });
  if (initialToolQuery) input.value = initialToolQuery.slice(0, input.maxLength);
  if (input.value) search();
})();
