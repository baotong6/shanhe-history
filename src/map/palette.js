export const situationPalette={
  song:['宋','#ff7068'],jin:['金','#d49aff'],qi:['齐','#55d7c3'],xia:['西夏','#ffd447'],
  liao:['西辽','#53b9ff'],mongol:['蒙兀','#ff983d'],goryeo:['高丽','#8dd678'],
  rebel:['地方武装','#e7be75'],contested:['争夺','#f6df92'],
};

// Match the printed SVG legends on the local battlefield backdrops.
const localSides={song:'#285e89',jin:'#a23f30',qi:'#895069',neutral:'#a36b28'};
const xiaSides={song:'#dc5656',xia:'#a98635',liao:'#5285cc',jin:'#9b79ce',mongol:'#369575'};

export function deploymentColor(side,battlefield){
  if(battlefield?.startsWith('xia-'))return xiaSides[side]??xiaSides.xia;
  return localSides[side]??localSides.neutral;
}
