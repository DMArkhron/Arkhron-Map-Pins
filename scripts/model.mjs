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
const bounded=(v,min,max,fallback)=>Number.isFinite(Number(v))?Math.min(max,Math.max(min,Number(v))):fallback;
const clean=(v,n)=>String(v??"").trim().slice(0,n);
export function normalizePin(raw={}){
  const category=Object.hasOwn(CATEGORIES,raw.category)?raw.category:"landmark";
  return {
    id:clean(raw.id,80),name:clean(raw.name,120)||CATEGORIES[category].label,category,
    x:Math.round(bounded(raw.x,-1000000,1000000,0)),y:Math.round(bounded(raw.y,-1000000,1000000,0)),
    color:/^#[0-9a-f]{6}$/i.test(raw.color??"")?raw.color:CATEGORIES[category].color,
    description:clean(raw.description,4000),image:clean(raw.image,500),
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
