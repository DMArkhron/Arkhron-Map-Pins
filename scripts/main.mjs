import {drawBadge,drawLabelBox,drawCrosshair,makeText} from "./draw.mjs";
import {CATEGORIES,NATIVE_NAMES,PALETTE,nativeIconKey,normalizePin,replacePin,removePin,visiblePins,canInteractPins,placementPoint,safeImageUrl,scenePinsChanged,mergeDraftBackup,pinClickPermissions} from "./model.mjs";
import {LANGUAGES,translate} from "./i18n.mjs";
const ID="arkhron-map-pins";
const tr=key=>translate(key,game.settings.get(ID,"language"));
const {ApplicationV2,HandlebarsApplicationMixin,DialogV2}=foundry.applications.api;
const Base=HandlebarsApplicationMixin(ApplicationV2);
const gm=()=>game.user?.isGM;
const current=()=>globalThis.canvas?.scene;
const setting=k=>game.settings.get(ID,k);
const keyFor=scene=>game.world.id+":"+scene.id;
const publicPins=scene=>scene?.getFlag(ID,"pins")??[];
const drafts=scene=>gm()&&scene?(setting("drafts")?.[keyFor(scene)]??[]):[];
const allPins=scene=>visiblePins(publicPins(scene),drafts(scene),gm(),true);
let overlay,manager,armed=null,activePopup=null,pinLayer=null,scaleTicker=null,lastScale=0,placementPreview=null;
const markers=new Map();
const doubleClickMs=350;
let pendingClick=null;
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const make=(tag,cls,text)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el;};
const icon=className=>make("i","fa-solid "+className);
const nativeIcons=()=>globalThis.CONFIG?.JournalEntry?.noteIcons??{};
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
  if(!gm()||!scene||!p.id||!await DialogV2.confirm({window:{title:tr("Excluir marcador?")},content:"<p>"+esc(tr("Excluir {name} do atlas? Esta ação remove o marco da cena.").replace("{name}",p.name))+"</p>"}))return false;
  if(p.published)await scene.setFlag(ID,"pins",removePin(publicPins(scene),p.id));
  else await writeDrafts(scene,removePin(drafts(scene),p.id));refresh();return true;
}
async function editPin(scene,p){
  if(!gm()||!scene)return;
  new PinEditor(scene,p).render({force:true});
}
class PinEditor extends Base{
  get title(){return tr("Arkhron — Editar marco");}
  static DEFAULT_OPTIONS={window:{title:"Arkhron — Editar marco",resizable:true},position:{width:720,height:690},classes:["amp-editor-app"]};
  static PARTS={main:{template:"modules/"+ID+"/templates/editor.hbs"}};
  constructor(scene,p){super();this.scene=scene;this.original=p;this.pin=normalizePin({...p,...(!p.id&&!p.name?{name:tr(CATEGORIES[p.category]?.label??"Ponto de interesse")}: {})});this.pin.iconKey=nativeIconKey(this.pin,nativeIcons());}
  async _prepareContext(){
    const p=this.pin;
    return {p,existing:!!this.original.id,published:!!this.original.published,iconPath:nativePath(p),categories:Object.entries(CATEGORIES).map(([key,c])=>({key,...c,label:tr(c.label),selected:key===p.category,src:nativePath({category:key})})),icons:Object.entries(nativeIcons()).map(([key,src])=>({key,src,label:tr(NATIVE_NAMES[key]??key),selected:key===p.iconKey})),palette:PALETTE};
  }
  _onRender(context,options){
    super._onRender(context,options);
    const el=this.element,f=el.querySelector("form"),preview=el.querySelector("[data-preview]"),category=f.elements.category,iconKey=f.elements.iconKey,color=f.elements.color;
    const refreshPreview=()=>{
      const p={category:category.value,iconKey:iconKey.value};
      preview.style.setProperty("--amp-color",color.value);preview.style.setProperty("--amp-size",f.elements.size.value+"px");
      preview.querySelector("img").src=nativePath(p);preview.querySelector(".amp-preview-name").textContent=f.elements.name.value||tr(CATEGORIES[p.category].label);
      preview.querySelector(".amp-preview-name").hidden=!f.elements.label.checked;
      el.querySelector("[data-size-value]").textContent=f.elements.size.value+" px";
      el.querySelector("[data-visibility-text]").textContent=f.elements.published.checked?tr("Visível aos jogadores"):tr("Rascunho privado");
      for(const b of el.querySelectorAll("[data-icon]"))b.setAttribute("aria-pressed",String(b.dataset.icon===iconKey.value));
      for(const b of el.querySelectorAll("[data-category]"))b.setAttribute("aria-pressed",String(b.dataset.category===category.value));
      for(const b of el.querySelectorAll("[data-color]"))b.setAttribute("aria-pressed",String(b.dataset.color===color.value));
    };
    el.addEventListener("input",refreshPreview);el.addEventListener("change",refreshPreview);
    for(const b of el.querySelectorAll("[data-category]"))b.addEventListener("click",()=>{category.value=b.dataset.category;color.value=CATEGORIES[category.value].color;iconKey.value=nativeIconKey({category:category.value},nativeIcons());refreshPreview();});
    for(const b of el.querySelectorAll("[data-icon]"))b.addEventListener("click",()=>{iconKey.value=b.dataset.icon;refreshPreview();});
    for(const b of el.querySelectorAll("[data-color]"))b.addEventListener("click",()=>{color.value=b.dataset.color;refreshPreview();});
    el.querySelector("[data-browse]").addEventListener("click",()=>{const FilePicker=foundry.applications.apps.FilePicker;const Picker=FilePicker.implementation??FilePicker;new Picker({type:"image",current:f.elements.image.value,callback:path=>{f.elements.image.value=path;}}).render({force:true});});
    el.querySelector("[data-cancel]").addEventListener("click",()=>this.close());
    el.querySelector("[data-move]")?.addEventListener("click",async()=>{if(current()?.id!==this.scene.id)return;await this.close();startPlacement(this.original);});
    el.querySelector("[data-delete]")?.addEventListener("click",async()=>{if(await deletePin(this.scene,this.original))await this.close();});
    f.addEventListener("submit",async e=>{e.preventDefault();if(!f.reportValidity()||!gm())return;const data=new FormData(f);const pin=normalizePin({...this.pin,...Object.fromEntries(data),label:f.elements.label.checked,id:this.original.id||foundry.utils.randomID()});await savePin(this.scene,pin,f.elements.published.checked,!!this.original.published);await this.close();});
    refreshPreview();
  }
}
const tilesActive=()=>!!globalThis.canvas?.tiles&&canvas.activeLayer===canvas.tiles;
function clickPermissions(pin){
  const controls=globalThis.ui?.controls;
  const control=controls?.control?.name??controls?.activeControl;
  return pinClickPermissions(pin,gm(),control,!!armed);
}
function syncInteraction(){
  if(!pinLayer)return;
  const enabled=!armed;
  pinLayer.eventMode=enabled?"passive":"none";
  pinLayer.interactiveChildren=enabled;
}
function clearPendingClick(){
  if(pendingClick)clearTimeout(pendingClick.timer);
  pendingClick=null;
}
function clearPlacementPreview(){if(placementPreview){placementPreview.parent?.removeChild(placementPreview);if(!placementPreview.destroyed)placementPreview.destroy();placementPreview=null;}}
function cancelPlacement(){armed=null;clearPlacementPreview();overlay?.classList.remove("amp-placing");overlay?.querySelector(".amp-placement-help")?.remove();syncInteraction();}
function pointFromEvent(event){
  const point=new PIXI.Point(),events=canvas.app.renderer.events;
  if(events?.mapPositionToPoint)events.mapPositionToPoint(point,event.clientX,event.clientY);
  const raw=events?.mapPositionToPoint?canvas.stage.toLocal(point):canvas.canvasCoordinatesFromClient({x:event.clientX,y:event.clientY});
  return placementPoint(raw,armed?.mode??setting("placementMode"),canvas.grid);
}
function previewPlacement(event){
  if(!armed||!pinLayer||event.target.closest?.(".amp-placement-help"))return;
  if(!placementPreview){
    placementPreview=drawCrosshair(new PIXI.Graphics());placementPreview.eventMode="none";
    pinLayer.addChild(placementPreview);
  }
  const pos=pointFromEvent(event);placementPreview.position.set(pos.x,pos.y);placementPreview.scale.set(1/(Math.abs(canvas.stage.scale.x)||1));
}
function renderPlacementToolbar(){
  const help=make("div","amp-placement-help");
  help.append(make("strong","",armed.existing?tr("Mover marco"):tr("Novo marco")));
  const options=make("div","amp-placement-options");
  const gridless=!canvas.grid||canvas.grid.isGridless;
  for(const [mode,label,cls] of [["center",tr("Centro da grade"),"fa-crosshairs"],["free",tr("Livre"),"fa-location-dot"]]){
    const b=make("button","");b.type="button";b.append(icon(cls),document.createTextNode(" "+label));b.dataset.mode=mode;
    b.disabled=mode==="center"&&gridless;
    b.setAttribute("aria-pressed",String(armed.mode===mode));
    b.addEventListener("click",()=>{if(!armed)return;armed.mode=mode;setting("placementMode")!==mode&&game.settings.set(ID,"placementMode",mode);clearPlacementPreview();for(const x of options.querySelectorAll("[data-mode]"))x.setAttribute("aria-pressed",String(x.dataset.mode===mode));});
    options.append(b);
  }
  const cancel=make("button","",tr("Cancelar"));cancel.type="button";cancel.addEventListener("click",cancelPlacement);options.append(cancel);help.append(options,make("small","",gridless?tr("Cena sem grade: posicionamento livre. Esc cancela."):tr("Clique na posição desejada • Esc para cancelar")));
  overlay.append(help);
}
async function startPlacement(existing=null){
  const scene=current();
  if(!gm()||!scene)return;
  if(!tilesActive()){
    try{
      const tiles=canvas.tiles;
      const controls=globalThis.ui?.controls;
      if(tiles&&controls?.activate)await controls.activate({control:tiles.constructor.layerOptions.name});
      if(current()?.id!==scene.id)return;
      if(!tilesActive())await tiles?.activate();
    }catch(error){
      console.error(ID,error);
      ui.notifications.error(tr("Selecione a camada de Tiles para posicionar os marcos."));
      return;
    }
  }
  if(current()?.id!==scene.id)return;
  if(!tilesActive()){ui.notifications.warn(tr("Selecione a camada de Tiles para posicionar os marcos."));return;}
  if(!overlay)buildOverlay();if(!overlay)return;
  cancelPlacement();closePopup();armed={sceneId:current().id,existing,mode:canvas.grid?.isGridless?"free":setting("placementMode")};overlay.classList.add("amp-placing");syncInteraction();
  renderPlacementToolbar();
  manager?.close();
}
async function place(event){
  if(!armed||event.button!==0||!tilesActive()||event.target.closest?.(".amp-placement-help"))return;
  event.preventDefault();event.stopPropagation();
  const mode=armed,scene=current(),pos=pointFromEvent(event);cancelPlacement();
  if(!scene||scene.id!==mode.sceneId)return;
  if(mode.existing){await savePin(scene,{...mode.existing,x:pos.x,y:pos.y},mode.existing.published,mode.existing.published);return;}
  await editPin(scene,{...pos,name:"",category:"village",published:false});
}
function closePopup(){activePopup?.remove();activePopup=null;}
function showNotes(pin){
  if(!pin.published||!pin.description?.trim())return;
  closePopup();
  new DialogV2({
    window:{title:pin.name},
    content:'<p class="amp-pin-notes">'+esc(pin.description)+'</p>',
    buttons:[{action:"close",label:game.i18n.localize("Close"),default:true}]
  }).render({force:true});
}

