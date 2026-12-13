#!/usr/bin/env python3
"""给全站 HTML 注入反馈组件引用（幂等）。

规则:
1. 已有 js/feedback.js 的页面跳过；
2. 插到 bauval 广告脚本之前（保持广告脚本仍在最后）；
3. 无广告脚本则插到 </body> 之前，两者都没有则追加到文件末尾；
4. 带旧版 GitHub Issues 反馈组件（id="feedback-widget"）的页面，
   顺带移除旧组件及其脚本块，避免同页出现两个反馈入口。
"""
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TAG = '<script src="/js/feedback.js" defer></script>\n'
SKIP_DIRS = {'.git', 'quality', '_gen', 'scripts', 'chrome-extension', 'feedback-worker'}
SKIP_FILES = {'feedback-widget.html'}


def main():
    added, skipped, failed, cleaned = 0, 0, 0, []
    for dirpath, dirnames, filenames in os.walk(ROOT):
        dirnames[:] = [d for d in dirnames if d not in SKIP_DIRS]
        for name in filenames:
            if not name.endswith('.html'):
                continue
            if name in SKIP_FILES or name.startswith('google'):
                continue
            path = os.path.join(dirpath, name)
            rel = os.path.relpath(path, ROOT)
            try:
                s = open(path, encoding='utf-8').read()
            except UnicodeDecodeError:
                failed += 1
                print('SKIP(encoding)', rel)
                continue

            if 'js/feedback.js' in s:
                skipped += 1
                continue

            had_old = '<div id="feedback-widget"' in s
            if had_old:
                s = remove_old_widget(s)

            pos = s.find('bauval.org')
            if pos != -1:
                start = s.rfind('<script', 0, pos)
                if start != -1:
                    s = s[:start] + TAG + s[start:]
                else:
                    s = insert_before_body_end(s)
            else:
                s = insert_before_body_end(s)

            open(path, 'w', encoding='utf-8').write(s)
            added += 1
            if had_old:
                cleaned.append(rel)

    print(f'added={added} skipped_existing={skipped} failed={failed}')
    if cleaned:
        print(f'old_widget_cleaned={len(cleaned)}:')
        for r in cleaned:
            print(' -', r)


def insert_before_body_end(s):
    b = s.rfind('</body>')
    if b != -1:
        return s[:b] + TAG + s[b:]
    if not s.endswith('\n'):
        s += '\n'
    return s + TAG


def remove_old_widget(s):
    # 旧组件 = <div id="feedback-widget"> ... </div></div> + 紧随的 toggleFeedback 脚本块
    while True:
        i = s.find('<div id="feedback-widget"')
        if i == -1:
            break
        j = s.find('<script>', i)
        if j == -1:
            break
        k = s.find('</script>', j)
        if k == -1:
            break
        seg = s[j:k]
        if 'toggleFeedback' not in seg:
            break
        s = s[:i] + s[k + len('</script>'):]
    # 清理残留的旧脚本块定义（可能重复出现）
    while True:
        m = re.search(r'<script>\s*function toggleFeedback\(\)', s)
        if not m:
            break
        k = s.find('</script>', m.start())
        if k == -1:
            break
        s = s[:m.start()] + s[k + len('</script>'):]
    return s


if __name__ == '__main__':
    main()
