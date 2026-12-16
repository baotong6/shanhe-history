# 千古舆图 · ChronoAtlas

千古舆图以地点、时间和文献为索引，探索中国历史事件、人物和文学故事。v0.4 加入《三国志》65 卷正文与裴注、322 名主要传主及 116 名附传人物档案，以及带段落出处的史事。v0.3 的 124 条历史事件、191 名人物、71 处历史地点及演义对读继续可用。 [逐卷进度](docs/sgz_coverage.md)

## 本地预览

需要 Python 3，无需安装前端依赖或配置密钥。在仓库根目录运行：

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

访问 [http://127.0.0.1:8000/](http://127.0.0.1:8000/)。浏览器经 HTTP 加载 ES 模块和 JSON 数据。地形概览、史料与本地索引随项目提供，街道底图需要网络。

- **地图**支持拖动、缩放、返回全国视图、浏览器定位和底图切换。标记随缩放聚合，点击聚合查看记录并放大。以现代街道图放大到乡镇时，覆盖度取决于当地 OpenStreetMap 数据。
- **搜索**支持内置索引中的古今地名、人物姓名与别名、事件标题与正文。未命中时可手动前往 OpenStreetMap 查找更多现代地点。
- **时间轴与筛选**支持具体年份、跨年区间、截至某年、时期和播放，并可叠加史料性质、事件类型、政权、人物和地理区域。
- **人物**可从事件中的人名打开独立档案，查看生平史事、人物关系和活动地图。虚线连接先后可判定的活动地点。
- **《三国志》**可按魏、蜀、吴及卷篇浏览正文、裴注和事件摘要，直接进入人物档案和段落所对应的史事。无可用年份或坐标的史事可从档案或文献阅读。 [文献入口](sgz.html)
- **正史与演义对读**在条目详情并列展示两个叙述及各自出处。全书 120 回可从「地图与史料」打开章回索引。

## 测试

```sh
node --test
node scripts/validate-data.js
node scripts/validate-sgz.js
```

需要 Node.js 22 或更新版本。测试检查旧 ID 迁移、结构和引用约束、重复候选、异说与文学分流、人员在地证据、时间筛选和地图聚合。 [数据验证报告](docs/sgz_validation.md)

## 增量维护《三国志》数据

普通预览和测试直接使用仓库中的 JSON。更新文献索引时，语料脚本需要 Python 3 与 `beautifulsoup4`，人物索引需要 ICU 的 `uconv`，可通过 `--uconv` 指定路径。语料缓存包含 `01.html` 至 `65.html`，`--fetch` 仅补齐缺失的固定修订版本。

```sh
python3 scripts/build-sgz-corpus.py --cache /path/to/corpus-cache --fetch
python3 scripts/build-sgz-index.py
python3 scripts/build-sgz-events.py
node scripts/validate-sgz.js --write
```

补录史事时可从编辑 `data/sgz/reading.psv` 起步，只需重建事件和统计。用 `section-review.json` 记录通读的传记，用 `pending.json` 恢复未完成批次。变更固定修订前应核对旧段落链接和引文，再更新语料清单。 [来源与授权](docs/data_sources.md) · [历史地理定位](docs/sgz_geography.md)

## GitHub Pages

通过仓库的 **Settings → Pages → Deploy from a branch** 选择发布分支和 **/ (root)**。仓库根已有 `.nojekyll`，全部资源以相对路径解析。发布 URL 为 [baotong6.github.io/shanhe-history/](https://baotong6.github.io/shanhe-history/)。也可用临时父级目录挂载仓库后，通过 `/shanhe-history/` 验证链接、CSS、图片和 JSON 请求。

当前地图供本地开发预览。公开发布前，按目标受众复核底图服务条款、地图边界表达及适用的地图审核要求。相关来源、署名和发布事项见 [数据来源与授权](docs/data_sources.md)。

## 代码组织

| 路径 | 职责 |
| --- | --- |
| `src/map/` | Leaflet、现代地图图层、缩放聚合和历史疆域接口 |
| `src/timeline/` | 时间范围模型、轨道和播放 |
| `src/search/` | 古今地名、人物和事件搜索 |
| `src/components/` | 史事详情、史料引用和正史演义对读 |
| `person.html`、`src/person.js` | 独立人物档案、时间轴活动地图 |
| `sgz.html`、`src/corpus.js` | 《三国志》目录及原文、裴注、史事摘要对照 |
| `data/sgz/` | 固定版本语料、传记人物索引、阅读底稿及可增量生成的史事与覆盖率 |
| `data/` | 独立人物、事件、地点、来源、文学、关系库，以及历史时期和现代地名索引 |
| `scripts/validate-data.js` | 数据结构、引用完整性、疑似重复和覆盖率统计 |
| `assets/` | 本地地形图、图标与 Leaflet 发布包 |
| `scripts/build-relief.py` | 底图重建，所需输入见数据来源文档 |

v0.3 沿用原生 ES 模块和 Leaflet 1.9.4。Leaflet 适合本阶段的地形影像、街道瓦片和少量历史点位，可直接静态部署。MapLibre GL JS 支持基于缩放的数据驱动矢量样式、海量标记和地形渲染。引入许可明确的矢量瓦片、字形和稳定的瓦片分发后，再评估迁移。历史数据模型与地图引擎独立。

`mountMap({ boundaryProvider })` 接收可选的同步函数，其参数为当前时间筛选状态 `{mode, start, end, periodId}`，返回该时间状态下可展示的 GeoJSON 或 `null`。返回 GeoJSON 的集成应同时提供独立署名和适用年代。界面目前没有接入疆域数据。

新增数据的提交批次、复核步骤和自动化扩充计划见 [数据库扩充方案](docs/data_expansion.md)。
