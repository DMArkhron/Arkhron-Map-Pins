import {CATEGORIES,NATIVE_DEFAULTS,NATIVE_NAMES,PALETTE,nativeIconKey,projectPoint,normalizePin,replacePin,removePin,visiblePins} from "./model.mjs";
const ID="arkhron-map-pins";
const {ApplicationV2,HandlebarsApplicationMixin,DialogV2}=foundry.applications.api;
const Base=HandlebarsApplicationMixin(ApplicationV2);
const gm=()=>game.user?.isGM;
const current=()=>canvas?.scene;
const setting=k=>game.settings.get(ID,k);
const keyFor=scene=>game.world.id+":"+scene.id;
const publicPins=scene=>scene?.getFlag(ID,"pins")??[];
const drafts=scene=>gm()&&scene?(setting("drafts")?.[keyFor(scene)]??[]):[];
const allPins=scene=>visiblePins(publicPins(scene),drafts(scene),gm(),true);
let overlay,manager,armed=null,frame=0,activePopup=null,lastProjection="";
const markers=new Map();
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const make=(tag,cls,text)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el;};
const icon=className=>make("i","fa-solid "+className);
const nativeIcons=()=>CONFIG.JournalEntry.noteIcons??{};
const nativePath=pin=>nativeIcons()[nativeIconKey(pin,nativeIcons())]??"";
function pinIcon(pin){const img=make("img","amp-native-icon");img.src=nativePath(pin);img.alt="";img.draggable=false;return img;}
function refresh(){buildOverlay();if(manager?.rendered)manager.render();}
async function writeDrafts(scene,list){const all=foundry.utils.deepClone(setting("drafts")??{});all[keyFor(scene)]=list;await game.settings.set(ID,"drafts",all);}
async function savePin(scene,pin,publish,wasPublished){
  if(!gm()||!scene)return;
  if(publish){
    await scene.setFlag(ID,"pins",replacePin(publicPins(scene),pin));
    if(drafts(scene).some(p=>p.id===pin.id))await writeDrafts(scene,removePin(drafts(scene),pin.id));
  }else{
    await writeDrafts(scene,replacePin(drafts(scene),pin));
    if(wasPublished)await scene.setFlag(ID,"pins",removePin(publicPins(scene),pin.id));
  }
  refresh();
}
async function deletePin(scene,p){
  if(!gm()||!await DialogV2.confirm({window:{title:"Excluir marcador?"},content:"<p>Excluir <strong>"+esc(p.name)+"</strong> do atlas?</p>"}))return;
  if(p.published)await scene.setFlag(ID,"pins",removePin(publicPins(scene),p.id));
  else await writeDrafts(scene,removePin(drafts(scene),p.id));refresh();
}
async function editPin(scene,p){
  if(!gm()||!scene)return;
  new PinEditor(scene,p).render({force:true});
}
class PinEditor extends Base{
  static DEFAULT_OPTIONS={window:{title:"Arkhron — Editar marco",resizable:true},position:{width:720,height:690},classes:["amp-editor-app"]};
  static PARTS={main:{template:"modules/"+ID+"/templates/editor.hbs"}};
  constructor(scene,p){super();this.scene=scene;this.original=p;this.pin=normalizePin(p);this.pin.iconKey=nativeIconKey(this.pin,nativeIcons());}
  async _prepareContext(){
    const p=this.pin;
    return {p,published:!!this.original.published,iconPath:nativePath(p),categories:Object.entries(CATEGORIES).map(([key,c])=>({key,...c,selected:key===p.category,src:nativePath({category:key})})),icons:Object.entries(nativeIcons()).map(([key,src])=>({key,src,label:NATIVE_NAMES[key]??key,selected:key===p.iconKey})),palette:PALETTE};
  }
  _onRender(context,options){
    super._onRender(context,options);
    const el=this.element,f=el.querySelector("form"),preview=el.querySelector("[data-preview]"),category=f.elements.category,iconKey=f.elements.iconKey,color=f.elements.color;
    const refreshPreview=()=>{
      const p={category:category.value,iconKey:iconKey.value};
      preview.style.setProperty("--amp-color",color.value);preview.style.setProperty("--amp-size",f.elements.size.value+"px");
      preview.querySelector("img").src=nativePath(p);preview.querySelector(".amp-preview-name").textContent=f.elements.name.value||CATEGORIES[p.category].label;
      preview.querySelector(".amp-preview-name").hidden=!f.elements.label.checked;
      el.querySelector("[data-size-value]").textContent=f.elements.size.value+" px";
      el.querySelector("[data-visibility-text]").textContent=f.elements.published.checked?"Visível aos jogadores":"Rascunho privado";
      for(const b of el.querySelectorAll("[data-icon]"))b.setAttribute("aria-pressed",String(b.dataset.icon===iconKey.value));
      for(const b of el.querySelectorAll("[data-category]"))b.setAttribute("aria-pressed",String(b.dataset.category===category.value));
      for(const b of el.querySelectorAll("[data-color]"))b.setAttribute("aria-pressed",String(b.dataset.color===color.value));
    };
    el.addEventListener("input",refreshPreview);el.addEventListener("change",refreshPreview);
    for(const b of el.querySelectorAll("[data-category]"))b.addEventListener("click",()=>{category.value=b.dataset.category;color.value=CATEGORIES[category.value].color;iconKey.value=nativeIconKey({category:category.value},nativeIcons());refreshPreview();});
    for(const b of el.querySelectorAll("[data-icon]"))b.addEventListener("click",()=>{iconKey.value=b.dataset.icon;refreshPreview();});
    for(const b of el.querySelectorAll("[data-color]"))b.addEventListener("click",()=>{color.value=b.dataset.color;refreshPreview();});
    el.querySelector("[data-browse]").addEventListener("click",()=>{const Picker=foundry.applications.apps.FilePicker;new Picker({type:"image",current:f.elements.image.value,callback:path=>{f.elements.image.value=path;}}).render({force:true});});
    el.querySelector("[data-cancel]").addEventListener("click",()=>this.close());
    f.addEventListener("submit",async e=>{e.preventDefault();if(!f.reportValidity()||!gm())return;const data=new FormData(f);const pin=normalizePin({...this.pin,...Object.fromEntries(data),label:f.elements.label.checked,id:this.original.id||foundry.utils.randomID()});await savePin(this.scene,pin,f.elements.published.checked,!!this.original.published);await this.close();});
    refreshPreview();
  }
}
function cancelPlacement(){armed=null;overlay?.classList.remove("amp-placing");overlay?.querySelector(".amp-placement-help")?.remove();}
function startPlacement(existing=null){
  if(!gm()||!current())return;
  if(!overlay)buildOverlay();if(!overlay)return;
  cancelPlacement();armed={sceneId:current().id,existing};overlay.classList.add("amp-placing");
  const help=make("div","amp-placement-help",existing?"Escolha a nova posição • Esc para cancelar":"Clique no mapa para criar um ponto • Esc para cancelar");overlay.append(help);
  manager?.close();
}
async function place(event){
  if(!armed||event.button!==0)return;
  event.preventDefault();event.stopPropagation();
  const mode=armed,scene=current();cancelPlacement();
  if(!scene||scene.id!==mode.sceneId)return;
  const pos=canvas.canvasCoordinatesFromClient({x:event.clientX,y:event.clientY});
  if(mode.existing){await savePin(scene,{...mode.existing,x:pos.x,y:pos.y},mode.existing.published,mode.existing.published);return;}
  await editPin(scene,{...pos,name:"",category:"village",published:false});
}
function closePopup(){activePopup?.remove();activePopup=null;}
function showPopup(pin,button){
  closePopup();const popup=make("section","amp-popup");const point=canvas.clientCoordinatesFromCanvas({x:pin.x,y:pin.y});const pos=button?.getBoundingClientRect()??{right:point.x,top:point.y};
  const heading=make("div","amp-popup-head");heading.append(pinIcon(pin),make("strong","",pin.name));const close=make("button","amp-close","×");close.type="button";close.addEventListener("click",closePopup);heading.append(close);popup.append(heading);
  popup.append(make("small","amp-popup-type",CATEGORIES[pin.category].label));
  if(pin.image&&!/^(?:javascript|data|file):/i.test(pin.image)){const img=make("img","amp-popup-image");img.src=pin.image;img.alt=pin.name;img.addEventListener("error",()=>img.remove());popup.append(img);}
  if(pin.description)popup.append(make("p","amp-popup-description",pin.description));
  if(gm()){
    const edit=make("button","amp-popup-edit","Editar marcador");edit.type="button";edit.addEventListener("click",()=>{closePopup();editPin(current(),pin);});popup.append(edit);
  }
  document.body.append(popup);activePopup=popup;
  const w=popup.offsetWidth,h=popup.offsetHeight;
  popup.style.left=Math.max(6,Math.min(innerWidth-w-6,pos.right+10))+"px";popup.style.top=Math.max(6,Math.min(innerHeight-h-6,pos.top))+"px";
}
function schedulePositions(){
  if(frame)return;
  frame=requestAnimationFrame(()=>{frame=0;if(!overlay)return;positionMarkers();schedulePositions();});
}
function positionMarkers(){
  if(!overlay||!canvas?.ready||!markers.size)return;
  // Dragging and animated pan may change the camera between canvasPan hooks.
  // Sample its live affine transform every frame, including during drag/zoom.
  const origin=canvas.clientCoordinatesFromCanvas({x:0,y:0}),xAxis=canvas.clientCoordinatesFromCanvas({x:1,y:0}),yAxis=canvas.clientCoordinatesFromCanvas({x:0,y:1});
  const signature=[origin.x,origin.y,xAxis.x,xAxis.y,yAxis.x,yAxis.y,innerWidth,innerHeight].join(",");
  if(signature===lastProjection)return;
  lastProjection=signature;closePopup();
  for(const {button,pin} of markers.values()){
    const p=projectPoint(pin,origin,xAxis,yAxis);
    button.style.left=p.x+"px";button.style.top=p.y+"px";
    button.hidden=p.x<0||p.y<0||p.x>innerWidth||p.y>innerHeight;
  }
}
function destroyOverlay(){cancelPlacement();closePopup();overlay?.remove();overlay=null;markers.clear();if(frame)cancelAnimationFrame(frame);frame=0;lastProjection="";}
function buildOverlay(){
  if(!canvas?.ready||!current()){destroyOverlay();return;}
  closePopup();
  const oldArmed=armed;
  overlay?.remove();markers.clear();lastProjection="";
  overlay=make("div","amp-overlay");overlay.id="arkhron-map-pins-overlay";document.body.append(overlay);
  overlay.addEventListener("pointerdown",event=>{if(armed)event.stopPropagation();},true);
  overlay.addEventListener("click",place,true);
  for(const pin of visiblePins(publicPins(current()),drafts(current()),gm(),setting("showPins"))){
    const button=make("button","amp-marker"+(pin.published?"":" amp-draft"));button.type="button";button.setAttribute("aria-label",pin.name);button.style.setProperty("--amp-color",pin.color);button.style.setProperty("--amp-size",pin.size+"px");
    const badge=make("span","amp-badge");badge.append(pinIcon(pin));button.append(badge);
    if(pin.label&&setting("showLabels"))button.append(make("span","amp-label",pin.name));
    button.addEventListener("pointerdown",e=>{if(!armed)e.stopPropagation();});
    button.addEventListener("click",e=>{if(armed)return;e.stopPropagation();showPopup(pin,button);});
    button.addEventListener("contextmenu",e=>{if(!gm()||armed)return;e.preventDefault();e.stopPropagation();editPin(current(),pin);});
    overlay.append(button);markers.set(pin.id,{button,pin});
  }
  if(oldArmed&&oldArmed.sceneId===current().id){armed=oldArmed;overlay.classList.add("amp-placing");overlay.append(make("div","amp-placement-help","Clique no mapa • Esc para cancelar"));}
  else armed=null;
  positionMarkers();schedulePositions();
}
class Atlas extends Base {
  static DEFAULT_OPTIONS={id:"arkhron-atlas-manager",window:{title:"Arkhron — Atlas",resizable:true},position:{width:670,height:580},classes:["amp-app"]};
  static PARTS={main:{template:"modules/"+ID+"/templates/atlas.hbs"}};
  async _prepareContext(){
    const scene=current(),pins=scene?allPins(scene):[];
    return {scene:scene?.name??"—",gm:gm(),show:setting("showPins"),labels:setting("showLabels"),count:pins.length,publishedCount:pins.filter(p=>p.published).length,draftCount:pins.filter(p=>!p.published).length,categories:Object.entries(CATEGORIES).map(([key,c])=>({key,label:c.label})),pins:pins.map(p=>({...p,iconPath:nativePath(p),categoryName:CATEGORIES[p.category].label}))};
  }
  _onRender(context,options){
    super._onRender(context,options);
    const el=this.element;
    el.querySelector("[data-new]")?.addEventListener("click",()=>startPlacement());
    el.querySelector("[data-show]")?.addEventListener("change",e=>game.settings.set(ID,"showPins",e.target.checked));
    el.querySelector("[data-labels]")?.addEventListener("change",e=>game.settings.set(ID,"showLabels",e.target.checked));
    const search=el.querySelector("[data-search]");search.value=this.term??"";
    const cat=el.querySelector("[data-filter-category]"),vis=el.querySelector("[data-filter-visibility]");cat.value=this.categoryFilter??"";if(vis)vis.value=this.visibilityFilter??"";
    const filter=()=>{this.term=search.value;this.categoryFilter=cat.value;this.visibilityFilter=vis?.value??"";const q=this.term.trim().toLocaleLowerCase();for(const row of el.querySelectorAll("[data-pin]"))row.hidden=!row.dataset.search.toLocaleLowerCase().includes(q)||(cat.value&&row.dataset.category!==cat.value)||(vis?.value&&row.dataset.visibility!==vis.value);};
    search.addEventListener("input",filter);cat.addEventListener("change",filter);vis?.addEventListener("change",filter);filter();
    for(const b of el.querySelectorAll("[data-action]"))b.addEventListener("click",async()=>{
      const scene=current(),pin=allPins(scene).find(p=>p.id===b.closest("[data-pin]")?.dataset.pin);if(!pin)return;
      const action=b.dataset.action;
      if(action==="focus"){await canvas.animatePan({x:pin.x,y:pin.y});positionMarkers();showPopup(pin,markers.get(pin.id)?.button);return;}
      if(!gm())return;
      if(action==="edit")await editPin(scene,pin);
      if(action==="move")startPlacement(pin);
      if(action==="visibility")await savePin(scene,pin,!pin.published,pin.published);
      if(action==="delete")await deletePin(scene,pin);
    });
  }
}
function openAtlas(){manager??=new Atlas();manager.render({force:true});}
Hooks.once("init",()=>{
  game.settings.register(ID,"showPins",{name:"Mostrar marcadores",hint:"Exibe os marcadores do atlas em todas as ferramentas da cena.",scope:"client",config:true,type:Boolean,default:true,onChange:refresh});
  game.settings.register(ID,"showLabels",{name:"Mostrar nomes",hint:"Exibe os nomes dos pontos no mapa.",scope:"client",config:true,type:Boolean,default:true,onChange:refresh});
  game.settings.register(ID,"drafts",{scope:"client",config:false,type:Object,default:{},onChange:refresh});
  game.keybindings.register(ID,"atlas",{name:"Abrir Atlas",editable:[{key:"KeyM",modifiers:["Alt"]}],onDown:()=>{openAtlas();return true;}});
  document.addEventListener("keydown",e=>{if(e.key==="Escape"&&armed){e.preventDefault();cancelPlacement();}});
  window.addEventListener("resize",schedulePositions);
});
Hooks.on("getSceneControlButtons",controls=>{
  if(!controls.tokens?.tools)return;
  const t=controls.tokens.tools;t["arkhron-atlas"]={name:"arkhron-atlas",title:"Arkhron — Atlas",icon:"fa-solid fa-map-location-dot",order:Object.keys(t).length,button:true,visible:true,onChange:openAtlas};
});
Hooks.on("canvasReady",refresh);
Hooks.on("canvasPan",()=>{closePopup();schedulePositions();});
Hooks.on("canvasTearDown",destroyOverlay);
Hooks.on("updateScene",scene=>{if(scene.id===current()?.id)refresh();});
Hooks.once("ready",()=>{game.modules.get(ID).api={openAtlas};if(canvas?.ready)refresh();});
