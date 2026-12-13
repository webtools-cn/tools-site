#!/usr/bin/env python3
"""canonical 合并（2026-12-13）：将 0 点击重复页的 canonical 指向家族主页面。

约束（用户定于 2026-12-13）：
- 不改 URL、不删页面、页面保持可访问；
- 只处理 Bing 近 3 个月 0 点击的重复页（有点击的页面一律不动）；
- 幂等：重复执行结果一致。

用法：python3 scripts/consolidate_canonical_20261213.py [--dry-run]
"""
import re
import sys
import os

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# 弱页 slug -> 家族主页面 slug（全部为 0 点击页，数据来源 quality/bing-pages-3m.csv）
CANONICAL_MAP = {
    'reaction-time-test': 'reaction-test',
    'time-duration-calc': 'time-calculator',
    'time-duration-calculator': 'time-calculator',
    'elapsed-time-calculator': 'time-calculator',
    'unicode-decode': 'unicode-lookup',
    'unicode-escape': 'unicode-lookup',
    'unicode-explorer': 'unicode-lookup',
    'unicode-finder': 'unicode-lookup',
    'unicode-inspector': 'unicode-lookup',
    'unicode-analyzer': 'unicode-lookup',
    'unicode-converter': 'unicode-lookup',
    'workdays-calculator': 'business-days-calculator',
    'compass-online': 'online-compass',
    'caffeine-decay-calc': 'caffeine-half-life-calculator',
    'caffeine-intake-calculator': 'caffeine-calculator',
    'atbash-cipher': 'atbash',
    'keyboard-tester': 'keyboard-key-tester',
    'currency-converter-with-rates': 'currency-converter',
    'countdown-timer': 'countdown',
    'online-stopwatch': 'stopwatch',
    'random-name': 'random-name-generator',
}


def main():
    dry = '--dry-run' in sys.argv
    changed, skipped = [], []
    for weak, strong in sorted(CANONICAL_MAP.items()):
        f = os.path.join(BASE, weak, 'index.html')
        if not os.path.exists(f):
            print(f'MISSING  {weak}/index.html')
            continue
        html = open(f, encoding='utf-8').read()
        target = f'https://free-toolbase.com/{strong}/'
        m = re.search(r'<link[^>]*rel="canonical"[^>]*>', html)
        if m:
            tag = m.group(0)
            new_tag = re.sub(r'href="[^"]*"', f'href="{target}"', tag)
            if tag == new_tag:
                skipped.append(weak)
                continue
            new_html = html.replace(tag, new_tag, 1)
        else:
            # 无 canonical 的页面：在 </title> 后插入
            tm = re.search(r'</title>', html)
            if not tm:
                print(f'NO-TITLE {weak}/index.html')
                continue
            ins = f'\n<link rel="canonical" href="{target}"/>'
            new_html = html[:tm.end()] + ins + html[tm.end():]
        if new_html == html:
            print(f'FAIL     {weak} (replacement unchanged)')
            continue
        changed.append(f'{weak} -> {strong}')
        if not dry:
            open(f, 'w', encoding='utf-8').write(new_html)

    print(f'{"[dry-run] " if dry else ""}changed {len(changed)}, already-ok {len(skipped)}')
    for c in changed:
        print('  ', c)
    for s in skipped:
        print('   (ok)', s)


if __name__ == '__main__':
    main()
