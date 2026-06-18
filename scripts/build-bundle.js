/* build-bundle.js — gjeneron docs/core-bundle.js nga core/ për shfletuesin.
   Përdorim: node scripts/build-bundle.js */
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
const files = ["weights","models","fitness","genetic","annealing","methods","seedgen"];
let out = "/* core-bundle.js — i gjeneruar automatikisht nga core/. Mos e modifiko këtu. */\n(function(global){\n";
for (const f of files) {
  let src = fs.readFileSync(path.join(ROOT,"core",f+".js"),"utf8");
  src = src.replace(/const\s*\{[^}]*\}\s*=\s*require\([^)]*\);?/g,"");
  src = src.replace(/const\s+\w+\s*=\s*require\([^)]*\);?/g,"");
  src = src.replace(/module\.exports\s*=\s*\{[^}]*\};?/g,"");
  out += "\n// ===== "+f+".js =====\n"+src+"\n";
}
out += "\nglobal.UniCore = { Caktimi, Zgjidhja, vlereso, METODAT, KONFIG, PESHAT_PARAZGJEDHURA, krijoInstance, INSTANCAT, gjeneroPopullateFillestare, _ekzekutoGA };\n})(typeof window!=='undefined'?window:globalThis);\n";
fs.writeFileSync(path.join(ROOT,"docs","core-bundle.js"), out);
console.log("✓ docs/core-bundle.js u gjenerua ("+out.split("\n").length+" rreshta)");
