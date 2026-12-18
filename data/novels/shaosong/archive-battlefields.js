const field = (name, background, widthKm, places, nodes, fallbackAnchor) => ({
  name, background, widthKm, origin:[170,95], places:places.map(id=>'shaosong-'+id),
  nodes, fallbackAnchor, archiveMap:true,
});
const unit = (x,y,label,side,kind='troops')=>({x,y,label,side,kind});
const s = (x,y,label,kind)=>unit(x,y,label,'song',kind);
const j = (x,y,label,kind)=>unit(x,y,label,'jin',kind);
const unknown = (x,y,label,kind)=>unit(x,y,label,'neutral',kind);
const route = (side,...points)=>({side,points});
export const archiveBattlefields = {
  'taiyuan-siege': field('太原围城与除夕破城','taiyuan-siege.svg',14,[
    'taiyuan','v5-taiyuan-southeast','v5-taiyuan-north-yard','v5-taiyuan-west-water','v5-taiyuan-sw-breach','v5-taiyuan-ne-breach',
  ],[[168,92,'太原城'],[70,96,'汾水'],[170,56,'北关'],[230,105,'东关'],[165,137,'南关']]),
  'huolu-battle': field('获鹿—太平河决战','huolu-battle.svg',23,[
    'v6-huolu','v6-taiping','v6-stonebridge','v6-taiping-upstream','v6-high-ground','v6-high-ground-east','v6-jin-camp',
  ],[[218,37,'获鹿城'],[131,88,'石桥'],[53,116,'上游'],[167,129,'主高地'],[238,151,'金军主寨']], [38.08,114.05]),
  'hutuo-bridge': field('滹沱河浮桥争夺','hutuo-bridge.svg',16,[
    'zhending','v6-hutuo-bridge',
  ],[[183,39,'真定方向'],[158,94,'浮桥区域'],[84,146,'获鹿方向']]),
  'huangshui-camp': field('潢水南岸营地夜乱','huangshui-camp.svg',20,[
    'v6-huangshui',
  ],[[166,85,'潢水'],[157,132,'南岸流亡营地（范围示意）']], [43.5,119.1]),
  'yuanjiang-siege': field('沅江围城','yuanjiang-siege.svg',11,[
    'yuanjiang','yuanjiang-command','yuanjiang-reeds',
  ],[[172,105,'沅江县城'],[247,140,'湖区与水寨方向']]),
};

const steps = {
  'taiyuan-siege': [
    [2463,'太原城下',[s(160,166,'宋围军','camp'),j(169,91,'太原守军')]],
    [2464,'东南接战',[s(246,139,'日本援军'),j(229,115,'金骑','cavalry')]],
    [2467,'城北工事',[s(183,22,'砲车工场','artillery'),j(171,93,'太原守军')]],
    [2470,'城西工事',[s(86,106,'城西汾水工程'),j(169,93,'太原守军')]],
    [2471,'后军增援',[s(75,77,'吴玠后军'),s(177,29,'城北宋营','camp')]],
    [2484,'西南开缺',[s(116,131,'赵玖与入城宋军'),unknown(134,115,'西南缺口','fire')],[route('song',[110,150],[134,115],[148,105])]],
    [2485,'东北开缺',[s(235,63,'韩世忠所部'),unknown(201,72,'东北缺口','fire'),j(168,94,'折合退入城内','person')],[route('song',[249,48],[201,72],[183,90])]],
  ],
  'huolu-battle': [
    [2498,'暴雨与相持',[s(207,54,'获鹿方向宋军'),j(158,127,'高地金军')]],
    [2500,'石桥与上游',[s(129,72,'王德'),j(137,105,'斜卯阿里'),s(54,91,'韩世忠左军')],[route('song',[128,71],[131,88],[137,100])]],
    [2502,'上游交战',[s(48,130,'御营左军'),j(74,147,'仆散乌者'),s(86,115,'李世辅骑军','cavalry')]],
    [2504,'高地反压',[j(164,132,'完颜奔睹'),s(131,101,'桥前宋军')],[route('jin',[166,127],[144,107])]],
    [2505,'主力渡河',[s(143,106,'赵玖过桥','person'),s(225,101,'东侧渡河宋军'),j(169,136,'高地金军')]],
    [2507,'东线接战',[j(215,126,'拔离速重骑','heavyCavalry'),s(259,104,'东线宋军')]],
    [2508,'金营溃退',[s(172,127,'主高地宋军'),s(268,129,'东侧宋军'),j(238,151,'金军连营','camp')],[route('song',[172,128],[220,147]),route('song',[268,127],[248,145])]],
  ],
  'hutuo-bridge': [
    [2511,'浮桥争夺',[s(93,143,'成闵、董先、邵云所部'),j(119,117,'蒲速越'),unknown(158,94,'滹沱河浮桥','bridge')],[route('song',[89,144],[128,113],[158,94],[179,62])]],
    [2513,'真定易手',[s(186,42,'宋军抵真定'),unknown(158,94,'滹沱河浮桥','bridge')]],
  ],
  'huangshui-camp': [
    [2535,'流亡营地',[j(157,133,'金廷流亡营地','camp')]],
    [2537,'夜袭与溃散',[j(157,133,'南岸营地','camp'),unknown(94,57,'北岸来骑（身份有争议）','cavalry'),unknown(180,137,'营地失火','fire')]],
  ],
  'yuanjiang-siege': [
    [1485,'围攻沅江',[s(92,112,'宋军'),unknown(172,105,'沅江守寨','wall')]],
    [1486,'钟相出降',[s(110,129,'宋军营'),unknown(145,126,'钟相出降','person')]],
    [1488,'议平叛善后',[s(112,127,'张浚与岳飞','person')]],
  ],
};
export const archiveBattleScenes=Object.fromEntries(Object.entries(steps).map(([battlefield,rows])=>[
  battlefield,Object.fromEntries(rows.map(([id,phase,units,routes=[]])=>[id,{
    battlefield,phase,units,routes:routes.map(r=>r.points),routeSides:routes.map(r=>r.side),archiveMap:true,
  }])),
]));
