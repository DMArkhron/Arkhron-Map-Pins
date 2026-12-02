import {CATEGORIES,normalizePin,replacePin,removePin,visiblePins} from "./model.mjs";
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
let overlay,manager,armed=null,frame=0,activePopup=null;
const markers=new Map();
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const make=(tag,cls,text)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el;};
const icon=className=>make("i","fa-solid "+className);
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
  const pin=normalizePin(p);
  const options=Object.entries(CATEGORIES).map(([k,c])=>'<option value="'+k+'" '+(k===pin.category?'selected':'')+'>'+esc(c.label)+'</option>').join("");
  const form='<div class="amp-edit"><label>Nome<input name="name" maxlength="120" required value="'+esc(pin.name)+'"></label><label>Categoria<select name="category">'+options+'</select></label><div class="amp-form-row"><label>Cor<input type="color" name="color" value="'+esc(pin.color)+'"></label><label>Tamanho<input type="number" name="size" min="18" max="72" value="'+pin.size+'"></label></div><label>Descrição pública<textarea name="description" rows="5" maxlength="4000">'+esc(pin.description)+'</textarea></label><label>Imagem (caminho no Foundry)<input name="image" placeholder="worlds/..." maxlength="500" value="'+esc(pin.image)+'"></label><label class="amp-check"><input type="checkbox" name="label" '+(pin.label?'checked':'')+'> Mostrar nome no mapa</label><label class="amp-check"><input type="checkbox" name="published" '+(p.published?'checked':'')+'> Publicar para os jogadores</label><small>Rascunhos são guardados apenas neste navegador do mestre. Publicar exibe o marcador a todos os jogadores da cena, independentemente da névoa.</small></div>';
  const result=await DialogV2.prompt({window:{title:p.id?"Editar ponto":"Novo ponto"},position:{width:480},content:form,ok:{label:"Salvar",callback:(_event,button)=>{const f=button.form;const category=f.elements.category.value;const color=category!==pin.category&&f.elements.color.value===pin.color&&pin.color===CATEGORIES[pin.category].color?CATEGORIES[category].color:f.elements.color.value;return {name:f.elements.name.value,category,color,size:f.elements.size.value,description:f.elements.description.value,image:f.elements.image.value,label:f.elements.label.checked,published:f.elements.published.checked};}},rejectClose:false});
  if(!result||!result.name.trim())return;
  await savePin(scene,normalizePin({...pin,...result,id:p.id||foundry.utils.randomID()}),result.published,!!p.published);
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
  const heading=make("div","amp-popup-head");heading.append(icon(CATEGORIES[pin.category].icon),make("strong","",pin.name));const close=make("button","amp-close","×");close.type="button";close.addEventListener("click",closePopup);heading.append(close);popup.append(heading);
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
  frame=requestAnimationFrame(()=>{frame=0;positionMarkers();});
}
function positionMarkers(){
  if(!overlay||!canvas?.ready)return;
  for(const {button,pin} of markers.values()){
    const p=canvas.clientCoordinatesFromCanvas({x:pin.x,y:pin.y});
    button.style.left=p.x+"px";button.style.top=p.y+"px";
    button.hidden=p.x<0||p.y<0||p.x>innerWidth||p.y>innerHeight;
  }
}
function destroyOverlay(){cancelPlacement();closePopup();overlay?.remove();overlay=null;markers.clear();if(frame)cancelAnimationFrame(frame);frame=0;}
function buildOverlay(){
  if(!canvas?.ready||!current()){destroyOverlay();return;}
  closePopup();
  const oldArmed=armed;
  overlay?.remove();markers.clear();
  overlay=make("div","amp-overlay");overlay.id="arkhron-map-pins-overlay";document.body.append(overlay);
  overlay.addEventListener("pointerdown",event=>{if(armed)event.stopPropagation();},true);
  overlay.addEventListener("click",place,true);
  for(const pin of visiblePins(publicPins(current()),drafts(current()),gm(),setting("showPins"))){
    const button=make("button","amp-marker"+(pin.published?"":" amp-draft"));button.type="button";button.setAttribute("aria-label",pin.name);button.style.setProperty("--amp-color",pin.color);button.style.setProperty("--amp-size",pin.size+"px");
    const badge=make("span","amp-badge");badge.append(icon(CATEGORIES[pin.category].icon));button.append(badge);
    if(pin.label&&setting("showLabels"))button.append(make("span","amp-label",pin.name));
    button.addEventListener("pointerdown",e=>{if(!armed)e.stopPropagation();});
    button.addEventListener("click",e=>{if(armed)return;e.stopPropagation();showPopup(pin,button);});
    button.addEventListener("contextmenu",e=>{if(!gm()||armed)return;e.preventDefault();e.stopPropagation();editPin(current(),pin);});
    overlay.append(button);markers.set(pin.id,{button,pin});
  }
  if(oldArmed&&oldArmed.sceneId===current().id){armed=oldArmed;overlay.classList.add("amp-placing");overlay.append(make("div","amp-placement-help","Clique no mapa • Esc para cancelar"));}
  else armed=null;
  positionMarkers();
}
class Atlas extends Base {
  static DEFAULT_OPTIONS={id:"arkhron-atlas-manager",window:{title:"Arkhron — Atlas",resizable:true},position:{width:670,height:580},classes:["amp-app"]};
  static PARTS={main:{template:"modules/"+ID+"/templates/atlas.hbs"}};
  async _prepareContext(){
    const scene=current(),pins=scene?allPins(scene):[];
    return {scene:scene?.name??"—",gm:gm(),show:setting("showPins"),labels:setting("showLabels"),count:pins.length,pins:pins.map(p=>({...p,icon:CATEGORIES[p.category].icon,categoryName:CATEGORIES[p.category].label}))};
  }
  _onRender(context,options){
    super._onRender(context,options);
    const el=this.element;
    el.querySelector("[data-new]")?.addEventListener("click",()=>startPlacement());
    el.querySelector("[data-show]")?.addEventListener("change",e=>game.settings.set(ID,"showPins",e.target.checked));
    el.querySelector("[data-labels]")?.addEventListener("change",e=>game.settings.set(ID,"showLabels",e.target.checked));
    const search=el.querySelector("[data-search]");search.value=this.term??"";
    const filter=()=>{this.term=search.value;const q=this.term.trim().toLocaleLowerCase();for(const row of el.querySelectorAll("[data-pin]"))row.hidden=!row.dataset.search.toLocaleLowerCase().includes(q);};
    search.addEventListener("input",filter);filter();
    for(const b of el.querySelectorAll("[data-action]"))b.addEventListener("click",async()=>{
      const scene=current(),pin=allPins(scene).find(p=>p.id===b.closest("[data-pin]")?.dataset.pin);if(!pin)return;
      const action=b.dataset.action;
      if(action==="focus"){await canvas.animatePan({x:pin.x,y:pin.y});showPopup(pin,markers.get(pin.id)?.button);return;}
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
