# 数据来源与地图发布

调研更新于 2026-12-16。

## 当前使用

| 来源 | 使用范围及获取方式 | 授权与署名 |
| --- | --- | --- |
| **Natural Earth** | 1:50m Cross Blended Hypso with Shaded Relief and Water 的 GeoTIFF。重投影为 Web Mercator 并重新配色后，输出全球低分辨率和东亚区域两张本地 WebP。东亚图叠加 1:10m 河流中心线及选取的现代省级内部线。 | 栅格和矢量数据为公有领域。界面保留 Natural Earth 署名，仓库保存发布方的声明。[许可](https://github.com/nvkelso/natural-earth-vector/blob/master/LICENSE.md) · [底图栅格](https://naciscdn.org/naturalearth/50m/raster/HYP_50M_SR_W.zip) · [河流](https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_10m_rivers_lake_centerlines.geojson) · [省级内部分界线](https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_10m_admin_1_states_provinces_lines.geojson) |
| **OpenStreetMap** | 全球现代路网、水系、行政边界和聚落。默认在较高倍率按需显示官方标准 PNG 瓦片。OSM 网站可补充本地地名查询。 | 数据采用 ODbL 1.0。公共瓦片属于独立服务，受瓦片策略约束。保留可见署名及来源链接，浏览器正常缓存，不预抓取或批量下载。服务无可用性承诺。原始数据可按用途通过 planet、区域提取或其他授权渠道获取。[版权](https://www.openstreetmap.org/copyright) · [瓦片策略](https://operations.osmfoundation.org/policies/tiles/) · [Planet 数据](https://planet.openstreetmap.org/) |
| **中文维基文库** | 按卷、纪年、列传或章回定位《后汉书》《三国志》及裴松之注、《资治通鉴》《晋书》和《三国演义》。条目以项目整理的摘要和短篇说明呈现。 | 核对具体页面的底本、校勘、注释、转录与页脚许可。古籍原文的公有领域状态与现代点校、注释及站点编校贡献的权利分别核对。未批量复制文本。[三国志](https://zh.wikisource.org/wiki/三國志) · [维基媒体使用条款](https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use) |
| **项目整理的示例索引** | 少量事件、古今地点候选、人物和别名分为独立的 UTF-8 JSON。坐标为区域检索参照。 | 首批在原 18 条记录的基础上整理 124 条历史事件和 10 条文学故事。逐条列出处及考证状态。 |

重建地形资产时，从上表下载三个 Natural Earth 文件，解压栅格包后运行 `python3 scripts/build-relief.py HYP_50M_SR_W.tif rivers.geojson admin1.geojson`。脚本需要 Pillow 和 NumPy。预览已带生成的图片。

## 首批史料清单

| 作品 | 采用的定位及用途 |
| --- | --- |
| **《三国志》** | 魏纪、蜀书与吴书相关卷，以陈寿正文为史事证据。人物档案复用带卷次的传记引用。例如卷 32《先主传》、卷 35《诸葛亮传》、卷 47《吴主传》、卷 54《周瑜传》。 [原文目录](https://zh.wikisource.org/wiki/三國志) |
| **裴松之注** | 以独立来源身份引用，同一公开卷页区分陈寿正文和注引《魏略》《江表传》《汉晋春秋》等材料。记录三顾、赤壁退兵、张郃追击等不同说法，并在对读中说明空城逸事的文本背景。 [卷35](https://zh.wikisource.org/wiki/三國志/卷35) · [卷54](https://zh.wikisource.org/wiki/三國志/卷54) |
| **《资治通鉴》** | 卷 58—81 中与 184—280 年相交的编年段，按年号及原文定位短语核对新增史事。站内年轴主要沿用该编年本的年份标题，跨公历年的换算口径另在条目说明。通鉴是后世编纂的史料，界面归入「其他历史文献」。 [卷58](https://zh.wikisource.org/wiki/資治通鑑/卷058) · [卷81](https://zh.wikisource.org/wiki/資治通鑑/卷081) |
| **《后汉书》** | 卷 9《孝献帝纪》核对朝廷迁徙与董承案等，卷 71《皇甫嵩朱儁列传》核对黄巾背景及早期战事。 [卷9](https://zh.wikisource.org/wiki/後漢書/卷9) · [卷71](https://zh.wikisource.org/wiki/後漢書/卷71) |
| **《晋书》** | 帝纪与王濬列传用于核对西晋建国、伐吴及部分人物资料。 [武帝纪](https://zh.wikisource.org/wiki/晉書/卷003) · [王濬传](https://zh.wikisource.org/wiki/晉書/卷042) |
| **《三国演义》** | 以维基文库 120 回目录建立章节索引。首批为对应背景的 10 条故事，详情列章回与历史参照。故事所标年份仅作阅读导览。 [章回目录](https://zh.wikisource.org/wiki/三國演義) |

作品、卷和章回的可读链接集中在 [来源数据](../data/sources/three-kingdoms.json)，卷内短语和并行出处保存在各条记录。网站呈现整理摘要及必要的短定位词。公布前可复核链接所指转录版本与文学版本授权。

## 历史地理与人物数据库

### CBDB（China Biographical Database）

中国历代人物数据库，主要覆盖唐以后至近代早期，朝代和人物群体的记录密度不均。记录含人物、别名、社会关系、仕宦、籍贯与活动地等，可从官方项目链接获取版本化 SQLite 压缩包。适合以后用外部 ID 消歧，按活动发生的时间与地点关联，验证三国时期的实际覆盖后再立项。

官方 SQLite 仓库的许可证说明，2026-08-20 起的 CBDB 数据条款区分符合既有单机版发布时间及数据量条件的 CC BY-NC-SA 4.0 数据与适用定制条款的其他数据。CBDB 主站条款页此次访问返回 403，调研依据为官方仓库的许可证副本。首批未导入 CBDB 记录。采数前应确认具体发布版本及完整的主站条款。 [发布说明](https://github.com/cbdb-project/cbdb_sqlite) · [许可声明](https://github.com/cbdb-project/cbdb_sqlite/blob/master/LICENSE.md) · [CBDB 数据条款](https://cbdb.hsites.harvard.edu/cbdb-data-licensing-terms)

### Wikidata

全球结构化实体库，人物、古今地名和文献可通过 QID、语言标签、别名、时间与坐标关联，覆盖及引用质量随实体而异。结构化数据采用 CC0，可通过实体 JSON、批量 dump 或查询服务取得。外链文本与媒体遵循各自许可。v0.3 从六个地理实体的 P625 选择区域参照，以 0.01° 取整。锚点对应遗址或地物，事件确址仍需考证。五个实体的 P625 缺来源说明，详情按实体记录这一限制。人物信息未批量导入。 [许可](https://www.wikidata.org/wiki/Wikidata:Licensing) · [数据访问](https://www.wikidata.org/wiki/Wikidata:Data_access)

### 正史、地方志与公开古籍平台

中文维基文库含正史、笔记和演义等可按卷定位的 HTML 文本；中国哲学书电子化计划可补充先秦两汉至后世文献的检索与异文核对，提供网页阅读，个别资源有影像或 API。不同库的底本、点校、书影、标注、受限内容和 API 使用规则各自适用。优先保存作品名、篇章、版本和链接，以原始史料与现代考证支持事件和候选地点。 [中文维基文库](https://zh.wikisource.org/) · [中国哲学书电子化计划](https://ctext.org/zhs)

## 关联与发布

- 历史地点按名称、有效年代、上级区划和文献证据匹配。将来源 ID 与版本记录独立于项目 ID，同名不同地、治所迁移和多种假说允许并存。现代 WGS84 坐标是检索锚点。
- 未来疆域层需要年代、图形权属、边界证据及争议说明，并经审查后接入时间轴。当前显示的是现代地形和现代行政线，本地底图的省级线为示意。
- 开源数据许可、瓦片服务条款和地图公开发布合规应分别核对。面向中国大陆公开时，应根据《地图管理条例》和自然资源主管部门的现行要求确认地图审核适用范围、国家版图表达、地名和边界、图源与审图号；如接入依法发布的地图服务，应核查其授权与叠加条件。使用标准底图的场景还应核查对改绘与互联网服务的要求。 [国家行政法规库](https://xzfg.moj.gov.cn/) · [自然资源部标准地图服务](https://bzdt.ch.mnr.gov.cn/)

## v0.4《三国志》公开语料

65 卷采用中文维基文库《三國志（維基文庫點校本）》的逐卷固定修订版。古籍正文与裴松之注属于公有领域，项目按 CC BY-SA 4.0 标明公开转录贡献者与逐卷修订链接。仓库对段落编号和夹注分层，保留转录字形、标点和校勘括记，移除网页导航等站务内容。固定版本与下载面校验值见清单。 [维基文库点校本](https://zh.wikisource.org/wiki/三國志_(維基文庫點校本)) · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) · [逐卷版本清单](../data/sgz/manifest.json)

用户提供的《二十五史》简体 TXT（GB18030）用于本地对照，具体转录版本及授权未能确认，文件未纳入仓库。语料中的疑字保留原转录，事件录入时以异文标记待校。 [数据验证与去重报告](sgz_validation.md)

## 本地地名研究环境

地名核查记录、数据版本与许可保存在本机研究目录。使用 `scripts/audit-sgz.py --places 段注ID --db 数据库路径` 检索，或将 `~/.shanhe-place-index.sqlite` 链接到本机索引。地图以候选区域标示仍待考证的古址。

### 卷六现代区域参照（2026-12-17）

郿、槐里、大阳、宜城的史事出处取自卷六固定修订 14160162。四处地图锚点分别取英语维基百科现代眉县、兴平、平陆县、宜城条目信息框，经纬度按百分之一度取整。署名为各条目贡献者，页面文字按 CC BY-SA 4.0 提供，点位仅用于县市区域检索。固定修订和地点间的对应保存在地名档案；本机核对只用于区分年代与地理实体。[眉县](https://en.wikipedia.org/w/index.php?oldid=1376423632) · [兴平](https://en.wikipedia.org/w/index.php?oldid=1377188935) · [平陆县](https://en.wikipedia.org/w/index.php?oldid=1377373988) · [宜城](https://en.wikipedia.org/w/index.php?oldid=1379065616) · [许可](https://creativecommons.org/licenses/by-sa/4.0/)

### 公元 229 年魏蜀吴疆域示意

版本 2，整理日期 2026-12-19。有效截面为公元 229 年。在“魏蜀吴”预设时段或单看 229 年时显示，可在地图图层中关闭。蓝色为曹魏，含凉州河西走廊；黄绿色为蜀汉，含平定后的南中；红色为孙吴，向南延伸至交趾、九真及日南沿海。魏蜀、魏吴、蜀吴各共用一条概括分界。辽东公孙氏辖地留白。沿海轮廓为区域示意，汉末海岸和边郡内部实际控制仍有不确定性；轮廓仅供区域浏览，不能据此判定县级归属。

年代与局势参照陈寿《三国志》卷三《明帝纪》、卷三十五《诸葛亮传》建兴七年平武都阴平、卷四十七《吴主传》黄龙元年称帝与迁都建业的记载。文献提供时间和地名依据。WGS84 概括轮廓由项目原创绘制，坐标未取自第三方历史地图或 CHGIS。几何数据以 CC0-1.0 提供。[明帝纪](../sgz.html?volume=3) · [诸葛亮传](../sgz.html?volume=35) · [吴主传](../sgz.html?volume=47)

外围取舍另参考《三国志》卷十五《张既传》治凉州、卷三十三《后主传》建兴三年南征与分郡、卷四十九《士燮传》黄武中交州政局及卷八公孙氏据辽东的记载。史料用于判断区域归属，曲线为编辑概绘。[张既传](../sgz.html?volume=15) · [后主传](../sgz.html?volume=33) · [士燮传](../sgz.html?volume=49)

卷十三新增的五个古地名档案据本地固定修订 14160177 的卷十三第 8、14、22 段及其裴注整理，沿用本表维基文库点校本的版本和许可记录。本机 CHGIS 查询仅辅助辨名，未导出坐标、候选表或图层。[卷十三固定修订](https://zh.wikisource.org/w/index.php?oldid=14160177) · [逐地说明](sgz_geography.md)

卷十四所增渠丘山、仓亭津、精湖、雩娄依卷十四既存固定修订 14160180 第 1、3、65、68 段登记，沿用本库点校本文本的版本及许可记录。本机地名查询仅用于辨名，四档均无坐标。[固定修订](https://zh.wikisource.org/w/index.php?oldid=14160180) · [地理核查](sgz_geography.md)

卷十五新增五处地点档案据既存固定修订 14160182 第 2、4、19、28、30 段，版本与许可沿用本库点校本记录。地理比对在本机完成，未导出私库坐标。[固定修订](https://zh.wikisource.org/w/index.php?oldid=14160182) · [逐地说明](sgz_geography.md)
