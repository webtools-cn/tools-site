# AGENTS.md — free-toolbase.com 开发规范

> 最高行为准则。所有Agent（主+子）在开发/修改本项目时必须遵守。

## 一、技术栈强约束

| 项目 | 标准 | 禁止 |
|:-----|:-----|:-----|
| HTML | 原生HTML5，语义化标签 | `<div>`滥用，缺少doctype |
| CSS | 原生CSS3 + CSS变量 | Sass/Less/Tailwind构建版 |
| JS | Vanilla ES6+ | React/Vue/Angular/jQuery/npm |
| 图标 | SVG内联/emoji | 图标字体库 |
| 部署 | GitHub Pages，纯静态 | 后端/数据库/Node服务 |

## 二、目录结构

```
tools-site/
├── index.html              # 中文首页
├── en/index.html           # 英文首页
├── <tool-name>/            # 每个工具一个目录
│   └── index.html          # 中文工具页
├── en/<tool-name>/         # 英文版工具页
│   └── index.html
├── css/                    # 全局样式（极少用）
├── js/                     # 全局JS（极少用）
│   └── feedback.js         # 全站反馈组件（所有页面必须引用，见第九节）
├── feedback-worker/        # Cloudflare Worker + D1 反馈后端（源码）
├── scripts/                # 质检/批量脚本
│   ├── check_js_syntax.py  # 门0: JS语法
│   ├── check_consistency.py # 门0.5: 页面一致性
│   ├── check_homepage.py   # 门8: 首页完整性
│   ├── check_tool_pages_llm.py # 门9: 大模型质检
│   ├── check_functional.py # 门1: 功能验证
│   └── check_frontend_smoke.py # 前端冒烟：Playwright + 系统 Chrome
├── quality/                # 质检结果
├── .gsc-data/              # GSC数据
├── sitemap.xml
└── llms.txt
```

## 三、工具页面模板（v3.0）

### 必须包含
```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>工具名 - Free ToolBase</title>
  <meta name="description" content="工具描述(50-160字符)">
  <!-- Open Graph -->
  <meta property="og:title" content="...">
  <meta property="og:description" content="...">
  <!-- Schema.org -->
  <script type="application/ld+json">{...SoftwareApplication...}</script>
  <!-- CSS变量 -->
  <style>:root { --primary: #4F46E5; --bg: #f8fafc; ... }</style>
</head>
<body>
  <header>...</header>
  <main>
    <h1>工具标题</h1>
    <!-- 交互区：输入+按钮+输出 -->
  </main>
  <footer>...</footer>
  <!-- toast通知组件 -->
  <!-- JS在底部 -->
  <script>...</script>
  <!-- 反馈组件（必须，见第九节） -->
  <script src="/js/feedback.js" defer></script>
  <script data-cfasync="false" src="https://bauval.org/14/28e99420b45a68504b62b54801dec958"></script>
</body>
</html>
```

### 禁止
- `aggregateRating`（Google会因虚假评分降权）
- `innerHTML`生成UI（应静态HTML+JS事件绑定）
- 内联事件`onclick="..."`内超过3行的逻辑
- 空壳工具（0输入0交互）

## 四、新工具开发流程

1. **选型**：避免与已有2029个工具重复
2. **开发**：先写中文版（`<tool-name>/index.html`），再翻译英文版
3. **自检**：
   - `node -c` 验证JS语法
   - 交互元素 ≥ 3（输入+按钮+输出）
   - 反馈组件引用存在：`<script src="/js/feedback.js" defer></script>`（紧挨广告脚本之前）
   - 浏览器实测功能正常
   - 移动端375px不崩
4. **提交**：`git add` → `git commit -m "feat(<name>): 新增XXX工具"` → `git push`
5. 更新sitemap和llms.txt

## 五、批量修改铁律

```
全站改动 → 先改1页验证 → 再全量 → 抽样3-5页验证 → git push → 线上验证1页
```

- 出问题用 `git revert` 回滚，不手动修
- 禁止多个批量脚本同一天执行
- 批量脚本不插入可见HTML组件（FAQ/HowTo/评分由模板统一管理）
- Schema和可见内容必须同步，不能重复

