# 密码生成器优化验证报告（2026-12-23）

## 范围
- `password-generator/index.html`（中文）
- `en/password-generator/index.html`（英文）
- 证据目录：`quality/password-generator/`

## 验证命令与结果
| 检查 | 命令 / 文件 | 结果 |
|:--|:--|:--|
| JS 语法（CN+EN） | 提取末段内联脚本后 `node -c` | pass（exit 0） |
| JSON-LD 解析 | 3 段：SoftwareApplication / FAQPage / BreadcrumbList | pass |
| 前端冒烟 | `/tmp/ftb-pw-venv/bin/python scripts/check_frontend_smoke.py --base-url http://127.0.0.1:8765 --pages /password-generator/ /en/password-generator/ --out-dir quality/password-generator` | pass（exit 0，两页均 ok） |
| 报告 | `quality/password-generator/smoke-report.json`、`smoke-stdout.log` | — |
| 功能测试 L2/L3 | `/tmp/ftb-pw-venv/bin/python /tmp/pg_func_test.py`（CN+EN 各 46 项断言） | pass（exit 0） |
| 报告 | `quality/password-generator/functional-report.json` | — |
| 桌面截图 1440 | `cn-1440.png` / `en-1440.png` | 已人工查看，无溢出 |
| 移动截图 375 | `cn-375.png` / `en-375.png` | 已人工查看，无横向滚动 |

## 覆盖点
- **L0**：`node -c` 通过；HTML 单 h1；GA `G-9W1157EBQV`、Bing `msvalidate.01`、广告 zone `28e99420b45a68504b62b54801dec958` 原样保留；无 `eval`/`new Function`/`innerHTML`/`alert`/`aggregateRating`/内联 `onclick`。
- **L1**：两页 HTTP 200；title/h1 非空；`.ftb-fb-btn` 可见；6 条 `details.faq-item` 可展开；375px `scrollWidth == innerWidth`；`pageerror=0`；同源 4xx=0。
- **L2**：加载自动生成 16 位；点击「生成密码」输出变化；长度 32/4 位结果长度正确；4 位时四类字符均出现；短语模式 5 词默认、8 词 + 空格 + 首字母大写；PIN 6/12/4 位。
- **L3**：排除易混淆字符后 64 位结果不含 `0O1lI`；自定义符号集仅出现指定符号；空符号集与未选字符类型均给出 `role="alert"` + `aria-invalid`；复制成功、复制全部、复制失败回退 textarea；Ctrl/⌘+Enter 重新生成；FAQ 可见文本与 FAQPage schema 逐条一致；脚本顺序 feedback → 广告（最后）；全部输入控件有 label/aria-label。
- **L4**：仅改 2 个页面，无批量改动；已 push（commit `eb881b84b`）；线上验证 https://free-toolbase.com/password-generator/ HTTP 200 且含新版内容，证据：`quality/password-generator/online/cn-20261223.html`。

## 未跑 / 风险
- 线上验证（push 后）：pass（CN 页，约 35 秒生效）。
- 第三方广告/统计脚本在无网环境可能阻塞 `networkidle`，冒烟脚本首次 CN 页曾超时，重跑通过；`smoke-report.json` 为最终通过结果。
- 破解时间按每秒 100 亿次离线尝试、平均命中一半组合估算，页面与 FAQ 已标明仅作相对强度参考。
