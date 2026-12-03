import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {LANGUAGES,translate,translationKeys} from "../scripts/i18n.mjs";
test("all four locales have a value for every declared key",()=>{
 assert.deepEqual(Object.keys(LANGUAGES),["pt-BR","en","es","ru"]);
 for(const key of translationKeys)for(const language of Object.keys(LANGUAGES))assert.ok(translate(key,language),key+" "+language);
 assert.equal(translate("Custom user content","ru"),"Custom user content");
 assert.equal(translate(translationKeys[0],"pt-BR"),translationKeys[0]);
});
test("template translation keys are registered",()=>{
 for(const name of ["atlas.hbs","editor.hbs"]){const source=readFileSync(new URL("../templates/"+name,import.meta.url),"utf8");const matches=[...source.matchAll(/\{\{ampT "([^"]+)"/g)];assert.ok(matches.length>0,name);for(const match of matches)assert.ok(translationKeys.includes(match[1]),match[1]);}
});
