"""Browser regression checks for search, calculators and ID photos.

Run from the repo root with the same Python/Playwright/Chrome setup as
check_frontend_smoke.py. By default a loopback server is created for this run.
Only same-origin resources are allowed. Inputs are synthetic.
"""
import argparse
import base64
from datetime import date, timedelta
import json
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import subprocess
import sys
import threading
from urllib.parse import quote, urlsplit

from playwright.sync_api import sync_playwright


class Local(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Content-Security-Policy",
                         "default-src 'self' 'unsafe-inline' data: blob:; connect-src 'self'; frame-src 'none'")
        super().end_headers()

    def log_message(self, *_):
        pass


def fill(page, fields):
    for key, value in fields.items():
        page.locator('#' + key).fill(str(value))


def snapshot(page, target, path):
    page.locator(target).evaluate("el=>el.scrollIntoView({block:'start',behavior:'instant'})")
    page.screenshot(path=str(path))


def check_copy_fallback(page):
    result = page.evaluate("""async () => {
        const write = navigator.clipboard.writeText, original = document.execCommand;
        const previous = document.activeElement;
        navigator.clipboard.writeText = async () => { throw new Error('denied'); };
        const selection = [];
        try {
            document.execCommand = command => {
                const el = document.activeElement;
                selection.push([command, el.tagName, el.value]);
                return true;
            };
            const copied = await copyToolText('test');
            document.execCommand = () => false;
            const failed = await copyToolText('test');
            return {copied, failed, restored: previous === document.activeElement,
                    removed: !document.querySelector('textarea[readonly]'), selection};
        } finally {
            document.execCommand = original;
            navigator.clipboard.writeText = write;
        }
    }""")
    assert result == {'copied': True, 'failed': False, 'restored': True, 'removed': True,
                      'selection': [['copy', 'TEXTAREA', 'test']]}, result


def bonus(page, image):
    tests = [
        ((5000, 60000, 0, 0), '5,790.00', '3,480.00', '并入综合所得预计少缴 ¥2,310.00'),
        ((5000, 36000, 0, 0), '1,080.00', '1,080.00', '持平'),
        ((5000, 36000.01, 0, 0), '3,390.00', '1,080.00', '并入综合所得'),
        ((5000, 144000, 0, 0), '14,190.00', '11,880.00', '并入综合所得'),
        ((15000, 60000, 3000, 2000), '9,270.00', '9,480.00', '单独计税预计少缴 ¥210.00'),
        ((0, 0, 0, 0), '0.00', '0.00', '持平')
    ]
    fields = ['monthlySalary', 'bonusAmount', 'deduction', 'extraDeduction']
    results = []
    for values, separate, combined, expected in tests:
        fill(page, dict(zip(fields, values)))
        page.locator('button[onclick="calc()"]').click()
        actual = [page.inner_text('#' + k) for k in ['rSeparateTax', 'rCombinedTax', 'verdict']]
        assert actual[:2] == ['全年个税 ¥' + separate, '全年个税 ¥' + combined], actual
        assert expected in actual[2], actual
        if separate == combined:
            assert not page.locator('.comp-box.winner').count()
        results.append([values, actual])
        if len(results) == 1:
            snapshot(page, '.card:has(#monthlySalary)', image)
            page.click('#copyBonus')
            assert '5,790.00' in page.evaluate('window.copied')
            check_copy_fallback(page)
        if values[0] == 15000:
            assert page.inner_text('#rSeparate') == '¥194,730.00'
    for value in ['', '-1', '1.001', '1e20']:
        fill(page, {'bonusAmount': value})
        page.click('button[onclick="calc()"]')
        assert page.inner_text('#taxError') and not page.is_visible('#comparisonBox')
        assert page.is_disabled('#copyBonus')
    page.click('button[onclick="clearAll()"]')
    assert page.input_value('#bonusAmount') == '60000' and not page.inner_text('#taxError')
    return results


