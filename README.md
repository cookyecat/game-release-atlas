# 2026 Steam 游戏发售一览 · Game Release Atlas

[直接打开目录](https://cookyecat.github.io/game-release-atlas/)。不是“年度最佳”名单，也不是全平台发售统计。打开先见真实表行；完整目录加载后可查标题、已有别名和 AppID，切换 Steam / 媒体 / 日期排序。玩过与想玩互斥，仅保存在当前浏览器。

## 目录结构

| 路径 | 放什么 |
| --- | --- |
| [`src/`](./src/) | 网页界面与交互。目录页由 `app.mjs`、`render.mjs`、`style.css` 负责；`domain.mjs` 管搜索、排序和个人标记规则。 |
| [`scripts/`](./scripts/) | `build.mjs` 生成可发布的静态网页，`tier-build.mjs` 生成「从夯到拉」榜，`rank-image.mjs` 导出榜单 PNG。 |
| [`scripts/data/`](./scripts/data/) | 离线收集和清洗 Steam 数据。`refresh.py` 更新目录与覆盖报告；`covers.py`、`details.py` 分别生成封面引用和详情。 |
| [`data/`](./data/) | 网页使用的年度快照。`manifest.json` 是目录索引，`rows-*.json` 是分片游戏记录，`coverage.json` 是覆盖与待核报告。 |
| [`data/input/`](./data/input/) | 构建时复用的 Steam 核对样本，不直接发布到网站。 |
| [`data/art/`](./data/art/) | 按 AppID 分组的 Steam 封面路径，不存图片本身。 |
| [`data/details/`](./data/details/) | 按 AppID 分组的简介节选与官方预告片链接，不存视频文件。 |
| [`tests/`](./tests/) | 规则单测和浏览器测试，分别覆盖目录、分层榜和详情播放。 |
| [`.github/workflows/`](./.github/workflows/) | GitHub Actions 配置，运行测试、构建并发布到 GitHub Pages。 |

**常改的地方：** 改目录样式看 [`src/style.css`](./src/style.css)；改分档阈值看 [`src/tier-domain.mjs`](./src/tier-domain.mjs)；改详情和播放器看 [`src/game-details.mjs`](./src/game-details.mjs)。更新目录数据走 `scripts/data/`，不要手改生成的分片。

`dist/` 是 `npm run build` 的产物，`exports/` 是 PNG 导出目录，`.cache/` 是本地抓取缓存；这三个目录不提交。

## 数据口径

- 首版使用 [FronkonGames Steam Games Dataset 的固定 CSV 快照](https://huggingface.co/datasets/FronkonGames/steam-games-dataset/tree/3466fde01ee75553ad9cfa3f67a84f3969ae7694)（源标 MIT），加 Steam 美区游戏搜索的分段抽查与补录。CSV SHA-256：`7a55eeb8ac47044029c1095c26a21a98d97a44722a747bf5f70e3b6bbcdb89d6`。**没有 Steamworks 名册 key，未做完整官方名册对账**；不把不同来源参考总数作召回率分母。
- AppID 为首版稳定身份，不因中英文名或排序变化。无评分不影响收录。基于原始发行日及类型证据入库；未来日、可疑 Demo/DLC/Playtest/推广序章、资料不足和未解决日期冲突放在排除/待核统计。对疑似同作不同 AppID 暂不自动按名字合并。没有足够证据时不猜首发、1.0 历史事件、译名或已下架状态。
- Steam 栏使用已取得的官方商店搜索汇总；若有精确官方评价 API 正负数，按 API 口径优先。商店搜索只给百分比和评价总数，不伪造正负数，Wilson 排序使用显示百分比保守舍入下界；它与精确汇总有不同口径。无资料显示 `—`，只有官方精确接口明确返回 0 才显示「暂无评价」。Metacritic 是商店或带原链接的快照 PC 原分，不当作跨平台分。未接入 OpenCritic、主机商店、社区选录、推广或价格。没有任何素材、评论全文、密钥或用户数据进入构建产物。
- [月度覆盖报告](./data/coverage.json) 包含样本、统计、缺口和待核队列；[线上报告](https://cookyecat.github.io/game-release-atlas/data/coverage.json)。附的 `data/input/` 只含构建所需的归一化来源证据，不发给浏览器。独立发行事件与作品数在该 Steam-only 投影中是一对一：是当前可证日期，并非历史各阶段穷举。

## 本地运行与复核

```sh
npm ci
npm test
npm run build
npm run dev
# 在另一个终端：npx playwright install chromium  （或设 ATLAS_CHROME 为本机 Chrome 路径）
npm run test:browser -- http://localhost:8000/
```

客户端无外部 API 或第三方字体。首批 24 行预渲染；其余 2,500 行一片，加载后全目录检索，分页每页 24 行。线上文件均使用相对路径，适配 GitHub Pages 项目子目录。部署由 `.github/workflows/pages.yml` 负责，从 `main` 构建 `dist/`，不需仓库密钥。

重建该快照时，从上方固定修订下载 **games.csv**，然后运行：

```sh
npm run data:refresh -- --csv /path/to/games.csv --as-of 2026-12-08
npm test && npm run build
```

已归档的 Steam 店铺样本会被离线复用。审查新快照时显式传入来源修订、来源日期和截点，抽查一月及十一月的长尾日期与类型。若官方接口限流，停止探测，保留已有验证数据；不自动发布空表或显著缩小的快照。首版不自动接入新的供应源。

## 封面与无图模式

游戏封面按 AppID 请求 Steam 商店 CDN 的小图，延迟加载，不转载存图；未加载、缺图或关闭封面时仍保留名称和原有信息。封面展示偏好只存本机，不影响收录与排序。

## 从夯到拉 · 自动分层榜

目录顶部可进入 `/rank/`。构建时用同一份目录快照生成两个独立的评分榜：Steam 展示好评率，样本至少 20 条，同分按评价数；媒体按 PC 媒体参考分，不与 Steam 百分比混算。每档区间明确标出，缺失与小样本不当成低分。每档独立翻组，手机/桌面同屏显示五档，点封面可跳回目录。JavaScript 未加载仍有预渲染榜。

```sh
npm run test:tier -- http://localhost:8000/
npm run rank:image -- http://localhost:8000/rank/ steam
# 也可将 steam 改成 media；PNG 写入 exports/，不纳入仓库。
```

## 游戏简介与预告片

点击目录中的游戏名展开。简介仅展示 Steam 商店短节选（优先使用已核对的中文简介；缺中文则保留原文）。按 AppID 查找的数据与首页索引分离，未展开不取简介。预告片使用已收录的 Steam HLS 链接，不复制视频文件；点击播放才下载播放器/视频，支持 Safari 原生 HLS 和基于 MSE 的浏览器，无法播放或没收录链接时仍可到 Steam。构建只接受与该游戏 AppID 匹配的 Steam 静态视频地址。

```sh
python3 scripts/data/details.py /path/to/games.csv   # 复用已核对的 Steam 短节选与链接
npm run build
npm run test:details -- http://localhost:8000/
```
