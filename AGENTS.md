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
├── scripts/                # 质检/批量脚本
│   ├── check_js_syntax.py  # 门0: JS语法
│   ├── check_consistency.py # 门0.5: 页面一致性
│   ├── check_homepage.py   # 门8: 首页完整性
│   ├── check_tool_pages_llm.py # 门9: 大模型质检
│   └── check_functional.py # 门1: 功能验证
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
7. 引入任何外部JS库（含CDN）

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