def refund(page, image):
    zh = page.locator('html').get_attribute('lang').startswith('zh')
    labels = ('预计可退', '预缴与应纳税额持平', '预计少缴') if zh else (
        'Estimated refund', 'No difference', 'Estimated shortfall')
    symbol = '¥' if zh else 'CNY '
    tests = [
        ((120000, 12000, 12000, 1200), 0, '120.00', '1,080.00'),
        ((120000, 0, 24000, 1080), 1, '0.00', '1,080.00'),
        ((120000, 0, 24000, 980), 2, '100.00', '1,080.00'),
        ((300000, 24000, 54000, 15180), 2, '300.00', '15,480.00'),
        ((45000, 0, 0, 12.34), 0, '12.34', '0.00'),
        ((0, 0, 0, 0), 1, '0.00', '0.00'),
    ]
    fields = ['income', 'social', 'deduction', 'prepaid']
    results = []
    for values, kind, diff, tax in tests:
        fill(page, dict(zip(fields, values)))
        page.click('#calcBtn')
        value = page.inner_text('#resultValue')
        assert value == f'{labels[kind]} {symbol}{diff}', value
        assert page.inner_text('#taxValue') == symbol + tax
        assert page.is_visible('#filingNote') == (kind == 2)
        results.append((values, value, tax))
        if len(results) == 1:
            snapshot(page, '.card:has(#refundForm)', image)
            page.click('#copyRefund')
            assert value in page.evaluate('window.copied')
    for field, value in [('income', ''), ('social', '-2'), ('deduction', '1e20'),
                         ('prepaid', '-1'), ('prepaid', '99.001')]:
        fill(page, {field: value})
        page.click('#calcBtn')
        assert page.inner_text('#taxError') and not page.is_visible('#result')
        assert page.locator('#' + field).get_attribute('aria-invalid') == 'true'
        fill(page, {field: 0})
    page.click('#resetBtn')
    assert [page.input_value('#' + f) for f in fields] == ['', '0', '0', '']
    assert not page.is_visible('#result') and not page.inner_text('#taxError')
    return results


def business(page, image):
    # Independent calendar oracle: State Council notices linked from the page.
    holidays = {
        2025: [('0101', 1), ('0128', 8), ('0404', 3), ('0501', 5), ('0531', 3), ('1001', 8)],
        2026: [('0101', 3), ('0215', 9), ('0404', 3), ('0501', 5), ('0619', 3), ('0925', 3), ('1001', 7)],
        2027: [('0101', 3), ('0205', 9), ('0403', 3), ('0501', 5), ('0609', 1), ('0915', 1), ('1001', 7)],
    }
    makeup = {2025: '0126 0208 0427 0928 1011', 2026: '0104 0214 0228 0509 0920 1010',
              2027: '0131 0214 0508 0926 1009'}
    expected = []
    results = {}
    for year, ranges in holidays.items():
        off = {date(year, int(s[:2]), int(s[2:])) + timedelta(days=i)
               for s, length in ranges for i in range(length)}
        for n in range(365):
            day = date(year, 1, 1) + timedelta(days=n)
            expected.append(day.strftime('%m%d') in makeup[year].split() or
                            (day.weekday() < 5 and day not in off))
        fill(page, {'startDate': f'{year}-01-01', 'endDate': f'{year + 1}-01-01'})
        page.click('#mode-between .btn-primary')
        counts = [int(page.inner_text('#' + key)) for key in
                  ['betweenDays', 'weekendDays', 'holidayDays', 'makeupDays']]
        assert counts[0] == sum(expected[-365:]) == 248 and sum(counts[:3]) == 365, counts
        assert counts[3] == len(makeup[year].split())
        results[str(year)] = counts
        if year == 2026:
            snapshot(page, '#mode-between', image)
            page.click('#resultBetween .copy-btn')
            assert page.evaluate('window.copied') == '248'
    actual = page.evaluate("""() => {
        const cal = workCalendar.create('all', '');
        const first = workCalendar.parse('2025-01-01');
        return Array.from({length:1095}, (_,i) => workCalendar.between(first+i, first+i+1, cal).days === 1);
    }""")
    assert expected == actual
    results['individual_dates_checked'] = len(expected)
    for start, end in [('2026-01-01', '2025-01-01'), ('1800-01-01', '2100-01-01'), ('', '2025-01-01')]:
        fill(page, {'startDate': start, 'endDate': end})
        page.click('#mode-between .btn-primary')
        assert page.inner_text('#mode-between .error') and not page.is_visible('#resultBetween')
    fill(page, {'startDate': '2026-01-04', 'endDate': '2026-01-04'})
    page.click('#mode-between .btn-primary')
    assert page.inner_text('#betweenDays') == '0'
    fill(page, {'startDate': '2026-01-04', 'endDate': '2026-01-05'})
    for preset, days in [('2026', '1'), ('weekdays', '0'), ('all', '1')]:
        page.click(f'#mode-between [data-preset="{preset}"]')
        page.click('#mode-between .btn-primary')
        assert page.inner_text('#betweenDays') == days
    for custom, expected in [('2026-01-04', '0'), ('2026-01-04\n+2026-01-04', '1')]:
        fill(page, {'holidaysBetween': custom})
        page.click('#mode-between .btn-primary')
        assert page.inner_text('#betweenDays') == expected
    fill(page, {'holidaysBetween': '2026-02-30'})
    page.click('#mode-between .btn-primary')
    assert page.inner_text('#mode-between .error') and not page.is_visible('#resultBetween')
    page.click('#mode-between .btn-danger')
    assert not page.input_value('#holidaysBetween')
    page.click('#quickDatesBetween button:last-child')
    year = page.evaluate('new Date().getFullYear()')
    assert page.input_value('#endDate') == f'{year + 1}-01-01'
    fill(page, {'startDate': '2027-12-30', 'endDate': '2028-01-06'})
    page.click('#mode-between .btn-primary')
    assert '超出' in page.inner_text('#ruleBetween')
    for mode, start, count, target in [('add', '2026-01-01', 1, '2026-01-04'),
                                        ('sub', '2026-01-05', 2, '2026-01-04'),
                                        ('add', '2026-12-31', 2, '2027-01-04'),
                                        ('sub', '2027-01-04', 2, '2026-12-31')]:
        page.click(f'[aria-controls="mode-{mode}"]')
        fill(page, {mode + 'StartDate': start, mode + 'Days': count})
        page.click('#mode-' + mode + ' .btn-primary')
        assert page.inner_text('#' + mode + 'ResultDate') == target
        results[mode + start] = target
        for bad in ['0', '1.5', '10000', '-1', '']:
            fill(page, {mode + 'Days': bad})
            page.click('#mode-' + mode + ' .btn-primary')
            assert page.inner_text('#mode-' + mode + ' .error')
    return results


