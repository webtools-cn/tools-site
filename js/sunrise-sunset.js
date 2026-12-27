(() => {
  const zh = document.documentElement.lang.startsWith('zh');
  const tr = (cn, en) => zh ? cn : en;
  const el = id => document.getElementById(id);
  const cityField = el('cityInput');
  const timeZone = el('timeZone');
  const list = el('citySuggestions');
  const dateField = el('dateInput');
  const latField = el('latInput'), lonField = el('lngInput');
  const result = el('resultSection');
  const form = el('solarForm');

  // Approximate city centres. All suggestions are local; no geocoder requests.
  const china = 'Asia/Shanghai';
  const cities = [
    ['北京', 'Beijing', 39.9042, 116.4074],
    ['上海', 'Shanghai', 31.2304, 121.4737],
    ['成都', 'Chengdu', 30.5728, 104.0668],
    ['广州', 'Guangzhou', 23.1291, 113.2644],
    ['深圳', 'Shenzhen', 22.5431, 114.0579],
    ['东京', 'Tokyo', 35.6762, 139.6503, 'Asia/Tokyo'],
    ['纽约', 'New York', 40.7128, -74.0060, 'America/New_York', 'NYC'],
    ['伦敦', 'London', 51.5074, -0.1278, 'Europe/London'],
    ['巴黎', 'Paris', 48.8566, 2.3522, 'Europe/Paris'],
    ['悉尼', 'Sydney', -33.8688, 151.2093, 'Australia/Sydney'],
    ['新加坡', 'Singapore', 1.3521, 103.8198, 'Asia/Singapore'],
    ['迪拜', 'Dubai', 25.2048, 55.2708, 'Asia/Dubai'],
    ['天津', 'Tianjin', 39.0842, 117.2009],
    ['重庆', 'Chongqing', 29.5630, 106.5516],
    ['杭州', 'Hangzhou', 30.2741, 120.1551],
    ['苏州', 'Suzhou', 31.2990, 120.5853],
    ['南京', 'Nanjing', 32.0603, 118.7969],
    ['无锡', 'Wuxi', 31.4912, 120.3119],
    ['宁波', 'Ningbo', 29.8683, 121.5440],
    ['温州', 'Wenzhou', 27.9949, 120.6994],
    ['合肥', 'Hefei', 31.8206, 117.2272],
    ['福州', 'Fuzhou', 26.0745, 119.2965],
    ['厦门', 'Xiamen', 24.4798, 118.0894],
    ['南昌', 'Nanchang', 28.6820, 115.8579],
    ['武汉', 'Wuhan', 30.5928, 114.3055],
    ['长沙', 'Changsha', 28.2282, 112.9388],
    ['济南', 'Jinan', 36.6512, 117.1201],
    ['青岛', 'Qingdao', 36.0671, 120.3826],
    ['烟台', 'Yantai', 37.4638, 121.4479],
    ['威海', 'Weihai', 37.5135, 122.1217],
    ['石家庄', 'Shijiazhuang', 38.0428, 114.5149],
    ['郑州', 'Zhengzhou', 34.7466, 113.6254],
    ['洛阳', 'Luoyang', 34.6197, 112.4540],
    ['太原', 'Taiyuan', 37.8706, 112.5489],
    ['西安', "Xi'an", 34.3416, 108.9398],
    ['呼和浩特', 'Hohhot', 40.8426, 111.7492, china, 'Huhehaote'],
    ['哈尔滨', 'Harbin', 45.8038, 126.5349, china, 'Haerbin'],
    ['长春', 'Changchun', 43.8171, 125.3235],
    ['沈阳', 'Shenyang', 41.8057, 123.4315],
    ['大连', 'Dalian', 38.9140, 121.6147],
    ['南宁', 'Nanning', 22.8170, 108.3669],
    ['桂林', 'Guilin', 25.2742, 110.2900],
    ['贵阳', 'Guiyang', 26.6470, 106.6302],
    ['昆明', 'Kunming', 25.0389, 102.7183],
    ['大理', 'Dali', 25.6065, 100.2676],
    ['丽江', 'Lijiang', 26.8721, 100.2299],
    ['拉萨', 'Lhasa', 29.6520, 91.1721, china, 'Lasa'],
    ['兰州', 'Lanzhou', 36.0611, 103.8343],
    ['西宁', 'Xining', 36.6171, 101.7782],
    ['银川', 'Yinchuan', 38.4872, 106.2309],
    ['乌鲁木齐', 'Urumqi', 43.8256, 87.6168, china, 'Wulumuqi'],
    ['喀什', 'Kashgar', 39.4704, 75.9898, china, 'Kashi'],
    ['海口', 'Haikou', 20.0440, 110.1999],
    ['三亚', 'Sanya', 18.2528, 109.5119],
    ['珠海', 'Zhuhai', 22.2710, 113.5767],
    ['东莞', 'Dongguan', 23.0207, 113.7518],
    ['佛山', 'Foshan', 23.0215, 113.1214],
    ['香港', 'Hong Kong', 22.3193, 114.1694, 'Asia/Hong_Kong', 'Xianggang'],
    ['澳门', 'Macao', 22.1987, 113.5439, 'Asia/Macau', 'Macau'],
    ['台北', 'Taipei', 25.0330, 121.5654, 'Asia/Taipei', 'Taibei'],
    ['高雄', 'Kaohsiung', 22.6273, 120.3014, 'Asia/Taipei'],
    ['首尔', 'Seoul', 37.5665, 126.9780, 'Asia/Seoul'],
    ['大阪', 'Osaka', 34.6937, 135.5023, 'Asia/Tokyo'],
    ['京都', 'Kyoto', 35.0116, 135.7681, 'Asia/Tokyo'],
    ['曼谷', 'Bangkok', 13.7563, 100.5018, 'Asia/Bangkok'],
    ['吉隆坡', 'Kuala Lumpur', 3.1390, 101.6869, 'Asia/Kuala_Lumpur'],
    ['河内', 'Hanoi', 21.0278, 105.8342, 'Asia/Ho_Chi_Minh'],
    ['雅加达', 'Jakarta', -6.2088, 106.8456, 'Asia/Jakarta'],
    ['马尼拉', 'Manila', 14.5995, 120.9842, 'Asia/Manila'],
    ['加德满都', 'Kathmandu', 27.7172, 85.3240, 'Asia/Kathmandu'],
    ['新德里', 'New Delhi', 28.6139, 77.2090, 'Asia/Kolkata', 'Delhi'],
    ['孟买', 'Mumbai', 19.0760, 72.8777, 'Asia/Kolkata'],
    ['莫斯科', 'Moscow', 55.7558, 37.6173, 'Europe/Moscow'],
    ['柏林', 'Berlin', 52.5200, 13.4050, 'Europe/Berlin'],
    ['阿姆斯特丹', 'Amsterdam', 52.3676, 4.9041, 'Europe/Amsterdam'],
    ['罗马', 'Rome', 41.9028, 12.4964, 'Europe/Rome'],
    ['马德里', 'Madrid', 40.4168, -3.7038, 'Europe/Madrid'],
    ['伊斯坦布尔', 'Istanbul', 41.0082, 28.9784, 'Europe/Istanbul'],
    ['奥斯陆', 'Oslo', 59.9139, 10.7522, 'Europe/Oslo'],
    ['特罗姆瑟', 'Tromsø', 69.6492, 18.9553, 'Europe/Oslo', 'Tromso'],
    ['雷克雅未克', 'Reykjavík', 64.1466, -21.9426, 'Atlantic/Reykjavik'],
    ['开罗', 'Cairo', 30.0444, 31.2357, 'Africa/Cairo'],
    ['开普敦', 'Cape Town', -33.9249, 18.4241, 'Africa/Johannesburg'],
    ['内罗毕', 'Nairobi', -1.2921, 36.8219, 'Africa/Nairobi'],
    ['洛杉矶', 'Los Angeles', 34.0522, -118.2437, 'America/Los_Angeles', 'LA'],
    ['旧金山', 'San Francisco', 37.7749, -122.4194, 'America/Los_Angeles', '三藩市'],
    ['西雅图', 'Seattle', 47.6062, -122.3321, 'America/Los_Angeles'],
    ['芝加哥', 'Chicago', 41.8781, -87.6298, 'America/Chicago'],
    ['波士顿', 'Boston', 42.3601, -71.0589, 'America/New_York'],
    ['华盛顿', 'Washington DC', 38.9072, -77.0369, 'America/New_York'],
    ['丹佛', 'Denver', 39.7392, -104.9903, 'America/Denver'],
    ['多伦多', 'Toronto', 43.6532, -79.3832, 'America/Toronto'],
    ['温哥华', 'Vancouver', 49.2827, -123.1207, 'America/Vancouver'],
    ['墨西哥城', 'Mexico City', 19.4326, -99.1332, 'America/Mexico_City'],
    ['圣保罗', 'São Paulo', -23.5505, -46.6333, 'America/Sao_Paulo'],
    ['布宜诺斯艾利斯', 'Buenos Aires', -34.6037, -58.3816, 'America/Argentina/Buenos_Aires'],
    ['墨尔本', 'Melbourne', -37.8136, 144.9631, 'Australia/Melbourne'],
    ['珀斯', 'Perth', -31.9505, 115.8605, 'Australia/Perth'],
    ['奥克兰', 'Auckland', -36.8509, 174.7645, 'Pacific/Auckland'],
    ['檀香山', 'Honolulu', 21.3099, -157.8581, 'Pacific/Honolulu']
  ].map(([cn, en, lat, lon, zone = china, alias]) => ({
    label: tr(cn, en), cn, en, lat, lon, zone, names: [cn, en, alias].filter(Boolean).map(normalize)
  }));

  function normalize(value) {
    return value.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\s'’.-]/g, '').replace(/市$/, '');
  }
  const deviceZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const zones = new Set(['UTC', china, deviceZone, ...cities.map(city => city.zone),
    ...(Intl.supportedValuesOf?.('timeZone') || [])]);
  for (const zone of [...zones].filter(Boolean).sort()) {
    const text = zone === china ? tr('北京时间', 'China time') + ' · ' + zone : zone;
    timeZone.add(new Option(text, zone));
  }

  let useToday = true;
  let candidates = [], active = -1, locationRequest = 0, toastTimer;
  function toast(message) {
    el('toast').textContent = message;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el('toast').textContent = ''; }, 3200);
  }
  function clearResult() {
    locationRequest++;
    el('locate').disabled = false;
    el('locationNote').textContent = '';
    el('solarError').textContent = '';
    form.querySelectorAll('[aria-invalid]').forEach(node => node.removeAttribute('aria-invalid'));
    result.hidden = true;
  }
  function error(field, message) {
    el('solarError').textContent = message;
    field.setAttribute('aria-invalid', 'true');
    field.focus();
  }
  function updateDate() {
    if (useToday && timeZone.value) dateField.value = solarTime.clock(timeZone.value).date(Date.now());
  }
  function closeList() {
    list.hidden = true;
    cityField.setAttribute('aria-expanded', 'false');
    cityField.removeAttribute('aria-activedescendant');
    active = -1;
  }
  function applyCity(city) {
    cityField.value = city.label;
    latField.value = city.lat;
    lonField.value = city.lon;
    timeZone.value = city.zone;
    updateDate();
    closeList();
  }
  function choose(city) {
    clearResult();
    applyCity(city);
    calculate(false);
  }
  function suggest() {
    closeList();
    const query = normalize(cityField.value);
    if (!query) return;
    candidates = cities.filter(city => city.names.some(name => name.includes(query))).slice(0, 8);
    list.replaceChildren();
    if (!candidates.length) {
      el('locationNote').textContent = tr('未收录这个城市。请清空城市名，输入经纬度并选择当地时区。',
        'City not listed. Clear the name, enter coordinates and select the local time zone.');
      return;
    }
    candidates.forEach((city, i) => {
      const item = document.createElement('li');
      item.id = 'city-' + i;
      item.setAttribute('role', 'option');
      item.textContent = `${city.label} · ${tr(city.en, city.cn)} · ${city.zone}`;
      item.addEventListener('mousedown', e => e.preventDefault());
      item.addEventListener('click', () => choose(city));
      list.appendChild(item);
    });
    list.hidden = false;
    cityField.setAttribute('aria-expanded', 'true');
  }
  cityField.addEventListener('input', () => {
    clearResult();
    latField.value = lonField.value = timeZone.value = '';
    const match = cities.find(city => city.names.includes(normalize(cityField.value)));
    if (match) {
      latField.value = match.lat;
      lonField.value = match.lon;
      timeZone.value = match.zone;
      updateDate();
    }
    suggest();
  });
  cityField.addEventListener('keydown', event => {
    if (event.isComposing) return;
    if (event.key === 'Escape') closeList();
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      if (list.hidden) suggest();
      if (list.hidden) return;
      const n = candidates.length;
      active = event.key === 'ArrowDown' ? (active + 1) % n : (active <= 0 ? n - 1 : active - 1);
      Array.from(list.children).forEach((item, i) => item.setAttribute('aria-selected', String(i === active)));
      cityField.setAttribute('aria-activedescendant', list.children[active].id);
      list.children[active].scrollIntoView({block: 'nearest'});
    }
    if (event.key === 'Enter' && active >= 0) {
      event.preventDefault();
      choose(candidates[active]);
    }
  });
  document.addEventListener('click', event => { if (!event.target.closest('.city-field')) closeList(); });
  form.addEventListener('focusin', event => { if (event.target !== cityField) closeList(); });
  for (const field of [latField, lonField]) {
    field.addEventListener('input', () => {
      clearResult();
      if (cityField.value) timeZone.value = '';
      cityField.value = '';
    });
  }
  timeZone.addEventListener('change', () => {
    clearResult();
    updateDate();
  });
  dateField.addEventListener('input', () => { clearResult(); useToday = false; });
  el('today').addEventListener('click', () => {
    clearResult();
    useToday = true;
    if (!timeZone.value) return error(timeZone, tr('请先选当地时区。', 'Select the local time zone first.'));
    updateDate();
    calculate(false);
  });
  el('locate').addEventListener('click', () => {
    clearResult();
    const request = locationRequest;
    const failed = () => {
      if (request !== locationRequest) return;
      el('locate').disabled = false;
      el('locationNote').textContent = tr('未能获取定位，请选择城市或手填经纬度和时区。',
        'Location unavailable. Choose a city or enter coordinates and time zone.');
    };
    if (!navigator.geolocation) return failed();
    el('locate').disabled = true;
    el('locationNote').textContent = tr('正在获取位置…', 'Getting location…');
    navigator.geolocation.getCurrentPosition(pos => {
      if (request !== locationRequest) return;
      clearResult();
      latField.value = pos.coords.latitude.toFixed(5);
      lonField.value = pos.coords.longitude.toFixed(5);
      cityField.value = '';
      timeZone.value = deviceZone;
      updateDate();
      el('locationNote').textContent = tr('已选设备时区，请核对是否与所在地一致。', 'Using your device time zone. Check it matches your location.');
      calculate(false);
    }, failed, {timeout: 10000, enableHighAccuracy: false});
  });

  function duration(ms) {
    const minutes = Math.round(ms / 60000);
    const h = Math.floor(minutes / 60), m = minutes % 60;
    return (h ? h + tr(' 小时 ', ' h ') : '') + m + tr(' 分钟', ' min');
  }
  function calculate(scroll) {
    closeList();
    result.hidden = true;
    const decimal = /^[+-]?(?:\d+\.?\d*|\.\d+)$/;
    if (cityField.value.trim() && !cities.some(city => city.names.includes(normalize(cityField.value)))) {
      return error(cityField, tr('请从建议中选城市，或手动填写坐标和时区。', 'Choose a listed city or enter coordinates and time zone.'));
    }
    const lat = Number(latField.value), lon = Number(lonField.value);
    if (!decimal.test(latField.value.trim()) || Math.abs(lat) > 90) {
      return error(latField, tr('纬度应为 −90 到 90 之间的数字。', 'Latitude must be between −90 and 90.'));
    }
    if (!decimal.test(lonField.value.trim()) || Math.abs(lon) > 180) {
      return error(lonField, tr('经度应为 −180 到 180 之间的数字。', 'Longitude must be between −180 and 180.'));
    }
    if (!timeZone.value) return error(timeZone, tr('请设置目的地的时区。', 'Choose the destination time zone.'));
    const zone = solarTime.clock(timeZone.value);
    updateDate();
    if (!dateField.value || !dateField.validity.valid) {
      return error(dateField, tr('请选择 1800 至 2100 年的有效日期。', 'Choose a valid date from 1800 through 2100.'));
    }
    const data = solarTime.calculate(dateField.value, lat, lon, zone);
    if (!data) return error(dateField, tr('该时区跳过了这个日期，请更换日期。', 'This calendar date was skipped in the selected zone.'));

    const {events, bands, end} = data;
    const time = ms => zone.time(ms, end);
    const at = values => values.map(time).join(' / ') || '—';
    const intervals = pairs => pairs.map(([a, b]) => `${time(a)}–${time(b)}`).join(' / ') || '—';
    const degrees = value => value === null ? '—' : `${value.toFixed(1)}°`;
    const polar = data.polar === 'day' ? tr('极昼', 'Polar day') : tr('极夜', 'Polar night');
    const name = cityField.value.trim() || tr('自选坐标', 'Coordinates');
    el('placeDate').textContent = `${name} · ${dateField.value} · ${timeZone.value}`;
    el('sunriseTime').textContent = at(events.rise);
    el('sunsetTime').textContent = at(events.set);
    el('solarNoonTime').textContent = at(events.noons);
    el('dayLength').textContent = (data.polar ? `${polar} · ` : '') + duration(data.daylight);
    el('dawnTime').textContent = at(events.dawn);
    el('duskTime').textContent = at(events.dusk);
    el('blueHourAmTime').textContent = intervals(bands.morningBlue);
    el('blueHourPmTime').textContent = intervals(bands.eveningBlue);
    el('goldenHourAmTime').textContent = intervals(bands.morningGold);
    el('goldenHourPmTime').textContent = intervals(bands.eveningGold);
    el('civilTwilightDuration').textContent = duration(data.civil);
    el('goldenHourDuration').textContent = duration(data.gold);
    el('blueHourDuration').textContent = duration(data.blue);
    el('solarElevation').textContent = degrees(data.elevation);
    el('sunAzimuth').textContent = degrees(data.azimuth);
    result.hidden = false;
    if (scroll && result.getBoundingClientRect().top > innerHeight - 180) {
      result.scrollIntoView({block: 'start', behavior: 'instant'});
    }
  }

  const example = cities.find(city => city.en === tr('Beijing', 'New York'));
  el('example').addEventListener('click', () => { useToday = true; choose(example); });
  for (const city of cities.slice(0, 12)) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'ghost';
    button.textContent = city.label;
    button.addEventListener('click', () => choose(city));
    el('presets').appendChild(button);
  }
  form.addEventListener('submit', event => {
    event.preventDefault();
    clearResult();
    calculate(true);
  });
  el('copySun').addEventListener('click', async () => {
    const lines = [el('placeDate').textContent];
    result.querySelectorAll('dl > div').forEach(row => {
      lines.push(`${row.querySelector('dt').textContent}: ${row.querySelector('dd').textContent}`);
    });
    toast(await copyToolText(lines.join('\n')) ? tr('已复制结果', 'Result copied')
      : tr('复制失败，请手动选择结果复制', 'Copy failed. Select the result to copy manually.'));
  });
  const cityTodayBody = el('cityTodayBody');
  if (cityTodayBody) {
    const featured = ['北京', '上海', '广州', '深圳', '成都', '重庆', '杭州', '武汉', '西安', '南京', '天津', '苏州', '郑州', '长沙', '香港'];
    for (const nameCn of featured) {
      const city = cities.find(item => item.cn === nameCn);
      if (!city) continue;
      const zone = solarTime.clock(city.zone);
      const data = solarTime.calculate(zone.date(Date.now()), city.lat, city.lon, zone);
      if (!data) continue;
      const time = ms => zone.time(ms, data.end);
      const minutes = Math.round(data.daylight / 60000);
      const dayLength = data.polar
        ? (data.polar === 'day' ? tr('极昼', 'Polar day') : tr('极夜', 'Polar night'))
        : `${Math.floor(minutes / 60)}${tr('小时', 'h ')}${minutes % 60}${tr('分', 'm')}`;
      const row = document.createElement('tr');
      const head = document.createElement('th');
      head.scope = 'row';
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'city-link';
      button.textContent = city.label;
      button.addEventListener('click', () => {
        useToday = true;
        clearResult();
        applyCity(city);
        updateDate();
        calculate(true);
      });
      head.appendChild(button);
      row.appendChild(head);
      for (const value of [
        data.events.rise.map(time).join(' / ') || '—',
        data.events.set.map(time).join(' / ') || '—',
        dayLength
      ]) {
        const cell = document.createElement('td');
        cell.textContent = value;
        row.appendChild(cell);
      }
      cityTodayBody.appendChild(row);
    }
  }
  choose(example);
})();
