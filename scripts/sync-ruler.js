import {readFile, writeFile} from "node:fs/promises";

import {findRSS} from "../src/handler.js";

const target = new URL("../Ruler.js", import.meta.url);
const functionSource = findRSS.toString()
	.replace(/^function findRSS\(/, "function (")
	.replaceAll("\t", "    ")
	.split("\n")
	.map((line, index) => index && line ? "    " + line : line)
	.join("\n");
const output = `{
    find: ${functionSource}
}\n`;

if (process.argv.includes("--check")) {
	if (await readFile(target, "utf8") !== output) {
		throw new Error("Ruler.js 与 src/handler.js 不一致，请运行 npm run sync:ruler");
	}
} else {
	await writeFile(target, output);
}