def solar(page, image):
    # City-level reference: timeanddate.com/sun, monthly tables for 2026.
    # Different centre coordinates and rounding can move a result by a minute.
    tests = [
        ('成都', '2026-12-25', 'Asia/Shanghai', '07:58', '18:08'),
        ('Singapore', '2026-12-25', 'Asia/Singapore', '07:02', '19:06'),
        ('北京', '2026-12-25', 'Asia/Shanghai', '07:34', '16:54'),
        ('London', '2026-06-21', 'Europe/London', '04:43', '21:21'),
        ('New York', '2026-03-07', 'America/New_York', '06:20', '17:54'),
        ('纽约', '2026-03-08', 'America/New_York', '07:18', '18:55'),
        ('Kathmandu', '2026-06-21', 'Asia/Kathmandu', '05:08', '19:02'),
        ('Chengdu', '2026-06-21', 'Asia/Shanghai', '06:01', '20:09'),
    ]
    assert page.is_visible('#resultSection') and page.evaluate('scrollY') == 0
    assert page.locator('#presets button').count() >= 9
    results = []

    def minutes(text):
        h, m = map(int, text.split(':'))
        return h * 60 + m

    for name, day, zone, sunrise, sunset in tests:
        fill(page, {'dateInput': day, 'cityInput': name})
        if name == '成都':
            page.press('#cityInput', 'ArrowDown')
            page.press('#cityInput', 'Enter')
        elif name == 'Singapore':
            page.locator('#citySuggestions li').first.click()
        page.click('#calculateSun')
        assert page.input_value('#timeZone') == zone
        assert day in page.inner_text('#placeDate')
        rise, setting = [page.inner_text('#' + k) for k in ['sunriseTime', 'sunsetTime']]
        difference = [abs(minutes(expected) - minutes(actual)) for expected, actual in
                      [(sunrise, rise), (sunset, setting)]]
        assert max(difference) <= 3, (name, day, rise, setting)
        azimuth = float(page.inner_text('#sunAzimuth').strip('°'))
        assert 0 < azimuth < 180
        durations = [page.inner_text('#' + k) for k in ['goldenHourDuration', 'blueHourDuration']]
        assert all(v and v[0].isdigit() and not v.startswith('0 ') for v in durations)
        results.append(dict(city=name, date=day, zone=zone, sunrise=rise, sunset=setting,
                            reference=[sunrise, sunset], minutes_off=difference,
                            sunrise_azimuth=azimuth, photo_durations=durations))
        if name == '成都':
            assert 115 < azimuth < 119
            snapshot(page, '#resultSection', image)
            page.click('#copySun')
            assert rise in page.evaluate('window.copied') and zone in page.evaluate('window.copied')
    for day, polar in [('2026-06-21', ['极昼', 'Polar day']), ('2026-12-21', ['极夜', 'Polar night'])]:
        fill(page, {'cityInput': 'Tromso', 'dateInput': day})
        page.click('#calculateSun')
        assert page.inner_text('#sunriseTime') == page.inner_text('#sunsetTime') == '—'
        length = page.inner_text('#dayLength')
        assert any(label in length for label in polar)
        assert page.inner_text('#sunAzimuth') == '—'
        results.append({'date': day, 'Tromso': length})
    fill(page, {'latInput': 30.5728, 'lngInput': 104.0668, 'dateInput': '2026-12-25'})
    assert page.input_value('#cityInput') == '' and page.input_value('#timeZone') == ''
    page.click('#calculateSun')
    assert page.locator('#timeZone').get_attribute('aria-invalid') == 'true'
    page.select_option('#timeZone', 'Asia/Shanghai')
    page.click('#calculateSun')
    assert page.inner_text('#sunriseTime') == results[0]['sunrise']
    for field, value in [('lngInput', '-181'), ('latInput', '91'), ('latInput', '1abc'),
                         ('latInput', ''), ('dateInput', ''), ('cityInput', 'unknown_xyz')]:
        page.click('#example')
        fill(page, {field: value})
        page.click('#calculateSun')
        assert page.inner_text('#solarError') and not page.is_visible('#resultSection'), field
        assert page.locator('#' + field).get_attribute('aria-invalid') == 'true'
    page.evaluate("Date.now = () => Date.parse('2026-12-25T01:00:00Z')")
    page.click('#example')
    page.locator('#presets button').nth(6).click()
    page.click('#today')
    assert page.input_value('#dateInput') == '2026-12-24'
    page.locator('#presets button').first.click()
    assert page.input_value('#dateInput') == '2026-12-25'
    page.evaluate("""Object.defineProperty(navigator, 'geolocation', {value:{
        getCurrentPosition: (ok, fail) => fail({code:1})},configurable:true})""")
    page.click('#locate')
    assert page.inner_text('#locationNote') and not page.is_disabled('#locate')
    page.evaluate("""Object.defineProperty(navigator, 'geolocation', {value:{
        getCurrentPosition: ok => ok({coords:{latitude:30.5728, longitude:104.0668}})}})""")
    page.click('#locate')
    assert page.input_value('#timeZone') == 'Asia/Shanghai'
    assert page.inner_text('#sunriseTime') == results[0]['sunrise']
    return results


