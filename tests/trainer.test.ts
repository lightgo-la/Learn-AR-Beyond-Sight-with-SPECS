import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import {test} from "node:test"
import {PAGE, buildPatterns, embedded} from "../scripts/patterns"

test("the pulse trainer page carries the Lens's current patterns (run `npm run patterns` if this fails)", () => {
  const html = readFileSync(PAGE, "utf8")
  assert.deepEqual(JSON.parse(embedded(html)), buildPatterns())
})

test("the trainer quiz covers every obstacle direction and distance once", () => {
  const obstacles = buildPatterns().filter((p) => p.group === "obstacle")
  const pairs = obstacles.map((p) => p.direction + "/" + p.band).sort()
  assert.deepEqual(pairs, [
    "ahead/far",
    "ahead/mid",
    "ahead/near",
    "left/far",
    "left/mid",
    "left/near",
    "right/far",
    "right/mid",
    "right/near",
  ])
  for (const p of obstacles) {
    assert.equal(p.count, p.direction === "ahead" ? 1 : p.direction === "left" ? 2 : 3, p.id)
  }
})
