import {readFile, writeFile, copyFile, cp, mkdir} from "node:fs/promises";

import {findRules} from "../src/rules.js";
import {radar} from "../src/cloud/rsshub.js";

const target = new URL("../Ruler.js", import.meta.url);
const functionSource = findRules.toString()
	.replace(/^function findRules\(/, "function (")
	.replaceAll("\t", "    ")
	.split("\n")
	.map((line, index) => index && line ? "    " + line : line)
	.join("\n");
const output = `{
    find: ${functionSource},
    radar: ${radar.toString()}
}\n`;

if (process.argv.includes("--check")) {
	if (await readFile(target, "utf8") !== output) {
		throw new Error("Ruler.js 与 src/rules.js 不一致，请运行 npm run sync:ruler");
	}
} else if (process.argv.includes("--sync")) {
	await writeFile(target, output);
} else {
	await mkdir("dist/assets", {recursive: true});
	await cp("public", "dist", {recursive: true});
	await copyFile("Ruler.js", "dist/Ruler.js");
	await copyFile("Ruler.js", "dist/assets/Ruler.js");
}
