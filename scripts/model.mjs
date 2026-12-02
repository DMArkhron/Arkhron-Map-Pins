export const CATEGORIES = {
  capital: {label:"Capital",icon:"fa-crown",color:"#d9b96e"},
  city: {label:"Cidade",icon:"fa-city",color:"#d9dce5"},
  village: {label:"Vila",icon:"fa-house-chimney",color:"#8dbf84"},
  refuge: {label:"Refúgio",icon:"fa-campground",color:"#83c4b8"},
  ruin: {label:"Ruína",icon:"fa-landmark",color:"#b7aca0"},
  dungeon: {label:"Masmorra",icon:"fa-dungeon",color:"#d17c77"},
  danger: {label:"Perigo",icon:"fa-skull-crossbones",color:"#de6c6c"},
  quest: {label:"Missão",icon:"fa-scroll",color:"#e2bb74"},
  mystery: {label:"Mistério",icon:"fa-question",color:"#aa94df"},
  landmark: {label:"Ponto de interesse",icon:"fa-location-dot",color:"#87b0df"},
  route: {label:"Travessia / rota",icon:"fa-bridge",color:"#90bdc4"},
  shop: {label:"Comércio",icon:"fa-store",color:"#cf9f7c"}
};
export const NATIVE_DEFAULTS={capital:"Castle",city:"City",village:"Village",refuge:"House",ruin:"Ruins",dungeon:"Cave",danger:"Skull",quest:"Book",mystery:"Obelisk",landmark:"Statue",route:"Bridge",shop:"Hanging Sign"};
export const NATIVE_NAMES={Anchor:"Âncora",Barrel:"Barril",Book:"Livro",Bridge:"Ponte",Castle:"Castelo",Cave:"Caverna",Chest:"Baú",City:"Cidade",Coins:"Moedas",Fire:"Fogueira","Hanging Sign":"Placa",House:"Casa",Mountain:"Montanha","Oak Tree":"Árvore",Obelisk:"Obelisco",Pawprint:"Pegada",Ruins:"Ruínas",Skull:"Caveira",Statue:"Estátua",Sword:"Espada",Tankard:"Caneca",Temple:"Templo",Tower:"Torre",Trap:"Armadilha",Village:"Vila",Waterfall:"Cachoeira",Windmill:"Moinho"};
export const PALETTE=["#d9b96e","#e6e8ef","#8dbf84","#83c4b8","#b7aca0","#de6c6c","#aa94df","#87b0df","#cf9f7c","#e6a7c5"];
export function nativeIconKey(pin,icons){
  return Object.hasOwn(icons,pin.iconKey)?pin.iconKey:Object.hasOwn(icons,NATIVE_DEFAULTS[pin.category])?NATIVE_DEFAULTS[pin.category]:Object.keys(icons)[0]||"";
}
export function projectPoint(p,origin,xAxis,yAxis){
  return {x:origin.x+p.x*(xAxis.x-origin.x)+p.y*(yAxis.x-origin.x),y:origin.y+p.x*(xAxis.y-origin.y)+p.y*(yAxis.y-origin.y)};
}
export function canInteractPins(isGM,isTileLayer,isPlacing=false){
  return !!isGM&&!!isTileLayer&&!isPlacing;
}
export function placementPoint(point,mode,grid){
  if(mode==="center"&&grid&&!grid.isGridless&&typeof grid.getCenterPoint==="function"){
    const center=grid.getCenterPoint(point);
    if(Number.isFinite(center?.x)&&Number.isFinite(center?.y))return {x:center.x,y:center.y};
  }
  return {x:point.x,y:point.y};
}
const bounded=(v,min,max,fallback)=>Number.isFinite(Number(v))?Math.min(max,Math.max(min,Number(v))):fallback;
const clean=(v,n)=>String(v??"").trim().slice(0,n);
export function normalizePin(raw={}){
  const category=Object.hasOwn(CATEGORIES,raw.category)?raw.category:"landmark";
  return {
    id:clean(raw.id,80),name:clean(raw.name,120)||CATEGORIES[category].label,category,
    x:bounded(raw.x,-1000000,1000000,0),y:bounded(raw.y,-1000000,1000000,0),
    color:/^#[0-9a-f]{6}$/i.test(raw.color??"")?raw.color:CATEGORIES[category].color,
    description:clean(raw.description,4000),image:clean(raw.image,500),iconKey:clean(raw.iconKey,80),
    size:Math.round(bounded(raw.size,18,72,32)),label:raw.label!==false
  };
}
export function replacePin(pins,pin){const next=normalizePin(pin);return [...pins.filter(p=>p.id!==next.id),next];}
export function removePin(pins,id){return pins.filter(p=>p.id!==id);}
export function visiblePins(published,drafts,isGM,show=true){
  if(!show)return [];
  const result=published.map(p=>({...normalizePin(p),published:true}));
  if(isGM)result.push(...drafts.filter(p=>!published.some(q=>q.id===p.id)).map(p=>({...normalizePin(p),published:false})));
  return result;
}