function handlePinClick(pin,event){
  const permission=clickPermissions(pin);
  if(event.button!==0||(!permission.view&&!permission.edit))return;
  event.stopPropagation();
  const scene=current();
  if(!scene)return;
  if(permission.edit&&event.shiftKey){clearPendingClick();startPlacement(pin);return;}
  if(!permission.edit||event.pointerType==="touch"){
    clearPendingClick();
    if(permission.view)showNotes(pin);
    return;
  }
  if(pendingClick?.id===pin.id&&pendingClick.sceneId===scene.id){
    clearPendingClick();
    closePopup();
    void editPin(scene,pin);
    return;
  }
  const previous=pendingClick;
  clearPendingClick();
  previous?.show();
  const show=()=>{
    if(current()?.id===scene.id&&clickPermissions(pin).view)showNotes(pin);
  };
  pendingClick={id:pin.id,sceneId:scene.id,show,timer:setTimeout(()=>{
    pendingClick=null;
    show();
  },doubleClickMs)};
}
function showPopup(pin,event){
  closePopup();const popup=make("section","amp-popup");const point=event?.nativeEvent?{x:event.nativeEvent.clientX,y:event.nativeEvent.clientY}:canvas.clientCoordinatesFromCanvas({x:pin.x,y:pin.y});const pos={right:point.x,top:point.y};
  const heading=make("div","amp-popup-head");heading.append(pinIcon(pin),make("strong","",pin.name));const close=make("button","amp-close","×");close.type="button";close.addEventListener("click",closePopup);heading.append(close);popup.append(heading);
  popup.append(make("small","amp-popup-type",tr(CATEGORIES[pin.category].label)));
  const imageSrc=safeImageUrl(pin.image);if(imageSrc){const img=make("img","amp-popup-image");img.src=imageSrc;img.alt=pin.name;img.addEventListener("error",()=>img.remove());popup.append(img);}
  if(pin.description)popup.append(make("p","amp-popup-description",pin.description));
  if(gm()){
    const actions=make("div","amp-popup-actions");
    for(const [label,cls,action] of [[tr("Editar"),"fa-pen",()=>editPin(current(),pin)],[tr("Mover"),"fa-arrows-up-down-left-right",()=>startPlacement(pin)],[tr("Excluir"),"fa-trash",()=>deletePin(current(),pin)]]){
      const b=make("button",cls==="fa-trash"?"amp-danger":"");b.type="button";b.append(icon(cls),document.createTextNode(" "+label));b.addEventListener("click",()=>{closePopup();action();});actions.append(b);
    }
    popup.append(actions);
  }
  document.body.append(popup);activePopup=popup;
  const w=popup.offsetWidth,h=popup.offsetHeight;
  popup.style.left=Math.max(6,Math.min(innerWidth-w-6,pos.right+10))+"px";popup.style.top=Math.max(6,Math.min(innerHeight-h-6,pos.top))+"px";
}
// Marker positions are native scene coordinates, never re-projected into DOM pixels.
// Only the visual scale is adjusted so labels remain legible across zoom levels.
function updateScale(){
  if(!pinLayer||!globalThis.canvas?.ready)return;
  const zoom=Math.abs(canvas.stage.scale.x)||1;if(zoom===lastScale)return;
  lastScale=zoom;for(const {node} of markers.values())node.scale.set(1/zoom);
}
function destroyLayer(){
  clearPendingClick();
  clearPlacementPreview();
  if(scaleTicker){scaleTicker.remove(updateScale);scaleTicker=null;}
  if(pinLayer){pinLayer.parent?.removeChild(pinLayer);if(!pinLayer.destroyed)pinLayer.destroy({children:true});pinLayer=null;}
  markers.clear();lastScale=0;
}
function createMarker(pin,layer){
  const node=new PIXI.Container();node.position.set(pin.x,pin.y);node.eventMode="static";node.cursor="pointer";
  const r=pin.size/2,color=parseInt(pin.color.slice(1),16);
  const badge=drawBadge(new PIXI.Graphics(),r,color,pin.published?1:.65);node.addChild(badge);
  node.hitArea=new PIXI.Circle(0,0,r+3);
  if(pin.label&&setting("showLabels")){
    const text=makeText(pin.name,{fontFamily:"Arial",fontSize:12,fontWeight:"bold",fill:0xffffff,align:"center",wordWrap:true,wordWrapWidth:180});text.anchor.set(.5,0);text.position.set(0,r+6);
    const label=drawLabelBox(new PIXI.Graphics(),-text.width/2-5,r+3,text.width+10,text.height+6);node.addChild(label,text);
    node.hitArea=new PIXI.Rectangle(Math.min(-r,-text.width/2-5),-r,Math.max(r*2,text.width+10),r*2+text.height+10);
  }
  node.alpha=pin.published?1:.75;
  node.on("pointerdown",e=>{
    const permission=clickPermissions(pin);
    if(e.button===0&&(permission.view||permission.edit))e.stopPropagation();
  });
  node.on("pointertap",e=>handlePinClick(pin,e));
  node.on("rightclick",e=>{if(!canInteractPins(gm(),tilesActive(),!!armed))return;e.stopPropagation();showPopup(pin,e);});
  node.scale.set(1/(Math.abs(canvas.stage.scale.x)||1));layer.addChild(node);markers.set(pin.id,{node,pin});
  const path=nativePath(pin);
  if(path)foundry.canvas.loadTexture(path).then(texture=>{
    if(node.destroyed||layer!==pinLayer||!texture)return;
    const sprite=new PIXI.Sprite(texture);sprite.anchor.set(.5);const factor=pin.size*.65/Math.max(texture.width,texture.height,1);sprite.scale.set(factor);sprite.eventMode="none";node.addChildAt(sprite,1);
  }).catch(err=>console.warn(ID,tr("Falha ao carregar o ícone."),path,err));
}
function destroyOverlay(){cancelPlacement();closePopup();overlay?.remove();overlay=null;destroyLayer();}
function buildOverlay(){
  if(!globalThis.canvas?.ready||!current()){destroyOverlay();return;}
  closePopup();
  const oldArmed=armed;
  overlay?.remove();destroyLayer();
  overlay=make("div","amp-overlay");overlay.id="arkhron-map-pins-overlay";document.body.append(overlay);
  overlay.addEventListener("pointerdown",event=>{if(armed&&!event.target.closest?.(".amp-placement-help"))event.stopPropagation();},true);
  overlay.addEventListener("click",place,true);
  overlay.addEventListener("pointermove",previewPlacement);
  pinLayer=new PIXI.Container();pinLayer.name=ID;pinLayer.eventMode="none";pinLayer.zIndex=1000000;canvas.stage.addChild(pinLayer);
  for(const pin of visiblePins(publicPins(current()),drafts(current()),gm(),setting("showPins")))createMarker(pin,pinLayer);
  scaleTicker=canvas.app.ticker;scaleTicker.add(updateScale,null,25);
  if(oldArmed&&oldArmed.sceneId===current().id&&tilesActive()){armed=oldArmed;overlay.classList.add("amp-placing");renderPlacementToolbar();}
  else armed=null;
  updateScale();syncInteraction();
}
class Atlas extends Base {
  get title(){return tr("Arkhron — Atlas");}
  static DEFAULT_OPTIONS={id:"arkhron-atlas-manager",window:{title:"Arkhron — Atlas",resizable:true},position:{width:670,height:580},classes:["amp-app"]};
  static PARTS={main:{template:"modules/"+ID+"/templates/atlas.hbs"}};
  async _prepareContext(){
    const scene=current(),pins=scene?allPins(scene):[];
    return {scene:scene?.name??"—",gm:gm(),snap:setting("placementMode")==="center",show:setting("showPins"),labels:setting("showLabels"),count:pins.length,publishedCount:pins.filter(p=>p.published).length,draftCount:pins.filter(p=>!p.published).length,categories:Object.entries(CATEGORIES).map(([key,c])=>({key,label:tr(c.label)})),pins:pins.map(p=>({...p,iconPath:nativePath(p),categoryName:tr(CATEGORIES[p.category].label)}))};
  }
  _onRender(context,options){
    super._onRender(context,options);
    const el=this.element;
    el.querySelector("[data-export]")?.addEventListener("click",()=>{
      if(!gm())return;
      const backup={module:ID,drafts:setting("drafts")??{}};
      const href=URL.createObjectURL(new Blob([JSON.stringify(backup,null,2)],{type:"application/json"}));
      const link=make("a");link.href=href;link.download="arkhron-map-pins-drafts.json";
      document.body.append(link);link.click();link.remove();
      setTimeout(()=>URL.revokeObjectURL(href),1000);
    });
    el.querySelector("[data-import]")?.addEventListener("change",async event=>{
      const input=event.currentTarget,file=input.files?.[0];
      input.value="";
      if(!gm()||!file)return;
      try{
        const backup=JSON.parse(await file.text());
        await game.settings.set(ID,"drafts",mergeDraftBackup(setting("drafts"),backup,ID));
      }catch(error){
        console.warn(ID,error);
        ui.notifications.error(tr("Não foi possível importar os rascunhos."));
      }
    });
    el.querySelector("[data-new]")?.addEventListener("click",()=>startPlacement());
    el.querySelector("[data-placement-mode]")?.addEventListener("change",e=>game.settings.set(ID,"placementMode",e.target.value));
    el.querySelector("[data-show]")?.addEventListener("change",e=>game.settings.set(ID,"showPins",e.target.checked));
    el.querySelector("[data-labels]")?.addEventListener("change",e=>game.settings.set(ID,"showLabels",e.target.checked));
    const search=el.querySelector("[data-search]");search.value=this.term??"";
    const cat=el.querySelector("[data-filter-category]"),vis=el.querySelector("[data-filter-visibility]");cat.value=this.categoryFilter??"";if(vis)vis.value=this.visibilityFilter??"";
    const filter=()=>{this.term=search.value;this.categoryFilter=cat.value;this.visibilityFilter=vis?.value??"";const q=this.term.trim().toLocaleLowerCase();for(const row of el.querySelectorAll("[data-pin]"))row.hidden=!row.dataset.search.toLocaleLowerCase().includes(q)||(cat.value&&row.dataset.category!==cat.value)||(vis?.value&&row.dataset.visibility!==vis.value);};
    search.addEventListener("input",filter);cat.addEventListener("change",filter);vis?.addEventListener("change",filter);filter();
    for(const b of el.querySelectorAll("[data-action]"))b.addEventListener("click",async()=>{
      const scene=current(),pin=allPins(scene).find(p=>p.id===b.closest("[data-pin]")?.dataset.pin);if(!pin)return;
      const action=b.dataset.action;
      if(action==="focus"){
        const board=globalThis.canvas;
        if(!board?.ready)return;
        await board.animatePan({x:pin.x,y:pin.y});
        if(board.ready&&current()?.id===scene.id)showPopup(pin);
        return;
      }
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
  game.settings.register(ID,"language",{name:"Map Pins — Language / Idioma / Язык",hint:"Português (Brasil) • English • Español • Русский • Deutsch • Français • Italiano",scope:"client",config:true,type:String,choices:LANGUAGES,default:"en",requiresReload:true});
  Handlebars.registerHelper("ampT",tr);
  game.settings.register(ID,"placementMode",{name:tr("Posicionamento de marcos"),hint:tr("Centralizar na célula da grade ou posicionar livremente."),scope:"client",config:true,type:String,choices:{free:tr("Livre"),center:tr("Centro da grade")},default:"free"});
  game.settings.register(ID,"showPins",{name:tr("Mostrar marcadores"),hint:tr("Exibe os marcadores do atlas em todas as ferramentas da cena."),scope:"client",config:true,type:Boolean,default:true,onChange:refresh});
  game.settings.register(ID,"showLabels",{name:tr("Mostrar nomes"),hint:tr("Exibe os nomes dos pontos no mapa."),scope:"client",config:true,type:Boolean,default:true,onChange:refresh});
  game.settings.register(ID,"drafts",{scope:"client",config:false,type:Object,default:{},onChange:refresh});
  game.keybindings.register(ID,"atlas",{name:tr("Abrir Atlas"),editable:[{key:"KeyM",modifiers:["Alt"]}],onDown:()=>{openAtlas();return true;}});
  document.addEventListener("keydown",e=>{if(e.key==="Escape"&&armed){e.preventDefault();cancelPlacement();}});
});
Hooks.on("activateCanvasLayer",layer=>{if(layer!==canvas.tiles){cancelPlacement();closePopup();}syncInteraction();});
Hooks.on("deactivateTilesLayer",()=>{cancelPlacement();closePopup();});
Hooks.on("canvasReady",refresh);
Hooks.on("canvasPan",()=>{closePopup();updateScale();});
Hooks.on("canvasTearDown",destroyOverlay);
Hooks.on("updateScene",(scene,changes)=>{if(scene.id===current()?.id&&scenePinsChanged(changes,ID))refresh();});
Hooks.once("ready",()=>{game.modules.get(ID).api={openAtlas};if(globalThis.canvas?.ready)refresh();});
