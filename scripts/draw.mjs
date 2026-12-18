const modern=()=>Number.parseInt(PIXI.VERSION,10)>=8;

export function drawBadge(g,r,color,alpha){
  if(modern())return g.circle(0,0,r).fill({color:0x161b22,alpha:.94}).stroke({width:2,color,alpha});
  g.lineStyle(2,color,alpha).beginFill(0x161b22,.94).drawCircle(0,0,r).endFill();
  return g;
}

export function drawLabelBox(g,x,y,w,h){
  if(modern())return g.roundRect(x,y,w,h,4).fill({color:0x11151b,alpha:.86});
  g.beginFill(0x11151b,.86).drawRoundedRect(x,y,w,h,4).endFill();
  return g;
}

export function drawCrosshair(g){
  if(modern())return g.circle(0,0,12).moveTo(-18,0).lineTo(18,0).moveTo(0,-18).lineTo(0,18).stroke({width:2,color:0xefd090,alpha:.95});
  g.lineStyle(2,0xefd090,.95).drawCircle(0,0,12).moveTo(-18,0).lineTo(18,0).moveTo(0,-18).lineTo(0,18);
  return g;
}

export function makeText(text,style){
  return modern()?new PIXI.Text({text,style}):new PIXI.Text(text,style);
}
