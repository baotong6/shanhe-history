# 数据来源与地图发布

调研更新于 2026-12-16。

## 当前使用

| 来源 | 使用范围及获取方式 | 授权与署名 |
| --- | --- | --- |
| **Natural Earth** | 1:50m Cross Blended Hypso with Shaded Relief and Water 的 GeoTIFF。重投影为 Web Mercator 并重新配色后，输出全球低分辨率和东亚区域两张本地 WebP。东亚图叠加 1:10m 河流中心线及选取的现代省级内部线。 | 栅格和矢量数据为公有领域。界面保留 Natural Earth 署名，仓库保存发布方的声明。[许可](https://github.com/nvkelso/natural-earth-vector/blob/master/LICENSE.md) · [底图栅格](https://naciscdn.org/naturalearth/50m/raster/HYP_50M_SR_W.zip) · [河流](https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_10m_rivers_lake_centerlines.geojson) · [省级内部分界线](https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_10m_admin_1_states_provinces_lines.geojson) |
| **OpenStreetMap** | 全球现代路网、水系、行政边界和聚落。默认在较高倍率按需显示官方标准 PNG 瓦片。OSM 网站可补充本地地名查询。 | 数据采用 ODbL 1.0。公共瓦片属于独立服务，受瓦片策略约束。保留可见署名及来源链接，浏览器正常缓存，不预抓取或批量下载。服务无可用性承诺。原始数据可按用途通过 planet、区域提取或其他授权渠道获取。[版权](https://www.openstreetmap.org/copyright) · [瓦片策略](https://operations.osmfoundation.org/policies/tiles/) · [Planet 数据](https://planet.openstreetmap.org/) |
| **中文维基文库** | 按卷、章回链接《后汉书》《三国志》《晋书》和《三国演义》。事件以项目原创摘要和短篇说明呈现。 | 核对具体页面的底本、校勘、注释、转录与页脚许可。古籍原文的公有领域状态与现代点校、注释及站点编校贡献的权利分别核对。未批量复制文本。[三国志](https://zh.wikisource.org/wiki/三國志) · [维基媒体使用条款](https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use) |
| **项目整理的示例索引** | 少量事件、古今地点候选、人物和别名分为独立的 UTF-8 JSON。坐标为区域检索参照。 | 项目从原版 13 条记录整理并补充 5 条，详情逐条列出处及考证状态。 |

重建地形资产时，从上表下载三个 Natural Earth 文件，解压栅格包后运行 `python3 scripts/build-relief.py HYP_50M_SR_W.tif rivers.geojson admin1.geojson`。脚本需要 Pillow 和 NumPy。预览已带生成的图片。

## 可供后续研究的来源

### CHGIS（China Historical GIS）

哈佛大学与复旦大学合作的中国历史地理信息系统。时序主体涵盖公元前 221 年至公元 1911 年的中国历代主要行政区域与聚落，时序覆盖因地域和数据层而异。V6 提供时间序列和 1820、1911、1990 等时间切片，可访问 Harvard Dataverse 的独立数据包。常见分发包含 GIS Shapefile、坐标和属性表，具体格式见版本文件清单。地点的时间实例有标识，可按名称、有效年代和行政层级与本项目地点关联。

V6 官方页面允许学术研究使用，禁止商业使用、转售和再分发。当前仅作调研。发布派生几何、再发布数据库子集或系统性导入前，应就具体材料取得明确许可。 [项目范围](https://chgis.fas.harvard.edu/pages/intro/) · [V6 下载、引用和许可证](https://chgis.fas.harvard.edu/data/chgis/v6/) · [Harvard Dataverse](https://dataverse.harvard.edu/dataverse/chgis_v6)

### CBDB（China Biographical Database）

中国历代人物数据库，主要覆盖唐以后至近代早期，朝代和人物群体的记录密度不均。记录含人物、别名、社会关系、仕宦、籍贯与活动地等，可从官方项目链接获取版本化 SQLite 压缩包。适合以后用外部 ID 消歧，按活动发生的时间与地点关联，验证三国时期的实际覆盖后再立项。

官方 SQLite 仓库的许可证说明，2026-08-20 起的 CBDB 数据条款区分符合既有单机版发布时间及数据量条件的 CC BY-NC-SA 4.0 数据与适用定制条款的其他数据。CBDB 主站条款页此次访问返回 403，调研依据为官方仓库的许可证副本。采数前应确认具体发布版本及完整的主站条款。 [发布说明](https://github.com/cbdb-project/cbdb_sqlite) · [许可声明](https://github.com/cbdb-project/cbdb_sqlite/blob/master/LICENSE.md) · [CBDB 数据条款](https://cbdb.hsites.harvard.edu/cbdb-data-licensing-terms)

### Wikidata

全球结构化实体库，人物、古今地名和文献可通过 QID、语言标签、别名、时间与坐标关联，覆盖及引用质量随实体而异。结构化数据采用 CC0，可通过实体 JSON、批量 dump 或查询服务取得。外链文本与媒体遵循各自许可。适合存外部 ID 和补充检索别名。地名实体的对应关系、坐标和年代仍需核对引用。 [许可](https://www.wikidata.org/wiki/Wikidata:Licensing) · [数据访问](https://www.wikidata.org/wiki/Wikidata:Data_access)

### 正史、地方志与公开古籍平台

中文维基文库含正史、笔记和演义等可按卷定位的 HTML 文本；中国哲学书电子化计划可补充先秦两汉至后世文献的检索与异文核对，提供网页阅读，个别资源有影像或 API。不同库的底本、点校、书影、标注、受限内容和 API 使用规则各自适用。优先保存作品名、篇章、版本和链接，以原始史料与现代考证支持事件和候选地点。 [中文维基文库](https://zh.wikisource.org/) · [中国哲学书电子化计划](https://ctext.org/zhs)

## 关联与发布

- 历史地点按名称、有效年代、上级区划和文献证据匹配。将来源 ID 与版本记录独立于项目 ID，同名不同地、治所迁移和多种假说允许并存。现代 WGS84 坐标是检索锚点。
- 未来疆域层需要年代、图形权属、边界证据及争议说明，并经审查后接入时间轴。当前显示的是现代地形和现代行政线，本地底图的省级线为示意。
- 开源数据许可、瓦片服务条款和地图公开发布合规应分别核对。面向中国大陆公开时，应根据《地图管理条例》和自然资源主管部门的现行要求确认地图审核适用范围、国家版图表达、地名和边界、图源与审图号；如接入依法发布的地图服务，应核查其授权与叠加条件。使用标准底图的场景还应核查对改绘与互联网服务的要求。 [国家行政法规库](https://xzfg.moj.gov.cn/) · [自然资源部标准地图服务](https://bzdt.ch.mnr.gov.cn/)
