const fs = require("fs");
const [arquivo, padrao] = process.argv.slice(2);
const re = new RegExp(padrao);
fs.readFileSync(arquivo, "utf8").split(/\r?\n/).forEach((x, n) => {
  if (re.test(x)) console.log(n + 1 + ": " + x.trim().slice(0, 200));
});
