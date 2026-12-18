// Strategic and regional maps use existing place anchors. Each stop cites
// a plotted scene's event number; blank stops are milestones without a route.
const song = '宋军';
const jin = '金军';
const qi = '齐军';
export const archiveRoutes = {
  'huai-overview': [
    ['守淮与立足', [['063','xiacai',song],['145','xiacai'],['146','xiacai']]],
    ['金军北撤', [['167','mengcheng',jin],['169','xuzhou',jin],['170','yanzhou',jin],['172','jinan',jin]]],
  ],
  'plains-overview': [
    ['蔡州与关河争夺', [['229','cai-ruyang',jin],['245','shanzhou']]],
    ['南阳防御', [['558','nanyang'],['713','nanyang']]],
    ['中原反击', [['771','yingchang'],['835','sishui'],['839','mangshan'],['846','huazhou'],['863','heyin']]],
  ],
  'yellow-overview': [
    ['东平争夺', [['1060','pingyin'],['1081','wushan-market',qi],['1093','pingyin',song]]],
    ['小吴埽水战', [['1184','puyang-oldlevee',song],['1192','puyang-harbor',song]]],
    ['京东反击', [['1667','zichuan-east',song],['1681','zichuan',song],['1689','jinan']]],
  ],
  'guanxi-overview': [
    ['陕北与坊州', [['1249','yanfu-front',jin],['1250','diaoyin-pass',jin],['1251','kaolao'],['1290','fangzhou'],['1309','changan']]],
    ['尧山战事回叙', [['1346','beiluo-camp',jin],['1356','jinlishan-camp',jin],['1384','yaoshan'],['1392','fangzhou']]],
    ['关西议战', [['1836','changling-zhou']]],
  ],
  'pacification-overview': [
    ['江宁', [['885','jiangnan-mutiny',song],['934','jiangning-city',song],['935','jiangning-niutou',song]]],
    ['洞庭', [['1426','jiangling','洞庭宋军'],['1430','huarong','洞庭宋军'],['1486','yuanjiang','洞庭宋军']]],
    ['江西', [['1617','xingguo-redhill','江西宋军'],['1625','xingguo-gushidong','江西宋军']]],
    ['虔州南部', [['2292','qianzhou']]],
  ],
  'huai-front': [
    ['下蔡与八公山', [['063','xiacai'],['077','xiacai'],['096','xiacai'],['133','xiacai']]],
    ['东寨获胜与北撤', [['145','xiacai'],['146','xiacai'],['167','mengcheng',jin],['169','xuzhou',jin]]],
  ],
  'liangshan-raid': [['缩头滩交战', [['121','liangshan'],['122','liangshan'],['124','liangshan']]]],
  'cai-defense': [['汝阳对峙', [['229','cai-ruyang'],['232','cai-ruyang'],['239','cai-ruyang']]]],
  'nanyang-defense': [
    ['围城', [['558','nanyang-citygate-unknown',jin],['580','nanyang-north-inner-moat',jin],['608','nanyang-north-passages']]],
    ['出城与争夺东寨', [['636','nanyang-south-contact',song],['713','nanyang-north-wall'],['726','nanyang-east-camp']]],
  ],
  'central-counterattack': [
    ['长社', [['742','jin-hq'],['771','jin-hq']]],
    ['五河', [['817','wuyang-li-north',song],['824','ru-reserve',song]]],
    ['洛阳合围', [['835','sishui',song],['839','mangshan',song],['840','changquan-ferry',jin]]],
  ],
  'shanzhou-defense': [
    ['陕州与安邑', [['245','shanzhou',song],['354','anyi',song],['356','wenxi',song],['495','jiezhou']]],
    ['黄河防线', [['842','zhongtiaoshan',jin],['843','luoyang']]],
  ],
  'dongping-defense': [
    ['平阴与北新桥', [['1060','pingyin'],['1067','wushan-market',qi],['1075','wushan-camp']]],
    ['平阴外围交战', [['1081','wushan-market',qi],['1093','pingyin-plain',song],['1104','pingyin-yue-camp',qi]]],
  ],
  'xiaowusao-defense': [['小吴埽', [['1184','puyang-oldlevee',song],['1186','puyang-harbor',song],['1188','puyang-eastlevee',song],['1192','puyang-harbor']]]],
  'yanfu-fighting': [
    ['鄜州与保安军', [['1249','yanfu-front',jin],['1250','diaoyin-pass',jin],['1251','kaolao']]],
    ['宋军应对', [['1252','fangzhou',song],['1256','qingzhou-shaan',song]]],
  ],
  'fangzhou-fighting': [['北洛水与桥山', [['1290','fangzhou-slope',jin],['1293','beiluo-camp',jin],['1298','fangzhou-huagou',jin],['1309','changan-office']]]],
  'yaoshan-battle': [
    ['尧山与金粟山列阵', [['1338','yaoshan',song],['1356','jinlishan-camp',jin],['1363','yaoshan-marsh',song]]],
    ['决战与收复', [['1384','yaoshan-gate',song],['1392','fangzhou']]],
  ],
  'daming-campaign': [
    ['两城之间', [['2404','v5-daming-city',song],['2415','v5-daming-city'],['2422','v5-yuancheng']]],
    ['冰河与破城', [['2441','daming'],['2445','daming'],['2486','v5-yuancheng',song]]],
  ],
  'hedong-campaign': [
    ['蒲津、河东城与汾水', [['2345','v5-hezhong-pujin-east',song],['2358','v5-xileng'],['2389','v5-hedong-city'],['2395','v5-quwo',song],['2451','linfen']]],
    ['围攻太原', [['2463','taiyuan',song],['2484','taiyuan'],['2485','taiyuan']]],
  ],
  'huolu-campaign': [
    ['出井陉', [['2495','v6-shouyang'],['2497','v6-jingxing']]],
    ['获鹿决战', [['2500','v6-huolu'],['2508','v6-huolu'],['2511','v6-huolu'],['2513','zhending']]],
  ],
  'yanjing-campaign': [
    ['接管燕京与出塞', [['2532','yanjing'],['2533','yanjing']]],
    ['流亡与战后议约', [['2537','v6-huangshui'],['2542','v6-juhua']]],
  ],
  'jiangning-campaign': [['渡江至牛头山', [['885','jiangnan-mutiny',song],['932','jiangning-shibu',song],['933','jiangning-zhongshan',song],['934','jiangning-city',song],['935','jiangning-niutou',song]]]],
  'dongting-campaign': [
    ['从江陵进入湖区', [['1426','jiangling',song],['1430','huarong',song]]],
    ['围沅江', [['1486','yuanjiang',song],['1487','yuanjiang'],['1488','yuanjiang']]],
  ],
  'ganzhou-south': [['已载行动范围', [['2292','qianzhou']]]],
  'jiangxi-campaign': [['兴国平叛', [['1617','xingguo-redhill'],['1622','xingguo-west',song],['1623','xingguo-ferry'],['1625','xingguo-gushidong',song]]]],
  'zichuan-campaign': [
    ['城东接战', [['1667','zichuan-east',song],['1673','zichuan-north'],['1677','zichuan-south',song]]],
    ['淄川归降', [['1681','zichuan',song],['1683','zichuan']]],
  ],
};

