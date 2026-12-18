import test from "node:test";
import assert from "node:assert/strict";
import {pinClickPermissions} from "../scripts/model.mjs";

test("public notes can be read in any control but only the GM can edit via the Hub",()=>{
  const pin={published:true,description:"A dungeon entrance"};
  for(const gm of [false,true]){
    assert.deepEqual(pinClickPermissions(pin,gm,"tokens"),{view:true,edit:false});
    assert.deepEqual(pinClickPermissions(pin,gm,"arkhron-hub"),{view:true,edit:gm});
  }
  assert.deepEqual(pinClickPermissions({...pin,published:false},false,"arkhron-hub"),{view:false,edit:false});
  assert.deepEqual(pinClickPermissions({...pin,published:false},true,"arkhron-hub"),{view:false,edit:true});
  assert.deepEqual(pinClickPermissions({...pin,description:" "},true,"tokens"),{view:false,edit:false});
  assert.deepEqual(pinClickPermissions(pin,true,"arkhron-hub",true),{view:false,edit:false});
});