## 六、Git提交规范

```
feat(<tool>): 新增XXX工具
fix(<tool>): 修复XXX问题
style: 样式调整
refactor: 代码重构
chore: 批量脚本/质检更新
docs: 文档更新
```

## 七、禁止事项

1. 虚假评分（aggregateRating）
2. URL变更（SEO灾难）
3. 批量脚本同时跑多个
4. 未经验证就push
5. 新工具不写英文版
6. 在工具页加`alert()`（用toast组件）
7. 引入任何外部JS库（含CDN）——**例外**：经用户批准、下载到本地随仓库提交的库，见第十二节

## 八、广告与第三方 ID（用户 2026-12-10 定为底线，优先级高于以上所有条款）

### 必须存在的广告脚本
```html
<script data-cfasync="false" src="https://bauval.org/14/28e99420b45a68504b62b54801dec958"></script>
```
- 任何重构、模板生成、批量替换、去重都必须保留这段脚本，不得删除、不得修改属性。
- **广告 ID、Google ID 不允许弄错**：GA/GTM、AdSense、GSC/Bing 验证、广告 zone ID 等，
  必须与仓库现有值逐字一致；批量修改后用 `git diff` 逐行确认未触碰任何 ID。

### 基线核查（2026-12-10 克隆时的实际情况）

| 项目 | 值 | 位置 |
|:-----|:---|:-----|
| 要求的广告脚本 | `https://bauval.org/14/28e99420b45a68504b62b54801dec958` | **全库 0 处（缺失）** |
| 实际在用广告脚本 | `https://pl31040516.profitableratecpmnetwork.com/28/e9/94/28e99420b45a68504b62b54801dec958.js` | 7564 个 HTML 页面 |
| GTM / gtag | `G-9W1157EBQV` | 7622 处 |
| Bing 验证 | `msvalidate.01` = `19B854C82A618C376CC972901EF717E5` | 首页等 |
| AdSense | `pagead2.googlesyndication.com` | 35 处 |

在用脚本与要求脚本是**同一个 32 位 zone ID**（`28e99420b45a68504b62b54801dec958`），仅域名与路径格式不同。
替换时保留 zone ID 不变，且不要新旧两份同时存在（避免重复加载）。

### SEO 数据来源
- Bing Webmaster Tools Search Performance：
  https://www.bing.com/webmasters/searchperf?siteUrl=https://free-toolbase.com/
- 生产站点：https://free-toolbase.com/ ；仓库：https://github.com/webtools-cn/tools-site

### 本机克隆方式（环境说明，非规范）
该仓库较大（工作区约 239 MB / 完整历史约 934 MB），本机为 blobless 深度 1 克隆，
`*.bak` 备份文件通过 sparse-checkout 排除。不要 gc 重写历史；补历史用 `git fetch --unshallow origin`，不要重新克隆。

## 九、用户反馈系统（用户 2026-12-13 定为强制要求，优先级高于以上所有条款）

### 必须存在
```html
<script src="/js/feedback.js" defer></script>
<script data-cfasync="false" src="https://bauval.org/14/28e99420b45a68504b62b54801dec958"></script>
```
- **所有页面**（中文、英文、首页、分类页、静态页）都必须引用 `/js/feedback.js`；
  位置：广告脚本的**正上方**，保证广告脚本仍是页面最后一个脚本。
- **所有新工具**同样必须包含，`scripts/template.html` 模板已内置。
- 漏掉的页面用幂等脚本补插：`python3 scripts/add_feedback_widget.py`。

### 组件行为（不要改动）
- 语言自动判断：`<html lang>` 以 zh 开头或非 `/en/` 路径 → 中文入口；
  `/en/` 页面 → 英文入口。无需为英文版复制任何代码。
- 组件为纯原生 JS（无外部依赖），样式自动适配深色主题，悬浮按钮在页面左下角。
- 数据提交至 Cloudflare Worker：`https://feedback-api.free-toolbase.com/`，
  存储在 Cloudflare D1 数据库 `feedback-db`（免费额度，无服务器运维）。
