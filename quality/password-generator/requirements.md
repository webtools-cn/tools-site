# 需求卡：密码生成器（password-generator，CN + EN）

## 需求卡
- 目标用户：需要为网站、Wi-Fi、设备 PIN 或测试账号创建强密码的中英文用户。
- 主搜索意图：生成（在线密码生成器）。
- 竞品（3-5 个）：1Password Generator、Bitwarden Password Generator、LastPass Password Generator、random.org Password Generator、Avast Random Password Generator（对照明细见 `password-generator/NEEDS_ANALYSIS.md`）。
- 竞品共同做法：随机密码 / 短语密码 / PIN 模式；长度与字符集开关；一键复制；强度提示。
- 竞品不足 / 用户抱怨：多数为英文单语；排除易混淆字符、自定义符号集、批量生成、破解时间估算并非全部提供；部分需登录或依赖第三方接口。
- 我们的差异点（至少 1 条）：
  1. 中英双语同功能，纯浏览器本地生成，不联网、不上传、不保存。
  2. 同页给出熵值与离线破解时间估算，并随字符排除/自定义符号实时变化。
  3. 支持排除易混淆字符、自定义符号集、PIN 4–12 位与一次生成最多 20 个密码。
- 明确不做：账号体系、云端同步、密码历史存储、第三方真随机源、密码分享、浏览器扩展。
- 验证指标：曝光 / 点击 / 使用次数 / 复制率。

## 竞品对照
| 竞品 | 核心功能 | 做得好的地方 | 不足 | 我们的差异 |
|:--|:--|:--|:--|:--|
| 1Password Generator | 随机密码、短语、PIN | 交互成熟、选项完整 | 英文为主 | 中英双语、无账号门槛 |
| Bitwarden Generator | 随机密码、短语、PIN、排除易混淆 | 选项细、强度估算 | 需进入工具页/账号生态 | 本地单页、中文完整、批量生成 |
| LastPass Generator | 随机密码 | 简洁 | 无短语/PIN、选项少 | 三模式 + 短语词库约 879 词 |
| random.org Generator | 随机密码、批量 | 真随机、批量 | 无短语/PIN、无强度解释 | 加密安全随机 + 强度/破解时间 |
| Avast Generator | 随机密码、排除易混淆 | 有易混淆开关 | 功能较单一 | 随机/短语/PIN + 自定义符号 |

## 本次改版范围
- 按 `AGENTS.md` 第 3/5 节标准样板重写 `password-generator/index.html` 与 `en/password-generator/index.html`。
- 补齐 P0 功能：排除易混淆字符、自定义符号集、破解时间估算、批量生成、PIN 自定义长度、短语词库扩充。
- 修正旧交互问题：PIN 默认选项错位、隐藏 checkbox 不可用键盘、取模偏差、无可见 FAQ 与 Schema 同步、复制失败无回退。
