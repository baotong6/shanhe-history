# 千古舆图 · ChronoAtlas

千古舆图以地点、时间和文献为索引，探索中国历史事件、人物和文学故事。v0.4 加入《三国志》65 卷正文与裴注、322 名主要传主及 116 名附传人物档案，以及带段落出处的史事。v0.3 的 124 条历史事件、191 名人物、71 处历史地点及演义对读继续可用。 [逐卷进度](docs/sgz_coverage.md)

## v0.5：历史地名库

地图左侧可切换「历史事件／历史地名」，地名不再依赖已有事件。地名浏览支持名称与别名检索、来源、层级、定位状态及时间筛选。《郡国志》公开基准先收录完整兖州与魏郡（106 个区划单位，11 个沿用旧 ID）；部分冀州仅用于组织魏郡，并非全县录入。区划基准不等同于任意三国年份的辖区，也不等同于古址坐标。

CHGIS V6 下载文件只用于个人学术研究，原包许可不允许再分发。不得将其原始 ZIP、SQLite、CSV、坐标或派生索引发布到 GitHub Pages。前端可以选择**本地** CSV，只读取到当前页面内存，不上传、不持久保存；刷新需重新导入。请在绑定本机回环地址的本地预览中使用。生成脚本不需要额外 Python 库。

假设两个 WGS84 ZIP 与 README 已在本项目的 `dataverse_files/` 中：

```sh
mkdir -p "$HOME/shanhe-chgis-private"
python3 scripts/build-chgis-index.py \
  --county dataverse_files/v6_time_cnty_pts_utf_wgs84.zip \
  --prefecture dataverse_files/v6_time_pref_pts_utf_wgs84.zip \
  --readme dataverse_files/CHGIS_V6_README.txt \
  --output "$HOME/shanhe-chgis-private/CHGIS_V6_private.sqlite" \
  --csv "$HOME/shanhe-chgis-private/CHGIS_V6_184-280_private.csv" \
  --mentions data/gazetteer/mentions.json
```

生成后打开本地网页，切换「历史地名」，点击「载入本地 CHGIS」，选择生成的 CSV。SQLite 保留完整源记录，CSV 保留与 184—280 年相交的记录；按日期区分同名、迁治或改隶记录。两套源坐标相差超过 1 km、缺失或未通过一致性判断的记录仍可检索，但不绘制候选点。候选点不是已独立考证的古址，不能自动合并为正史地点。使用时遵守原数据许可。

发布前检查 `git ls-files dataverse_files` 必须为空，同时检查 `git status --short`，只提交公开代码及具有明确来源的独立公开整理数据。若受限文件已被跟踪或发布，停止推送并处理历史记录；.gitignore 不会移除已被跟踪的文件。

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

需要 Node.js 22 或更新版本。测试同时检查行政区划层级、基准完整性、私有导入及坐标冲突处理，并检查旧 ID 迁移、结构和引用约束、重复候选、异说与文学分流、人员在地证据、时间筛选和地图聚合。 [数据验证报告](docs/sgz_validation.md)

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

## 手机应用（PWA）

网站支持以独立窗口安装到 Android（Chrome）和 iPhone（Safari）的主屏幕。访问上述 HTTPS 发布地址，使用页面顶部的「安装」入口或浏览器安装菜单。安装后从桌面打开；不需要独立的数据服务器，也不需要为每次史料更新重新安装应用。

应用联网优先请求公开网站资源；已打开的页面可检测更新并由用户选择刷新。离线时使用已经缓存的页面、数据及地形，未访问的文献卷次和在线地图瓦片可能不可用。本地 CHGIS 文件仍不上传、不缓存。详见 [安装、更新与维护](docs/pwa.md)。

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

## 史事编号与全文精读

[史事台账](data/sgz/audit/facts.tsv) 为每个历史事件提供一个可检索的 F 编号。[全文精读检查表](data/sgz/audit/checklist.tsv) 收录每卷的全部正文段落地址和各条裴注，可用电子表格按篇名、原文层、精读或地名核查状态筛选。[查重表](data/sgz/audit/duplicates.tsv) 列出待判事件对及触发理由。

1. 录入前先在台账中检索题名、人物或事件 ID，然后在精读表筛选段注 ID，看该段已关联哪些史事。F 编号取稳定事件 ID 的 SHA-256 前 12 个十六进制字符，脚本检查碰撞。标题、纪年和证据的订正均可保留原编号。
2. 在 `reading.psv` 用 `=事件ID` 给已有史事追加证据。新建史事才分配新的事件 ID。正文与裴注分别取证，裴注注明引书。例如 F-2E5CEF263150「刘备败走长坂」已经关联卷三十二和卷三十六；F-CE35D3DBC44C「朱然围樊城，司马懿解围」同时有卷四正文和注一的出处。
3. 在 [reviews.tsv](data/sgz/audit/reviews.tsv) 按检查表复制段注 ID 和修订号，填写精读状态（待精读／精读中／已精读）、地名状态（待核／核查中／已核／无地名）及依据。一条正文或一条裴注各占一行；同一地址更新原行。已精读表示已逐句审视全段、核对旧事与可新增史事，并在依据中写明处理结果，包括无可提取史事的理由。已有证据、篇级初提和机器地名命中均保留为线索。地名已核可包含有依据的待定位结论，依据栏逐名记下古称、角色、时代与辖属、取舍及未决问题。
4. 比对查重候选两侧的原文、人物角色、纪年与地点，在 [pairs.tsv](data/sgz/audit/pairs.tsv) 填两个 F 编号、结论（各自保留／拟合并／存异待考）和依据。也可登记人工发现且未被规则命中的事件对。拟合并由编辑后续处理。程序依据同题、相同引文、人物和地点兼时间相交等线索提示；异名、异年异地与人物缺失仍需人工检索。
5. 改动阅读底稿后先运行原有构建和校验，再运行下列命令重建台账。前三张表由脚本生成，人工记录保存在上述两个输入表。版本不符、重复决定或悬空地址会报错。

```sh
python3 scripts/build-sgz-events.py
node scripts/validate-sgz.js --write
python3 scripts/audit-sgz.py
python3 scripts/audit-sgz.py --check
node --test
```

地名核查可直接读取本机的私有 CHGIS SQLite。下例检查《武帝纪》第二段，再单查某一有据年份。可用 `--db` 指定其他同结构文件。

```sh
python3 scripts/audit-sgz.py --places sgz-v01-p0002
python3 scripts/audit-sgz.py --places sgz-v01-p0002 --name 顿丘 --year 175
```

查询合并该段的语料地名线索与已录证据地点。已知证据年份用含首尾的区间检索，未知年份保留历代同名候选。终端列依次为本地记录键、名称、类型、起年、止年与坐标一致性。核对时还需区分辖地、到达及实际现场，核查同名、迁治与异说。查询只读私库，结果仅在本机终端显示。

卷四《三少帝纪》的正文与裴注均可在[本卷阅读页](sgz.html?volume=4)展开「精读记录」，查看每段的史事处理、地名核查及存疑事项。