- 后端源码在 `feedback-worker/`（worker.js / schema.sql / wrangler.toml），
  部署：`cd feedback-worker && npx wrangler deploy`。

### 管理后台（查看/整理反馈）
- 地址：`https://feedback-api.free-toolbase.com/admin`
- 管理令牌存放在本地 `feedback-worker/.admin-token`（已在 .gitignore，**禁止提交**）；
  轮换令牌：`cd feedback-worker && npx wrangler secret put ADMIN_TOKEN`
- 后台支持：按「待处理/已处理」筛选、一键标记处理状态、导出 CSV。
  建议每周梳理一次：将用户反馈分类汇总 → 安排修复/优化 → 标记已处理。
- 维护备用：Cloudflare Dashboard → Workers & Pages → D1 → `feedback-db` 可直接执行 SQL。
- 定期检查积压：查询 `status = 'new'` 的条数，积压过多时优先梳理。

### 禁止
1. 删除、注释或改动 `/js/feedback.js` 引用（任何重构、模板生成、批量替换都必须保留）。
2. 修改反馈接口域名或 zone ID，或在页面中直连其他反馈服务。
3. 同一页面引入第二套反馈组件（旧的 GitHub Issues 组件已废弃，不得再恢复）。
4. 把管理令牌写入页面、仓库或任何可公开访问的位置。

## 十、UI/UX 设计与页面优化规范（2026-12-13 定稿）

> 适用范围：本项目及后续同类静态工具站。About 页 CN/EN 是首个样板页。

### 10.1 设计令牌（统一）

| 角色 | 值 |
|:--|:--|
| 页面背景 | `#0f172a` |
| 卡片/面板 | `#1e293b` |
| 次级面板 | `#162136` |
| 主文字 | `#e2e8f0` / `#f1f5f9` |
| 次要文字 | `#94a3b8` |
| 弱文字 | `#64748b` |
| 强调色 | `#06b6d4` / `#22d3ee` |
| 边框 | `rgba(148,163,184,.12)` |
| 圆角 | 卡片 14px，控件 9-10px |
| 容器 | `max-width:1120px`，桌面 24px、移动 16px 边距 |
| 断点 | 960px（双栏转单栏）、720px（统计 4→2、卡片 2→1） |

- 字体：系统 sans；正文 16px / line-height 1.7；正文最大 72ch。
- 按钮最小高度 44px；必须保留 `:focus-visible` 2px 轮廓。
- 每个页面 `<head>` 必须包含明暗两套 `theme-color`（dark `#0f172a` / light `#f8fafc`，
  带 `media="(prefers-color-scheme: ...)"`）；`scripts/template.html` 已内置，新页面照抄。
- 动画只用于状态反馈，150-300ms；必须支持 `prefers-reduced-motion`。
- 禁止用 emoji 作为结构性图标；优先内联 SVG 或纯文字标记。

### 10.2 页面结构

- 统一顺序：`header` → `breadcrumb` → `main`（hero + content）→ `footer`。
- 双栏布局必须是 `1fr + 300px` 且**右侧有真实内容**；没有侧栏时使用单栏。
  禁止出现 `main-grid` 只有左侧内容、右侧空 300px 的布局。
- About/静态页推荐：hero + 4 个统计卡 + 正文卡片 + 侧栏信息卡 + FAQ。
- FAQ 使用原生 `<details>/<summary>`，全页只出现一次；Schema `FAQPage` 必须与可见 FAQ 同步。
- 不得遗留未闭合 `div`、空 `.seo-content`、重复空 FAQ、失效 related-tools 脚本。
- 嵌套页的静态资源必须使用根路径：favicon 用 `/favicon.svg`，反馈脚本用 `/js/feedback.js`；
  不得再用相对 `favicon.svg`（会导致工具页 404，冒烟脚本会判失败）。

### 10.3 内容一致性

