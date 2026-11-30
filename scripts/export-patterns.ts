import {readFileSync, writeFileSync} from "node:fs"
import {PAGE, buildPatterns, withPatterns} from "./patterns"

const html = readFileSync(PAGE, "utf8")
writeFileSync(PAGE, withPatterns(html, buildPatterns()))
console.log("wrote " + buildPatterns().length + " patterns into " + PAGE)