def photo(page, image):
    # An asymmetric test pattern with transparent margins; no user images.
    source = page.evaluate("""() => {
        const c = document.createElement('canvas');
        c.width = 600; c.height = 800;
        const ctx = c.getContext('2d');
        const gradient = ctx.createLinearGradient(0, 0, 600, 800);
        gradient.addColorStop(0, '#32d1ba'); gradient.addColorStop(1, '#5535ee');
        ctx.fillStyle = gradient; ctx.fillRect(60, 80, 480, 640);
        ctx.fillStyle = '#fcce76'; ctx.fillRect(100, 140, 120, 280);
        return c.toDataURL().split(',')[1];
    }""")
    original = {'name': 'pattern.png', 'mimeType': 'image/png', 'buffer': base64.b64decode(source)}
    assert page.is_disabled('#downloadBtn') and page.is_disabled('#downloadPngBtn')
    page.set_input_files('#fileInput', original)
    page.wait_for_selector('#canvasToolbar', state='visible')
    assert '600 × 800' in page.inner_text('#dpiInfo')
    page.click('[data-color="#438edb"]')
    canvas = page.locator('#photoCanvas')
    assert canvas.evaluate("c=>Array.from(c.getContext('2d').getImageData(2,2,1,1).data)") == [67, 142, 219, 255]
    initial = canvas.evaluate('c=>c.toDataURL()')
    page.click('#rotateLeftBtn')
    assert canvas.evaluate('c=>c.toDataURL()') != initial
    page.click('#rotateRightBtn')
    assert canvas.evaluate('c=>c.toDataURL()') == initial
    page.click('#zoomInBtn')
    zoomed = canvas.evaluate('c=>c.toDataURL()')
    assert zoomed != initial
    canvas.press('Shift+ArrowRight')
    assert canvas.evaluate('c=>c.toDataURL()') != zoomed
    canvas.scroll_into_view_if_needed()
    bounds = canvas.bounding_box()
    x, y = bounds['x'] + bounds['width'] / 2, bounds['y'] + bounds['height'] / 2
    moved = canvas.evaluate('c=>c.toDataURL()')
    if page.viewport_size['width'] == 375:
        session = page.context.new_cdp_session(page)
        for event, points in [('touchStart', [{'x': x, 'y': y}]),
                              ('touchMove', [{'x': x - 15, 'y': y - 18}]), ('touchEnd', [])]:
            session.send('Input.dispatchTouchEvent', {'type': event, 'touchPoints': points})
        session.detach()
    else:
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(x - 15, y - 18, steps=3)
        page.mouse.up()
    assert canvas.evaluate('c=>c.toDataURL()') != moved
    page.click('#resetBtn')
    assert canvas.evaluate('c=>c.toDataURL()') == initial
    snapshot(page, '.photo-layout', image)

    def download(button, kind, w, h):
        with page.expect_download() as info:
            page.click(button)
        item = info.value
        raw = Path(item.path()).read_bytes()
        assert raw.startswith(b'\x89PNG' if kind == 'png' else b'\xff\xd8')
        data = base64.b64encode(raw).decode()
        decoded = page.evaluate("""async ([type, data]) => {
            const img = new Image(); img.src = 'data:image/' + type + ';base64,' + data;
            await img.decode();
            const c = document.createElement('canvas');
            c.width = img.width; c.height = img.height;
            c.getContext('2d').drawImage(img, 0, 0);
            return [img.width, img.height, c.toDataURL() === document.getElementById('photoCanvas').toDataURL()];
        }""", [kind, data])
        assert decoded[:2] == [w, h], decoded
        if kind == 'png':
            assert decoded[2], 'PNG pixels differ from the preview'
        return dict(name=item.suggested_filename, format=kind, size=decoded[:2], bytes=len(raw))

    files = [download('#downloadBtn', 'jpeg', 295, 413)]
    page.click('[data-w="custom"]')
    fill(page, {'customW': '0', 'customH': '9999'})
    assert page.is_disabled('#downloadBtn') and page.inner_text('#sizeError')
    fill(page, {'customW': 361, 'customH': 509})
    page.click('#rotateRightBtn')
    page.click('#zoomInBtn')
    canvas.press('Shift+ArrowUp')
    files.append(download('#downloadPngBtn', 'png', 361, 509))
    page.click('#clearBtn')
    assert page.is_disabled('#downloadBtn') and not canvas.is_visible()
    for data in [b'', b'<svg/>', b'\x89PNG\r\n\x1a\ncorrupt']:
        page.set_input_files('#fileInput', dict(original, buffer=data))
        page.wait_for_selector('#photoError:not(:empty)')
        assert page.is_disabled('#downloadBtn') and not canvas.is_visible()
    page.evaluate("""b64 => {
        const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
        const transfer = new DataTransfer();
        transfer.items.add(new File([bytes], 'drag.png', {type: 'image/png'}));
        document.getElementById('dropZone').dispatchEvent(new DragEvent('drop', {dataTransfer: transfer}));
    }""", source)
    page.wait_for_selector('#canvasToolbar')
    page.click('[data-h="626"]')
    files.append(download('#downloadPngBtn', 'png', 413, 626))
    return files