- 工具数量、分类数量必须与首页一致；当前为 **3,475+ 工具、16 个分类**，不得混用 1300+/3400+。
- 隐私/广告表述必须真实：站点使用 GA 统计和第三方广告；核心输入数据在浏览器本地处理，
  少数依赖外部数据的工具需说明数据来源。禁止写“无跟踪、无广告”等与事实不符的表述。
- About 页的使命、分类、FAQ 必须与站点实际功能一致，不得使用通用工具页 FAQ 冒充站点 FAQ。

### 10.4 改造流程（强制）

1. 先用 `ui-ux-pro-max` 规则库确认视觉方向与可访问性要求。
2. 只改 1 个代表页（优先 About 或 Top 工具页），桌面 1440 + 移动 375 截图验证。
3. 通过后再按批次推广；每批抽样 3-5 页，不一次性改全站。
4. 任何重构都必须保留：GA、Bing 验证、广告脚本、`/js/feedback.js`、canonical、OG、hreflang、JSON-LD。
5. 不得改 URL；不得用 `aggregateRating`；不得引入外部 JS 库。

### 10.5 参考样板

- `about/index.html`、`en/about/index.html`
- 截图：`quality/qa-about-desktop-20261213.png`、`quality/qa-about-mobile-20261213.png`、
  `quality/qa-en-about-desktop-20261213.png`

## 十一、前端验证与技能规范（2026-12-13 实测）

> 原则：**没跑过的检查不能写成通过**。验证结论必须带命令、截图或报告路径。

### 11.1 每次改页面的最低验证

1. `node -c` 或 `python3 scripts/check_js_syntax.py` 验证 JS 语法。
2. 启动本地服务，打开改动页：
   - HTTP 200、title 非空、H1 非空
   - 无 JS `pageerror`；第三方统计/广告网络失败只记录，不冒充页面错误
   - 反馈按钮 `.ftb-fb-btn` 可见
   - FAQ 可展开
   - 375px 下 `scrollWidth <= innerWidth`，无横向滚动
   - 同源资源不得 4xx/5xx（favicon、反馈脚本、CSS/JS 都算）
   - **工具页必须额外做一次主操作**：输入有效值 → 点击主按钮 → 输出发生变化；
     不能只验证“页面能打开”
3. 保存桌面/移动截图到 `quality/`。
4. 批量改动后再抽样 3-5 页；push 后线上验证 1 页。

### 11.2 已验证可用的技能 / 工具

| 名称 | 状态 | 用法 |
|:--|:--|:--|
| `ui-ux-pro-max` v1.0.0（官方市场，nextlevelbuilder） | 已安装、规则库可用；市场包只有 SKILL.md，无 `search.py` | 设计方向、配色/字体/布局/可访问性检查表 |
| `webapp-testing` v1.0.0（官方市场） | 已安装；市场包无脚本，需 Python Playwright + 系统 Chrome；本项目已实测通过 | 前端功能、截图、Console、响应式验证 |
| `Design Review` v0.1.0（Qoder 官方，10 skills） | 已安装；当前会话未暴露其技能，脚本还缺 `@playwright/test`、`@axe-core/playwright`、`yaml` | **待启用**：需要新会话并安装 Node 依赖后再作为强制项 |
| `site-audit` v1.0.0（官方市场插件，八方旅客；2026-12-13 安装并实测） | **可用**：全流程（probe→检测→verify→report）已跑通；selftest 135/136（1 项 macOS 大小写变体守卫失败，已知缺陷）；`ci-hygiene` 在本仓崩溃（已知缺陷） | 独立安全/质量审查，详见 11.5；结果按机密材料保管 |
| `browser-use`（内置） | 已验证 | 外部 Chrome 手动/半自动走查 |
| `ui-ux-pro-max` 之外的 `frontend-design` | 已验证 | 视觉方向与实现规范 |

### 11.3 项目内一键冒烟

```bash
# 首次准备（不下载浏览器，复用系统 Chrome）
python3 -m venv /tmp/ftb-pw-venv
/tmp/ftb-pw-venv/bin/pip install playwright

# 运行
/tmp/ftb-pw-venv/bin/python scripts/check_frontend_smoke.py \
  --base-url http://127.0.0.1:8765 \
  --pages /about/ /en/about/
```

