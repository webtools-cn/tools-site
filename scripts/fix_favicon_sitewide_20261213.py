#!/usr/bin/env python3
"""全站 favicon 404 修复（2026-12-13）：把解析后不存在的 icon 链接统一为 /favicon.svg。

判定方式：按页面所在目录解析 <link rel="icon"> 的 href，目标文件不存在即视为 404 链接。
只处理 favicon 类资源（favicon.svg / favicon.ico / favicon.png / favicon-32x32.png /
favicon-16x16.png），其他缺失链接只报告不修改。幂等：重复执行不产生变化。

用法：python3 scripts/fix_favicon_sitewide_20261213.py [--dry-run] [--max-files N]
"""
import os
import re
import sys

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SKIP_DIRS = {'.git', 'scripts', 'quality', 'feedback-worker', 'node_modules'}
FAVICON_BASENAMES = {'favicon.svg', 'favicon.ico', 'favicon.png', 'favicon-32x32.png', 'favicon-16x16.png'}
CANONICAL_TAG = '<link rel="icon" type="image/svg+xml" href="/favicon.svg">'
ICON_RE = re.compile(r'<link[^>]*rel="icon"[^>]*>')
SCRIPT_STYLE_RE = re.compile(r'<(script|style)\b[^>]*>.*?</\1\s*>', re.S | re.I)


def outside_masked_ranges(s):
    """返回 (script/style) 区域列表，匹配到这些区域内的 icon 标签一律跳过。"""
    return [(m.start(), m.end()) for m in SCRIPT_STYLE_RE.finditer(s)]


def in_masked(pos, ranges):
    for a, b in ranges:
        if a <= pos < b:
            return True
    return False


def icon_target(root_rel, href):
    """返回 href 对应的仓库相对路径；无法本地判定时返回 None。"""
    if href.startswith(('http://', 'https://', 'data:')):
        return None
    if href.startswith('/'):
        return href.lstrip('/')
    return os.path.normpath(os.path.join(root_rel, href))


def main():
    dry = '--dry-run' in sys.argv
    max_files = None
    if '--max-files' in sys.argv:
        max_files = int(sys.argv[sys.argv.index('--max-files') + 1])

    changed, skipped_nonfavicon, already_ok = [], [], 0
    for root, dirs, files in os.walk(BASE):
        rel_root = os.path.relpath(root, BASE)
        if rel_root == '.':
            rel_root = ''
        if rel_root.split(os.sep)[0] in SKIP_DIRS:
            dirs[:] = []
            continue
        if 'index.html' not in files:
            continue
        f = os.path.join(root, 'index.html')
        s = open(f, encoding='utf-8', errors='ignore').read()
        masked = outside_masked_ranges(s)
        tags = [m for m in ICON_RE.finditer(s) if not in_masked(m.start(), masked)]
        if not tags:
            continue
        broken, keep = [], []
        for m in tags:
            tag = m.group(0)
            hm = re.search(r'href="([^"]+)"', tag)
            if not hm:
                continue
            href = hm.group(1)
            target = icon_target(rel_root, href)
            if target is None or os.path.exists(os.path.join(BASE, target)):
                keep.append(tag)
            else:
                broken.append((m.start(), m.end(), tag, href))
        if not broken:
            already_ok += 1
            continue
        if not all(os.path.basename(h.split('?')[0]) in FAVICON_BASENAMES for _, _, _, h in broken):
            skipped_nonfavicon.append((os.path.relpath(f, BASE), [h for _, _, _, h in broken]))
            continue
        # 按位置从后往前修改：删除全部 broken 标签；若无有效标签，把第一个 broken 替换为统一标签
        edits = []
        for idx, (a, b, tag, _) in enumerate(broken):
            repl = CANONICAL_TAG if (not keep and idx == 0) else ''
            edits.append((a, b, repl))
        edits.sort(key=lambda x: -x[0])
        new_s = s
        for a, b, repl in edits:
            new_s = new_s[:a] + repl + new_s[b:]
        changed.append(os.path.relpath(f, BASE))
        if not dry:
            open(f, 'w', encoding='utf-8').write(new_s)
        if max_files and len(changed) >= max_files:
            break

    print(f'{"[dry-run] " if dry else ""}fixed {len(changed)}, already-ok {already_ok}, skipped-nonfavicon {len(skipped_nonfavicon)}')
    for c in changed[:15]:
        print('  fixed:', c)
    if len(changed) > 15:
        print(f'  ... and {len(changed)-15} more')
    for c, hrefs in skipped_nonfavicon[:10]:
        print('  SKIP (non-favicon):', c, hrefs)


if __name__ == '__main__':
    main()