def search(page, image):
    home = page.url
    zh = page.locator('html').get_attribute('lang').startswith('zh')
    prefix = '/' if zh else '/en/'
    assert page.locator('#homeLinks nav a').count() == 13
    assert page.locator('#toolsGrid button.cat-header .cat-name').count() == (11 if zh else 15)
    assert page.locator('#browseCategory option').count() == 17
    assert page.locator('.featured-group a').evaluate_all('links=>new Set(links.map(a=>a.href)).size === links.length')
    page.screenshot(path=str(image.with_name('default-' + image.name)))
    defaults = page.locator('#toolsGrid .tool-card').count()
    assert defaults > 75
    cases = [
        ('日落时间', 'sunrise-sunset-calculator'), ('明天日出时间', 'sunrise-sunset-calculator'),
        ('退税金额怎么算出来的', 'tax-refund-calculator'), ('年终奖', 'bonus-tax-calculator'),
        ('工作日计算器', 'business-days-calculator'), ('电池检测', 'battery-status'),
        ('电池健康度查询', 'battery-status'), ('浏览器测试', 'browser-feature-detector'),
        ('查域名', 'whois-domain-lookup'), ('哈希比对', 'hash-diff-checker'),
        ('报名照片', 'id-photo-cropper'), ('  ＤＰＩ计算  ', 'dpi-calculator'),
        ('落日时间', 'sunrise-sunset-calculator'), ('图片二值化', 'image-threshold'),
        ('字体动画', 'text-animation-generator'), ('时钟全屏显示', 'full-screen-clock'),
    ] if zh else [
        ('sunrise time', 'sunrise-sunset-calculator'), ('tax refund', 'tax-refund-calculator'),
        ('battery health', 'battery-status'), ('workdays', 'business-days-calculator'),
        ('passport photo', 'id-photo-cropper'), ('domain lookup', 'whois-domain-lookup'),
        ('  MERGE   PDF ', 'pdf-merge'), ('browser test', 'browser-feature-detector'),
        ('fullscreen clock', 'full-screen-clock'), ('binarize image', 'image-threshold'),
    ]
    results = []
    for q, slug in cases:
        fill(page, {'searchInput': q})
        first = page.locator('#toolsGrid a.tool-card').first
        first.wait_for(state='visible')
        assert first.get_attribute('href') == prefix + slug + '/', (q, first.inner_text())
        results.append((q, first.get_attribute('href')))
        if len(results) == 1:
            snapshot(page, '#tools', image)
            page.click('#toolsGrid .cat-header')
            assert not first.is_visible()
            page.click('#toolsGrid .cat-header')
            assert first.is_visible()
            page.press('#searchInput', 'Enter')
            assert first.evaluate('el=>el === document.activeElement')
    fill(page, {'searchInput': '<svg onload=window.injected=1>unlikely_zzz'})
    assert page.is_visible('#noResults') and not page.locator('#toolsGrid .tool-card').count()
    assert not page.evaluate('window.injected')
    page.click('#resetSearch')
    assert page.locator('#toolsGrid .tool-card').count() == defaults and page.is_visible('#homeLinks')
    page.select_option('#browseCategory', 'data-tools')
    assert page.locator('#toolsGrid .cat-group[data-cat="data-tools"] a.tool-card').count() == 1
    page.click('#clearSearch')
    assert page.input_value('#browseCategory') == ''
    page.click('[data-category="calc-tools"]')
    assert page.locator('#toolsGrid .tool-card').count() == 40
    page.click('#toolsGrid .load-more')
    assert page.locator('#toolsGrid .tool-card').count() == 80
    if page.is_visible('#categoryFilter'):
        page.select_option('#categoryFilter', 'all')
    else:
        page.click('.cat-tab[data-cat="all"]')
    assert page.locator('#toolsGrid .tool-card').count() == defaults
    page.goto(home + '?utm_source=check&q=' + quote(cases[0][0]), wait_until='load')
    page.wait_for_selector('#toolsGrid a.tool-card')
    assert page.input_value('#searchInput') == cases[0][0]
    assert page.locator('#toolsGrid a.tool-card').first.get_attribute('href') == prefix + cases[0][1] + '/'
    assert urlsplit(page.url).query == 'utm_source=check'
    fill(page, {'searchInput': ''})
    assert page.locator('#toolsGrid .tool-card').count() == defaults
    assert not page.is_visible('#noResults') and not page.inner_text('#resultCount')
    # Hold back the first response to force an out-of-order input sequence.
    data_url = '**/tools-data-' + ('cn' if zh else 'en') + '.json'
    held = []
    page.route(data_url, lambda route: held.append(route))
    page.goto(home, wait_until='load')
    with page.expect_request(data_url):
        fill(page, {'searchInput': cases[0][0]})
    page.wait_for_selector('#loading')
    fill(page, {'searchInput': cases[2][0]})
    assert len(held) == 1
    held[0].continue_()
    page.wait_for_selector('#toolsGrid a.tool-card')
    assert page.locator('#toolsGrid a.tool-card').first.get_attribute('href') == prefix + cases[2][1] + '/'
    page.goto(home, wait_until='load')
    with page.expect_request(data_url):
        page.select_option('#browseCategory', 'text-tools')
    page.wait_for_selector('#loading')
    page.click('#clearSearch')
    assert page.locator('#toolsGrid .tool-card').count() == defaults
    assert len(held) == 2
    held[1].continue_()
    page.wait_for_selector('#categoryFilter option', state='attached')
    assert page.locator('#toolsGrid .tool-card').count() == defaults
    assert page.is_visible('#homeLinks') and not page.is_visible('#loading')
    page.unroute(data_url)
    page.route(data_url, lambda route: route.abort(), times=1)
    page.goto(home, wait_until='load')
    fill(page, {'searchInput': cases[0][0]})
    page.wait_for_selector('#retrySearch')
    page.click('#retrySearch')
    page.wait_for_selector('#toolsGrid a.tool-card')
    assert page.locator('#toolsGrid a.tool-card').first.get_attribute('href') == prefix + cases[0][1] + '/'
    page.press('#searchInput', 'Escape')
    assert page.locator('#toolsGrid .tool-card').count() == defaults
    return {'default_cards': defaults, 'first_links': results, 'deep_link': True,
            'slow_load': True, 'clear_during_load': True, 'aborted_load_then_retry': True}