- 报告：`quality/frontend-smoke/report.json`
- 退出码：`0` 通过、`1` 有失败、`2` 未安装 Playwright。
- Console 里的第三方统计/广告 `ERR_CONNECTION_CLOSED` 记录为 warning，不直接判失败；
  但页面自身 `pageerror` 必须为 0。

### 11.4 不可伪造

- 没跑 `check_frontend_smoke.py`、没看截图、没验证交互，不得写“已验证”。
- `Design Review` 未完成依赖前只能写“已安装，待启用”。`site-audit` 已实测可用（见 11.5），但其 selftest 非全绿（1 项已知失败）：引用结论必须带退出码与未跑项，不得写“全部通过”。
- 发现测试工具自身失败时，先报告工具问题，不得把工具失败算成页面通过。

### 11.5 站点独立审查：site-audit（2026-12-13 首轮实测）

- **调用方式**：会话里直接说「审一遍我的站 / 帮我看看这个网站有什么毛病 / 复查上次修复有没有回归」，
  或调用技能 `site-audit:site-audit`。技能只读不改站、不修 bug、不提交代码。
- **模式自动判定**：给仓库路径 = 白盒（48 项）；只给 URL = 黑盒（17 项，必须 `--authorized`）；
  两者都给 = 白盒 + 「产物 vs 线上」对照。
- **插件根目录**（升级后路径会变，按 SKILL.md 第 0 步重新定位；Skill 形态则是 SKILL.md 所在目录）：
  `~/.qoder-cn/plugins/cache/qoder-marketplace/site-audit/1.0.0`
- **标准流程**（`--out` 必须放在被审仓库之外，否则脚本会拒跑 exit 4）：

  ```bash
  ROOT="~/.qoder-cn/plugins/cache/qoder-marketplace/site-audit/1.0.0"
  OUT="~/workspace/site-audit-runs/free-toolbase-$(date +%Y-%m-%d)"
  node "$ROOT/bin/audit.mjs" probe --out "$OUT" --repo ~/workspace/tools-site \
       --dist ~/workspace/tools-site --url https://free-toolbase.com/ \
       --authorized "站点所有者（用户本人）"
  # 依次跑（顺序无依赖）：build-forensics / injection / content-contract / gates /
  #   pipeline-trust / ci-hygiene / live-and-edge / surface，均带 --out "$OUT"
  node "$ROOT/bin/audit.mjs" ledger verify --out "$OUT" --mode whitebox
  node "$ROOT/bin/audit.mjs" ledger report --out "$OUT"
  ```

- **退出码语义**：`0` 通过 · `1` 有发现 · `2` 部分未跑 · `3` 完全没跑 · `4` 用法错误。
  `2/3/4` 不是通过；转述报告必须带退出码与「本轮未跑」清单。
- **默认关闭、需用户明确同意的项**：`--probe-links`（向第三方站发请求）、
  `--check-protection`（拿本机 gh 登录态访问 GitHub API）。账本跨轮：下一轮先
  `git diff --stat <上轮 sha>..HEAD`，LIVE-3 依赖上一轮的 `served-snapshot.json`。
- **已知工具缺陷**（引用结论时如实说明，不得当成站点问题）：
  1. selftest 136 项断言失败 1 项：macOS 大小写不敏感文件系统下，`~/.SSH/ID_RSA`
     等大小写变体在文件不存在时绕过私有区黑名单（`scripts/lib/scratch.mjs` 的
     `normPath` 只在 Windows 下做小写归一）。
  2. `ci-hygiene` 在本仓崩溃（`testFiles is not iterable`，`scripts/ci-hygiene.mjs:139`），
     exit 3 如实记未跑，不得当通过。
  3. 口径噪音：BLD-4 会把 bookmarklet 工具页的 `javascript:` 链接当异常；LIVE-1 会对
     预期内的 GTM 报发现；产物遍历有 400 页上限，结论只覆盖已扫到的页。
