import test from "node:test";
import assert from "node:assert/strict";

test("Atlas opens and refreshes without a canvas", async () => {
  const hooks = new Map();
  const packageData = {};
  let atlas;
  globalThis.Hooks = {once:(name,callback)=>hooks.set(name,callback),on:(name,callback)=>hooks.set(name,callback)};
  const ApplicationV2 = class { render(){atlas=this;} };
  globalThis.foundry = {applications:{api:{ApplicationV2,HandlebarsApplicationMixin:Base=>Base,DialogV2:{}}}};
  globalThis.game = {settings:{get:()=>false},user:{isGM:true},modules:new Map([["arkhron-map-pins",packageData]])};
  await import("../scripts/main.mjs");
  hooks.get("ready")();
  hooks.get("canvasReady")();
  packageData.api.openAtlas();
  assert.equal((await atlas._prepareContext()).count,0);
});
