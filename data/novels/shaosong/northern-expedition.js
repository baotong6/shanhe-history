// Event numbers are stable Shaosong IDs. Strategic points are regional
// reading anchors, and the local frame uses relative positions from the novel.
const song = '#FF5555';
const places = {
  bian: [34.8, 114.31, '东京'],
  daming: [36.29, 115.18, '大名府'],
  pujin: [34.83, 110.24, '蒲津'],
  linfen: [36.08, 111.52, '临汾'],
  taiyuan: [37.87, 112.55, '太原'],
  huolu: [38.08, 114.05, '获鹿一带'],
  zhending: [38.15, 114.57, '真定'],
  yanjing: [39.9, 116.4, '燕京'],
  juhua: [40.48, 120.81, '菊花岛'],
};
const track = (label, stops) => ({
  label, side: 'song', stops: stops.map(([event, place]) => ({event, point: places[place].slice(0, 2)}))
});

export const northernBattlefields = {
  'northern-war': {
    name: '北伐灭金 · 战略总图',
    campaign: '北伐灭金',
    war: true,
    geographic: true,
    overview: true,
    legend: [['宋', song]],
    bounds: [[34.2, 109.65], [43.95, 125.8]],
    places: ['shaosong-v5-zilugao', 'shaosong-daming', 'shaosong-pujin-west',
      'shaosong-linfen', 'shaosong-taiyuan', 'shaosong-v6-huolu', 'shaosong-zhending',
      'shaosong-yanjing', 'shaosong-v6-juhua'],
    geoNodes: Object.values(places).map(([lat, lon, label]) => ({point: [lat, lon], label})),
    tracks: [
      track('河北一路', [[2326, 'bian'], [2404, 'daming']]),
      track('河东一路', [[2345, 'pujin'], [2451, 'linfen'], [2484, 'taiyuan']]),
      track('出井陉向河北', [[2497, 'taiyuan'], [2500, 'huolu'], [2513, 'zhending']]),
      track('接管燕京与北疆议约', [[2513, 'zhending'], [2532, 'yanjing'], [2542, 'juhua']]),
    ],
  },
  'northern-daming': {
    name: '大名府—元城战场',
    campaign: '北伐灭金',
    anchor: {lat: 36.29, lon: 115.18},
    widthKm: 31,
    origin: [170, 95],
    background: 'daming-battle.svg',
    places: ['shaosong-daming', 'shaosong-v5-daming-city', 'shaosong-v5-yuancheng',
      'shaosong-v5-daming-yuan-river', 'shaosong-v5-daming-old-town', 'shaosong-v5-yuancheng-north',
      'shaosong-v5-yongji-west-bridge', 'shaosong-v5-daming-south-crossing', 'shaosong-v5-ligu',
      'shaosong-v5-daming-west-front', 'shaosong-v5-daming-east-front', 'shaosong-v5-yuancheng-north-breach'],
    nodes: [[121, 92, '元城'], [213, 92, '大名城'], [168, 110, '两城间河道'],
      [287, 72, '故城镇'], [72, 94, '永济渠西桥头'], [162, 149, '城南渡河区']],
  },
};

const strategicPhases = {
  '两路北伐': [2326, 2337, 2341, 2345],
  '河北围元城与河东北进': [2404, 2422, 2445, 2451],
  '除夕两线破城': [2483, 2484, 2485, 2486],
  '出井陉与获鹿决战': [2497, 2500, 2508, 2511, 2513],
  '燕京接管与塞外追击': [2532, 2533, 2535, 2537],
  '菊花岛议约': [2542],
};
const mapScenes = (battlefield, phases) => Object.fromEntries(
  Object.entries(phases).flatMap(([phase, ids]) => ids.map(id => [id, {battlefield, phase}]))
);
const local = mapScenes('northern-daming', {
  '双城对峙与水军换道': [2404, 2409, 2410, 2413, 2414, 2415],
  '北垒拒援与合围': [2416, 2418, 2421, 2422, 2424, 2426, 2427, 2428],
  '封冻后的东西两线': [2431, 2436, 2439, 2441, 2442, 2443, 2444, 2445, 2446, 2448],
  '除夕破城': [2477, 2478, 2481, 2483, 2486],
});