- **首轮基线（2026-12-13 round 1）**：48/48 项入账 → 发现 16 / 未跑 20 / 通过 12；
  账本在 `~/workspace/site-audit-runs/free-toolbase-2026-12-13/`，
  报告 `report-1.md`（按机密材料保管，勿贴公开 issue/群聊）。主要结论：PIPE-6 工作树
  7,580 处未提交改动（反馈组件未上线）；HDR-1/4 缺 CSP 等响应头（GitHub Pages 需边缘层
  解决）；SEO-2 14 页 JSON-LD 非法；CI-1 GITHUB_TOKEN 权限过宽。
- **修复复验（2026-12-13 round 2）**：修复 40 页 48 处非法 JSON-LD（粘连标签拆分、转义
  修复、截断补全、占位符用可见 FAQ 补全）、404 页加 `noindex`、文档本机路径清理。
  复验：全库 26,383 个 ld+json 块仅剩 `scripts/template.html` 占位符（模板设计如此）；
  `surface` 复跑 SEO-2 转**通过**；`build-forensics` 的 404 项消失；JS 语法门禁
  3726/3726 通过；复验账本 `~/workspace/site-audit-runs/free-toolbase-2026-12-13-r2/`
  （verify exit 2 = 部分项未跑，非通过）。注意：`accessibility-checker` 的 `href="#"`
  是 textarea 示例代码，BLD-2 属误报，勿改。
- **定位**：site-audit 是补充审查，不替代 11.1 的最低验证与 11.3 冒烟；两类结果分开记录。

## 十二、本地内置第三方库与命理/起名工具（2026-12-18 用户批准）

> 例外于第七条「禁止引入外部 JS 库」：**下载到本地随仓库提交**（不走 CDN），仅对应工具页加载。

| 文件 | 来源 / 许可 | 使用页面 |
|:--|:--|:--|
| `js/lib/lunar.js` | 6tail/lunar-javascript v1.7.9（MIT，附 `js/lib/lunar-javascript.LICENSE`） | 八字排盘（农历/节气/干支/大运）、八字起名（八字五行）、紫微页（农历闰月校验） |
| `js/lib/iztro.min.js` | SylarLong/iztro v2.7.1（MIT，附 `js/lib/iztro.LICENSE`） | 紫微斗数排盘（十二宫/四化/大限流年） |
| `js/data/naming-chars.json` | 通用规范汉字表+拼音+笔画+五行（ben-hua/general_standard_chinese，Apache-2.0）含人名字频与性别倾向（wainshine/Chinese-Names-Corpus，Apache-2.0） | 八字起名 |
| `js/data/naming-candidates.json` | 《诗经》《楚辞》《论语》原句出处（chinese-poetry/chinese-poetry，MIT）∩ 真人姓名语料 | 八字起名 |

规则：
- 新引入任何外部库必须先把许可证文件一并存入 `js/lib/`（保留原版权头），并经用户同意；
- 不得改用 CDN 引用，不得把库引用加入全站模板（仅对应工具页加载）；
- 升级库时同步更新许可证文件并重跑回归验证。

已上线工具（CN+EN 四页成套）：

| 工具 | 页面 | 说明 |
|:--|:--|:--|
| 八字排盘 | `/bazi-calculator/` · `/en/bazi-calculator/` | 公历/农历输入，立春定年、节气定月，四柱/五行/十神藏干/纳音/空亡/大运；晚子时换日可切换 |
| 紫微斗数排盘 | `/ziwei-doushu/` · `/en/ziwei-doushu/` | 十二宫命盘、主星辅星亮度、生年四化、五行局、大限/流年/小限（iztro 排盘） |
| 八字起名 | `/bazi-name-generator/` · `/en/bazi-name-generator/` | 八字五行补缺 + 诗经楚辞论语出处 + 声调声母韵母 + 性别用字倾向（不做五格打分，页面有说明） |

口径要求：这类工具只做**客观排盘/筛选**，不做吉凶断语；页面必须带「仅供传统文化研究与娱乐参考」免责声明；不得编造古籍出处。
