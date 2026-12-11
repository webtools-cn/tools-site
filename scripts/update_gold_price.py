#!/usr/bin/env python3
"""抓取黄金现货价并写入 gold-price/data.json（供 GitHub Actions 每日运行）"""
import json, os, sys, urllib.request
from datetime import datetime, timezone

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'gold-price', 'data.json')
API = 'https://api.gold-api.com/price/XAU'
MAX_DAYS = 400


def fetch():
    req = urllib.request.Request(API, headers={'User-Agent': 'free-toolbase-gold/1.0'})
    with urllib.request.urlopen(req, timeout=20) as r:
        d = json.load(r)
    return float(d['price']), d['updatedAt']


def main():
    try:
        price, updated = fetch()
    except Exception as e:
        print('fetch failed:', e)
        return 1

    data = {'history': []}
    if os.path.exists(OUT):
        try:
            data = json.load(open(OUT, encoding='utf-8'))
        except Exception:
            data = {'history': []}

    hist = data.get('history') or []
    day = datetime.now(timezone.utc).strftime('%Y-%m-%d')
    entry = {'d': day, 'p': round(price, 2), 't': updated}
    for i, h in enumerate(hist):
        if h.get('d') == day:
            hist[i] = entry
            break
    else:
        hist.append(entry)

    hist = sorted(hist, key=lambda x: x['d'])[-MAX_DAYS:]
    data = {'updated': datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'),
            'unit': 'USD/oz', 'source': 'gold-api.com', 'history': hist}
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
    print('ok: %s %.2f (%d points)' % (day, price, len(hist)))
    return 0


sys.exit(main())
