#!/usr/bin/env python3
"""Top 20 工具页 Banner 300x250 广告位 rollout（2026-12-16）。

广告位：Adsterra Banner 300x250（ad unit 32886061，key 9b761e7a69b3c792689556ec40d029d6）
- 幂等：页面已含 ad-banner-300x250 则跳过；
- 插入位置：内容底部、相关工具区块之前；
- 兜底：2.5s 内无 iframe 注入则隐藏容器（AdBlock / 未填充不留空白）。
"""
import os
import sys

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

AD_SLOT = '''    <div id="ad-banner-300x250" style="margin:24px auto;max-width:300px;min-height:250px;display:flex;justify-content:center;align-items:center">
      <script>
        atOptions = {
          'key' : '9b761e7a69b3c792689556ec40d029d6',
          'format' : 'iframe',
          'height' : 250,
          'width' : 300,
          'params' : {}
        };
      </script>
      <script data-cfasync="false" src="https://bauval.org/22/9b761e7a69b3c792689556ec40d029d6"></script>
    </div>
    <script>
      setTimeout(function () {
        var slot = document.getElementById('ad-banner-300x250');
        if (slot && !slot.querySelector('iframe')) { slot.style.display = 'none'; }
      }, 2500);
    </script>
'''

# slug -> 插入锚点
TARGETS = {
    'sunrise-sunset-calculator': '<section class="related-tools"',
    'ip-lookup': '<section class="related-tools"',
    'acronym-finder': '<section class="related-tools"',
    'currency-converter': '<section class="related-tools"',
    'battery-capacity-tester': '<section class="related-tools"',
    'resolution-calculator': '<section class="related-tools"',
    'battery-status': '<section class="related-tools"',
    'unicode-lookup': '<section class="related-tools"',
    'dpi-calculator': '<section class="related-tools"',
    'log-viewer': '<section class="related-tools"',
    'reaction-test': '<section class="related-tools"',
    'pronunciation-guide': '<section class="related-tools"',
    'mass-converter': '<h2>🔗 相关工具</h2>',
    'hash-diff-checker': '<section class="related-tools"',
    'tax-calculator': '<section class="related-tools"',
    'ral-color-converter': '<section class="related-tools"',
    'time-calculator': '<section class="related-tools"',
    'vision-test': '<section class="related-tools"',
    'token-estimator': '<section class="related-tools"',
    'color-temperature-converter': '<section class="related-tools"',
}


def main():
    dry = '--dry-run' in sys.argv
    changed, skipped, failed = [], [], []
    for slug, anchor in TARGETS.items():
        f = os.path.join(BASE, slug, 'index.html')
        if not os.path.exists(f):
            failed.append((slug, 'missing file'))
            continue
        s = open(f, encoding='utf-8').read()
        if 'ad-banner-300x250' in s:
            skipped.append(slug)
            continue
        if 'atOptions' in s:
            failed.append((slug, 'atOptions conflict'))
            continue
        idx = s.find(anchor)
        if idx == -1:
            failed.append((slug, 'anchor not found'))
            continue
        line_start = s.rfind('\n', 0, idx) + 1
        new_s = s[:line_start] + AD_SLOT + s[line_start:]
        changed.append(slug)
        if not dry:
            open(f, 'w', encoding='utf-8').write(new_s)
    print(f'{"[dry-run] " if dry else ""}changed={len(changed)} skipped={len(skipped)} failed={len(failed)}')
    for s in changed:
        print('  +', s)
    for s, why in failed:
        print('  !', s, why)


if __name__ == '__main__':
    main()
