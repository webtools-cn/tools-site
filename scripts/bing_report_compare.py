#!/usr/bin/env python3
"""Bing 流量报告对比（每 3 日复盘任务使用）。

用法：
  python3 scripts/bing_report_compare.py <new_dir> [--prev <prev_dir>]

目录内约定文件（Bing Webmaster 下载的 CSV，可直接重命名）：
  keywords.csv / pages.csv / device.csv / country.csv
输出：<new_dir>/report.md 并在 stdout 打印。

Bing CSV 表头：
  Keyword|Page|Device|Country, Impressions, Clicks, CTR, Avg. Position
"""
import csv
import glob
import os
import re
import sys


def read_csv(path):
    rows = []
    if not os.path.exists(path):
        return rows
    with open(path, encoding='utf-8-sig') as f:
        reader = csv.DictReader(f)
        keycol = reader.fieldnames[0] if reader.fieldnames else None
        for r in reader:
            try:
                rows.append({
                    'key': r[keycol],
                    'imp': int(float(r['Impressions'])),
                    'clk': int(float(r['Clicks'])),
                    'ctr': r.get('CTR', ''),
                    'pos': float(r['Avg. Position']) if r.get('Avg. Position') else 0.0,
                })
            except (ValueError, KeyError, TypeError):
                continue
    return rows


def totals(rows):
    return sum(r['imp'] for r in rows), sum(r['clk'] for r in rows)


def find_prev(new_dir):
    parent = os.path.dirname(os.path.abspath(new_dir.rstrip('/')))
    candidates = sorted(
        d for d in glob.glob(os.path.join(parent, '*'))
        if os.path.isdir(d) and re.match(r'^\d{4}-\d{2}-\d{2}$', os.path.basename(d)) and os.path.abspath(d) != os.path.abspath(new_dir)
    )
    return candidates[-1] if candidates else None


def compare(cur, prev, topn=10, min_imp=100):
    cur_map = {r['key']: r for r in cur}
    prev_map = {r['key']: r for r in prev}
    movers = []
    for k, c in cur_map.items():
        p = prev_map.get(k)
        movers.append({
            'key': k,
            'd_clk': c['clk'] - (p['clk'] if p else 0),
            'd_imp': c['imp'] - (p['imp'] if p else 0),
            'cur': c,
            'is_new': p is None,
        })
    lost = [{'key': k, 'cur': None, 'prev': v, 'd_clk': -v['clk']} for k, v in prev_map.items() if k not in cur_map]
    up = sorted([m for m in movers if m['d_clk'] > 0], key=lambda x: -x['d_clk'])[:topn]
    down = sorted([m for m in movers if m['d_clk'] < 0], key=lambda x: x['d_clk'])[:topn]
    lost_sorted = sorted(lost, key=lambda x: x['d_clk'])[:topn]
    low_ctr = sorted(
        [m for m in movers if m['cur'] and m['cur']['imp'] >= min_imp and _ctr_val(m['cur']) < 0.01],
        key=lambda x: -x['cur']['imp'],
    )[:10]
    return up, down, lost_sorted, low_ctr


def _ctr_val(row):
    s = str(row.get('ctr', '')).replace('%', '').strip()
    try:
        return float(s) / 100 if '%' not in str(row.get('ctr', '')) else float(s) / 100
    except ValueError:
        return 0.0


def fmt_row(r):
    c = r.get('cur')
    if c:
        return f"{r['key']} | 曝光 {c['imp']} | 点击 {c['clk']} | CTR {c['ctr']} | 位次 {c['pos']:.1f}"
    p = r.get('prev')
    return f"{r['key']} | (上次) 曝光 {p['imp']} | 点击 {p['clk']}"


def build_md(new_dir, prev_dir):
    lines = [f'# Bing 搜索表现复盘 — {os.path.basename(os.path.normpath(new_dir))}', '']
    src = os.path.join(new_dir, 'source.md')
    if os.path.exists(src):
        src_lines = [ln for ln in open(src, encoding='utf-8').read().splitlines() if not ln.startswith('# ')]
        lines += ['## 数据来源', '\n'.join(src_lines).strip(), '']
    sections = [
        ('keywords.csv', '检索词'),
        ('pages.csv', '页面'),
    ]
    for fname, label in sections:
        cur = read_csv(os.path.join(new_dir, fname))
        if not cur:
            lines.append(f'## {label}\n\n（未找到 {fname}，本轮跳过）\n')
            continue
        cimp, cclk = totals(cur)
        lines.append(f'## {label}总量\n\n- 曝光：{cimp:,}\n- 点击：{cclk:,}\n- 条目数：{len(cur)}\n')
        if prev_dir:
            prev = read_csv(os.path.join(prev_dir, fname))
            if prev:
                pimp, pclk = totals(prev)
                lines.append(f'- 对比上次（{os.path.basename(prev_dir)}）：曝光 {cimp - pimp:+,}，点击 {cclk - pclk:+,}\n')
                up, down, lost, low_ctr = compare(cur, prev)
                lines.append(f'\n### {label}点击上升 TOP10\n')
                for m in up:
                    lines.append(f"- {m['key']} | 点击 {m['d_clk']:+d} | 当前 {fmt_row(m)}")
                lines.append(f'\n### {label}点击下降 TOP10\n')
                for m in down:
                    lines.append(f"- {m['key']} | 点击 {m['d_clk']:+d} | 当前 {fmt_row(m)}")
                if lost:
                    lines.append(f'\n### 本轮消失的{label}（上次有点击/曝光）\n')
                    for m in lost:
                        lines.append(f"- {m['key']} | 上次点击 {m['prev']['clk']}")
                lines.append(f'\n### 高曝光低点击（CTR<1%，曝光≥100）— 摘要优化候选\n')
                if low_ctr:
                    for m in low_ctr:
                        lines.append(f"- {fmt_row(m)}")
                else:
                    lines.append('- 无')
        else:
            lines.append('- 无历史报告可对比（首次基线）\n')
    return '\n'.join(lines) + '\n'


def main():
    if len(sys.argv) < 2:
        print(__doc__)
        sys.exit(2)
    new_dir = sys.argv[1]
    prev_dir = sys.argv[sys.argv.index('--prev') + 1] if '--prev' in sys.argv else find_prev(new_dir)
    md = build_md(new_dir, prev_dir)
    out = os.path.join(new_dir, 'report.md')
    with open(out, 'w', encoding='utf-8') as f:
        f.write(md)
    print(md)
    print(f'written: {out} (prev={prev_dir or "none"})')


if __name__ == '__main__':
    main()
