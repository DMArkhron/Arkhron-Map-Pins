import {test} from "node:test";
import assert from "node:assert/strict";
import {normalizePin,replacePin,removePin,visiblePins,CATEGORIES} from "../scripts/model.mjs";
test("normalize categories, coordinates, color and size",()=>{
  const p=normalizePin({id:"test",category:"village",x:123.3,y:45.9,color:"invalid",size:999,name:"  Faren's Rest  "});
  assert.equal(p.name,"Faren's Rest");assert.equal(p.x,123);assert.equal(p.y,46);assert.equal(p.color,CATEGORIES.village.color);assert.equal(p.size,72);
});
test("drafts are only included for GM; visibility and dedup",()=>{
  const published=[{id:"a",name:"Public"}],draft=[{id:"b",name:"Hidden"},{id:"a",name:"duplicate"}];
  assert.deepEqual(visiblePins(published,draft,false).map(p=>p.id),["a"]);
  assert.deepEqual(visiblePins(published,draft,true).map(p=>p.id),["a","b"]);
  assert.deepEqual(visiblePins(published,draft,true,false),[]);
});
test("edit and remove never mutate original list",()=>{
  const a=[{id:"a",name:"City"}];
  const b=replacePin(a,{id:"a",name:"New City",category:"city"});
  assert.equal(a[0].name,"City");assert.equal(b.length,1);assert.equal(b[0].name,"New City");assert.deepEqual(removePin(b,"a"),[]);
});
