import {build} from "esbuild";
import {readFile, writeFile, copyFile, cp, mkdir} from "node:fs/promises";

import {findRules} from "../src/rules.js";

const target = new URL("../Ruler.js", import.meta.url);
const functionSource = findRules.toString()
	.replace(/^function findRules\(/, "function (")
	.replaceAll("\t", "    ")
	.split("\n")
	.map((line, index) => index && line ? "    " + line : line)
	.join("\n");
const output = `{
    find: ${functionSource}
}\n`;

const script = "userscript/rssplus.user.js";
const icon = (await readFile("public/favicon.ico")).toString("base64");
const metadata = (await readFile("src/userscript/metadata.txt", "utf8"))
	.replace("{{icon}}", "data:image/x-icon;base64," + icon);
// 只压缩二维码库。外层闭包隔离库变量，业务源码仍由 esbuild 正常排版。
const qr = await build({
	entryPoints: ["qrcode-generator"], bundle: true, write: false,
	format: "iife", globalName: "rssPlusQR", minify: true, target: "es2022"
});
const bundle = await build({
	entryPoints: ["src/userscript/index.js"], bundle: true, write: false, metafile: true,
	banner: {js: metadata + "\n(() => {\n// qrcode-generator © 2009 Kazuhiko Arase (MIT) https://www.d-project.com/\n" + qr.outputFiles[0].text},
	footer: {js: "})();"},
	plugins: [{
		name: "bundled-qr",
		setup(build) {
			build.onResolve({filter: /^qrcode-generator$/}, () => ({path: "qr", namespace: "vendor"}));
			build.onLoad({filter: /.*/, namespace: "vendor"}, () => ({contents: "export default rssPlusQR;"}));
		}
	}],
	target: "es2022", charset: "utf8", legalComments: "inline"
});
if (Object.keys(bundle.metafile.inputs).some(path => path.includes("node_modules/htmlparser2/"))) {
	throw Error("油猴脚本不应引入服务端 HTML 解析库");
}
const artifacts = [[target, output], ["rules.js", findRules.toString() + "\n"], [script, bundle.outputFiles[0].text]];
for (const [path, code] of artifacts) {
	if (process.argv.includes("--check")) {
		if (await readFile(path, "utf8") !== code) throw Error(path + " 未同步，请运行 npm run build");
	} else {
		await writeFile(path, code);
	}
}
if (!process.argv.includes("--check") && !process.argv.includes("--sync")) {
	await mkdir("dist/assets", {recursive: true});
	await cp("public", "dist", {recursive: true});
	await copyFile("rules.js", "dist/rules.js");
	await copyFile("Ruler.js", "dist/Ruler.js");
	await copyFile("Ruler.js", "dist/assets/Ruler.js");
	await copyFile(script, "dist/rssplus.user.js");
	await build({entryPoints: ["src/home.js"], bundle: true, outdir: "dist", format: "esm", splitting: true, chunkNames: "assets/[name]-[hash]", charset: "utf8"});
}