// These points locate a named narrative region, never a fort, ford or unit.
const regionalAnchors = {
  'v6-shouyang':[37.89,113.18,'寿阳一带'],
  'v6-jingxing':[38.03,114.13,'井陉一带'],
  'v6-huolu':[38.08,114.05,'获鹿一带'],
  'v6-huangshui':[43.5,119.1,'潢水流域（营址未详）'],
  'v6-juhua':[40.48,120.81,'菊花岛'],
  'v6-posu':[40.11,124.4,'鸭绿江下游一带'],
  'v6-huanglongfu':[44.4,125.18,'黄龙府一带'],
  'v6-hutuo-bridge':[38.1,114.56,'滹沱河浮桥区域'],
  'v5-tieling':[35.36,111.22,'铁岭关通道（约）'],
  'v5-huishui-jin-camp':[35.56,111.45,'浍水营区（约）'],
  'v5-xileng':[35.43,111.77,'西冷山口方向（约）'],
  'v5-quwo':[35.63,111.47,'曲沃一带'],
  'v5-daming-south-crossing':[36.21,115.18,'大名南面渡河区'],
  'v5-yuancheng-north':[36.35,115.16,'元城北侧围垒区'],
  'v5-daming-west-front':[36.28,115.07,'大名府西线'],
  'v5-daming-east-front':[36.29,115.28,'大名府东线'],
};
const trackSide = label=>label===jin?'jin':label===qi?'qi':'song';
const color = {song:'#FF5555',jin:'#D39AFF',qi:'#66DDC5'};

export function resolveArchivePlace(place, places) {
  if(!place)return null;
  const id=place.startsWith('shaosong-')?place:'shaosong-'+place;
  const fixed=regionalAnchors[id.slice(9)];
  const source=places.get(id);
  if(!source)return null;
  if(fixed)return {id,point:fixed.slice(0,2),label:fixed[2]};
  if(source.anchor)return {id,point:[source.anchor.lat,source.anchor.lon],label:source.ancientName};
  const parent=places.get(source.parentPlaceId);
  if(parent?.anchor)return {id,point:[parent.anchor.lat,parent.anchor.lon],label:source.ancientName+'一带'};
  return null;
}

export function compileArchiveMap(key,name,phases,places) {
  const geoNodes=new Map(), tracks=new Map(), scenes={};
  for(const [phase,stops] of phases){
    for(const [event,place,label] of stops){
      const node=resolveArchivePlace(place,places);
      scenes[Number(event)]={battlefield:key,phase,archiveMap:true,focus:node};
      if(!node)continue;
      const {id,point}=node;
      geoNodes.set(id,node);
      if(!label)continue;
      if(!tracks.has(label))tracks.set(label,{label,side:trackSide(label),color:color[trackSide(label)],stops:[]});
      tracks.get(label).stops.push({event:Number(event),point});
    }
  }
  const nodes=[...geoNodes.values()];
  if(!nodes.length)return null;
  const [ys,xs]=[0,1].map(axis=>nodes.map(node=>node.point[axis]));
  const margin=coords=>Math.max(.055,(Math.max(...coords)-Math.min(...coords))*.12);
  return {scenes,frame:{
    name, geographic:true, war:true, archiveMap:true, overview:key.endsWith('-overview'), places:[...geoNodes.keys()], geoNodes:nodes,
    tracks:[...tracks.values()], legend:[...new Set([...tracks.values()].map(track=>track.side))]
      .map(side=>[({song:'宋',jin:'金',qi:'齐'})[side],color[side]]),
    bounds:[[Math.min(...ys)-margin(ys),Math.min(...xs)-margin(xs)],[Math.max(...ys)+margin(ys),Math.max(...xs)+margin(xs)]],
  }};
}