const unit = (x, y, label, side, kind) => ({x, y, label, side, kind});
const s = (x, y, label, kind = 'troops') => unit(x, y, label, 'song', kind);
const j = (x, y, label, kind = 'troops') => unit(x, y, label, 'jin', kind);
const terrain = (x,y,label,kind)=>unit(x,y,label,'neutral',kind);
const route = (side,...points)=>({side,points});

function stage(id, note, units, routes = []) {
  Object.assign(local[id], {note, units, routes:routes.map(r=>r.points), routeSides:routes.map(r=>r.side)});
}

stage(2404, '第五十八章。岳飞等在大名城西水门观察河道及西侧元城，发现元城东港砲位控制两城间水面。',
  [s(195,83,'岳飞等观阵','person'),j(141,90,'元城东港砲位','artillery')]);
stage(2409, '第五十九章。张荣在黄河岔口水军营分派萧恩等部，随后赴故城镇。本帧只标故城方向，马陵渡未在这张局部图落点。',
  [s(285,90,'张荣赴故城镇','person')]);
stage(2410, '第五十九章。故城镇以陆运换道，由黄河东道北岔转入黄河北道东岔。箭头仅表示两水道之间的转运方向。',
  [s(280,97,'故城镇转船','ship')],[route('song',[289,99],[246,111],[171,113])]);
stage(2413, '第六十章。萧恩水军进入两城间河道牵制，元城东面固定砲位开火，多船受损。',
  [s(169,107,'萧恩水军','ship'),j(141,90,'东港固定砲位','artillery')]);
stage(2414, '第六十章。贝言先后放出两只燃烧的热气球照亮两城水面，宋军借光救援落水军士。',
  [s(169,107,'水面救援','ship'),s(198,84,'贝言放球照明','person')]);
stage(2415, '第六十章。三更后，田师中、张子盖所部及搬运营栅的民夫由城南浮桥渡至西岸。',
  [s(143,149,'田师中、张子盖'),terrain(162,149,'南线浮桥','bridge')],
  [route('song',[202,144],[163,149],[138,147])]);

stage(2416, '第六十一章。轮船陆运陆续完成；已渡河的宋军在元城北面连夜起寨，挡住馆陶方向。',
  [s(119,47,'连夜筑北垒','camp'),s(165,69,'换道轮船','ship')]);
stage(2418, '第六十一章。天明，换道后的轮船出现在两城之间，砲击元城偏北的东墙。',
  [s(165,79,'宋军轮船','ship'),j(138,79,'元城东墙守军')]);
stage(2421, '第六十二章。宋军背嵬军截住永济渠西桥头，元城守军难以由此联络馆陶援军。',
  [s(72,94,'背嵬军据桥头'),j(103,95,'元城西门守军')]);
stage(2422, '第六十二章。馆陶援军推进到元城北面，阿里部攻击北垒，胡清战死，岳飞遣赵不尤补援。',
  [s(118,49,'宋军北垒','camp'),j(114,24,'馆陶来援 · 阿里部')],
  [route('jin',[112,17],[114,34],[119,47])]);
stage(2424, '第六十二章。杓合越永济渠逼西北缺口，张子盖等前往增援。当时的缺口指营垒战线。',
  [j(80,48,'杓合部'),s(111,51,'张子盖增援'),terrain(101,58,'营垒西北缺口','wall')],
  [route('jin',[65,50],[82,51],[101,57])]);
stage(2426, '第六十三章。换道轮船沿两城间河道接济北线，阿里掩护杓合等退出战斗。',
  [s(170,44,'轮船支援北线','ship'),j(91,38,'阿里断后')],
  [route('song',[169,98],[162,67],[170,44]),route('jin',[110,51],[91,39],[81,27])]);
stage(2427, '第六十三章。岳飞留下部队继续围元城，催筑内外两层营垒，另遣汤怀清理后方水寨。',
  [s(120,49,'外层北垒','camp'),s(105,117,'内层围城营垒','camp'),j(123,94,'城内守军')]);
