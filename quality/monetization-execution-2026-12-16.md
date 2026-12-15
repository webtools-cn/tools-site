# 变现延伸执行记录 — 2026-12-16（第 1 步：可见 Banner 广告位）

依据：`quality/monetization-extension-research-2026-12-15.md` §A / 30-60-90 天路线「第 1-2 周」第一项。

## 本轮完成（2026-12-16）

| 步骤 | 结果 |
|:--|:--|
| Adsterra 后台新建广告位 | **Banner 300x250**，单元名 `300x250_1`，**ID `32886061`**，key `9b761e7a69b3c792689556ec40d029d6`，状态 Active；成人广告保持关闭 |
| 原有广告位 | Social Bar（ID `30940017`）保持不动；原站级广告脚本 `bauval.org/14/28e99420…` 在所有页面保留 |
| 第 1 页验证 | `tax-refund-calculator`（commit `bd023f1ca`）——线上实测广告 iframe 填充成功（截图 `quality/frontend-smoke/tax-refund-banner-desktop-20261216.png` / `-mobile-…`），冒烟 PASS |
| 扩展到 Top 20 页 | commit `bf2bd529f`，脚本 `scripts/add_banner_slot_20261216.py`（幂等）。覆盖：sunrise-sunset-calculator、ip-lookup、acronym-finder、currency-converter、battery-capacity-tester、resolution-calculator、battery-status、unicode-lookup、dpi-calculator、log-viewer、reaction-test、pronunciation-guide、mass-converter、hash-diff-checker、tax-calculator、ral-color-converter、time-calculator、vision-test、token-estimator、color-temperature-converter |
| 线上验证 | 21/21 页广告位代码已上线；`sunrise-sunset-calculator` 实测 iframe 填充（300x250，display:flex） |
| 安全兜底 | 容器 2.5s 内无 iframe 注入则 `display:none`（AdBlock/未填充不留空白）；容器 max-width:300、min-height:250，避免 CLS |
| 验证门禁 | 本地冒烟抽样 4 页（sunrise/battery-status/hash-diff/mass-converter）PASS；21 页内联 JS `node --check` 正常；GA/原广告脚本/feedback.js 计数核对无缺失 |

广告位位置：各页内容底部、`相关工具` 区块之前（不遮挡工具操作与首屏）。
已知限制：本地 localhost 不填充（Adsterra 按真实域名投放），以生产域名实测为准（已验证填充）。

## 变更前基线（用于对照）

- Bing 7 天（12-08~12-14）：Clicks **191** / Impressions **5.3K** / CTR **3.63%**（12-14 未回填）
- Adsterra 每日（统计页，GMT+0 口径）：
  - 12-15：375 展示 / 123 点击 / CTR 32.8% / CPM $1.220 / **$0.46**
  - 12-14：490 / 138 / $0.88；12-13：481 / 124 / $0.47；12-12：501 / 108 / $0.89；12-11：521 / 136 / $1.69
- 报告口径基线：约 1,065 会话/天，每 1,000 会话约 $0.71；每 1,000 广告展示约 $1.89
- 账户余额：$50.10（12-16 查看时点）

## 观察窗口与指标（48-72 小时：12-16 ~ 12-19）

1. **Adsterra 统计**：是否出现 Banner（300x250_1）展示/点击/收入；全部广告展示/天是否从 ~400-500 上升；日收入对比 $0.5-$0.9 基线
2. **Bing WMT 7D**：点击/曝光不低于基线趋势（工作日 ~30 点击/天），重点盯 Top 20 页 CTR 是否波动
3. **页面体验**：冒烟保持绿色；反馈后台无新增异常反馈；无 AdBlock 空白/布局跳动
4. 判定：若 72h 后展示明显增加且 Bing 点击未降 → 达到报告「RPM 翻倍」目标的第一步；若 CTR/体验异常 → 回滚对应页 `<div id="ad-banner-300x250">` 区块即可（每页仅一处新增）

## 下一步（按报告清单顺序，待用户确认后继续）

- [ ] 第 1-2 周剩余：记录 RPM（每 1,000 会话收入）；评估是否再加 Native Banner 或对比其他联盟（Monetag/百度联盟需资质）
- [ ] 第 3-4 周：3-5 个高意图页 affiliate 小实验
- [ ] 第 2-3 个月：Top 50 页内容加厚 + Google 收录；垂直高价值计算器站
