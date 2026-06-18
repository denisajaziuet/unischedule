/* run_tests.js — ekzekuton të gjitha testet */
const { execSync } = require("child_process");
let kod = 0;
for (const f of ["test/njesi.test.js", "test/integrim.test.js"]) {
  try { execSync("node " + f, { stdio: "inherit" }); }
  catch { kod = 1; }
  console.log("");
}
process.exit(kod);