stage(2428, '第六十四章。水军再向黄河北道西岔转运，疏通小吴埽方向的补给；转船地点与具体路线未详。',
  [s(54,116,'西岔补给方向','ship')]);

stage(2431, '第六十四章。腊月初一，兀术与拔离速的旗号出现在西河对岸。图上标示河西大营方向。',
  [j(26,118,'兀术、拔离速西线大营','camp'),s(74,126,'宋军河东营垒','camp')]);
stage(2436, '第六十五章。金军尝试截永济渠，宋营以事先蓄水应对。随后天气转寒，水军逐步撤入船坞。',
  [terrain(67,94,'永济渠水路','bridge'),s(92,118,'宋营蓄水')]);
stage(2439, '第六十六章。封冻后金军自西岸连日试攻，宋军以第二线补住一度失守的堤段。',
  [j(35,119,'西岸试攻'),s(78,123,'宋军西垒','camp')],
  [route('jin',[30,117],[54,120],[74,123])]);
stage(2441, '第六十六章。腊月十四西线总攻，南段先后出现险情，岳飞令李逵等守后续阵地。',
  [j(32,133,'金军西线总攻'),s(73,134,'西南营垒告急','camp')],
  [route('jin',[31,131],[52,131],[73,134])]);
stage(2442, '第六十六章。与西线进攻同日，王伯龙部过早在东面隔河列阵；岳飞命田师中出兵试探。',
  [j(309,68,'王伯龙东岸列阵','cavalry'),s(246,73,'田师中部')]);
stage(2443, '第六十七章。田师中后卫退入营垒，王伯龙所部自东向西追过冰河。',
  [j(282,64,'王伯龙渡冰河','cavalry'),s(240,58,'田师中后卫')],
  [route('jin',[317,66],[290,66],[245,59])]);
stage(2444, '第六十七章。张子盖率背嵬步兵截击，田师中返身迎战，张宪部骑兵转向东岸。',
  [s(242,61,'张子盖与田师中'),s(279,106,'张宪骑军','cavalry'),j(267,63,'入营金骑')],
  [route('song',[252,100],[277,89],[303,78])]);
stage(2445, '第六十七章。杨再兴、郭进和岳云等从东岸追击，王伯龙在东撤途中被岳云击落，其部溃散。',
  [s(284,63,'岳云等追击','cavalry'),j(312,54,'王伯龙东撤','cavalry')],
  [route('song',[277,72],[296,62],[311,56])]);
stage(2446, '第六十七章。叙事切回西线南段：王刚带兵反击，返阵后伤重身亡。此处与东线反击为同日两线战事。',
  [s(73,132,'王刚西线反击'),j(34,141,'金军西线')]);
stage(2448, '第六十八章。金军东西北数路未能按时合攻，西线再冲受阻后收兵，次日在李固镇重整军队。',
  [j(28,111,'李固镇方向 · 金军大营','camp'),s(72,126,'宋军守西垒','camp')]);

stage(2477, '第七十三章，腊月廿六。金军第二次大举进攻受阻。本帧只显示西线防区，不指定各部阵位。',
  [s(74,126,'宋军西线营垒','camp')]);
stage(2478, '第七十三章。金军在南面尝试连通两岔、截断水路。工程位置和完成情况未详。',
  [j(187,157,'南面截水工程（约）')]);
stage(2481, '第七十三章，除夕午后。岳飞所部多面攻城，北门楼附近仍有交战；守将高景山继续在城北观察。',
  [s(121,49,'北面攻城宋军'),s(92,107,'西面攻城宋军'),j(121,78,'北门楼守军')]);
stage(2483, '第七十三章。爆响之后，以元城北门楼为中心的一段城墙坍塌，宋金两营一时混乱。',
  [terrain(121,72,'元城北门破口','fire'),s(124,48,'城北宋军')]);
stage(2486, '第七十三章。岳飞先制止营中混乱，随后下令宋军从北门缺口进城。',
  [terrain(121,72,'元城北门缺口','wall'),s(124,87,'宋军入城')],
  [route('song',[120,48],[121,72],[124,87])]);

export const northernScenes = {
  'northern-war': mapScenes('northern-war', strategicPhases),
  'northern-daming': local,
};