CASES = {
    'bonus': ('/bonus-tax-calculator/', bonus),
    'refund': ('/tax-refund-calculator/', refund),
    'refund-en': ('/en/tax-refund-calculator/', refund),
    'business': ('/business-days-calculator/', business),
    'sun': ('/sunrise-sunset-calculator/', solar),
    'sun-en': ('/en/sunrise-sunset-calculator/', solar),
    'photo': ('/id-photo-cropper/', photo),
    'home': ('/', search),
    'home-en': ('/en/', search),
}


def run(args, base):
    args.out_dir.mkdir(parents=True, exist_ok=True)
    cases = args.only or list(CASES)
    if args.smoke:
        paths = list(dict.fromkeys(CASES[name][0] for name in cases))
        return subprocess.call([sys.executable, 'scripts/check_frontend_smoke.py',
                                '--base-url', base, '--out-dir', str(args.out_dir / 'smoke'),
                                '--pages', *paths])
    records = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome', headless=True)
        for width in [1440, 375]:
            ctx = browser.new_context(viewport={'width': width, 'height': 1000 if width == 1440 else 812},
                                      timezone_id='Asia/Shanghai', locale='zh-CN', reduced_motion='reduce',
                                      has_touch=(width == 375))
            ctx.route('**/*', lambda route: route.continue_()
                      if route.request.url.startswith((base + '/', 'blob:', 'data:')) else route.abort())
            ctx.add_init_script("""Object.defineProperty(navigator, 'clipboard', {
                value:{writeText:async text => { window.copied = text; }},configurable:true
            });""")
            for name in cases:
                path, case = CASES[name]
                page = ctx.new_page()
                page.set_default_timeout(20000 if args.base_url else 8000)
                errors = []
                page.on('pageerror', lambda e: errors.append(str(e)))
                page.on('response', lambda r: errors.append([urlsplit(r.url).path, r.status])
                        if r.url.startswith(base + '/') and r.status >= 400 else None)
                status = page.goto(base + path, wait_until='load').status
                assert status == 200, (path, status)
                result = case(page, args.out_dir / f'{name}-{width}.png')
                assert not errors, (name, errors)
                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), (name, width)
                records.append(dict(name=name, path=path, width=width, status=status, errors=errors,
                                    output=result, browser=browser.version))
                print(name, width, 'ok', flush=True)
                page.close()
            ctx.close()
        browser.close()
    (args.out_dir / 'results.json').write_text(json.dumps(
        {'site': args.base_url or 'loopback', 'third_party': 'blocked', 'records': records},
        indent=2, ensure_ascii=False) + '\n', encoding='utf8')
    return 0


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--base-url')
    parser.add_argument('--out-dir', type=Path, default=Path('quality/entry-workflows'))
    parser.add_argument('--only', nargs='+', choices=CASES)
    parser.add_argument('--smoke', action='store_true', help='Run the standard smoke suite locally')
    args = parser.parse_args()
    if args.base_url:
        if args.smoke:
            parser.error('Use --smoke only with the isolated loopback server')
        return run(args, args.base_url.rstrip('/'))
    with ThreadingHTTPServer(('127.0.0.1', 0), Local) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            return run(args, f'http://127.0.0.1:{server.server_port}')
        finally:
            server.shutdown()


if __name__ == '__main__':
    sys.exit(main())
