import test from "node:test";
import assert from "node:assert/strict";
import { eventsCsv, projectSchema, formatTime } from "../lib/video-project.mjs";

const event = { id:"a869f0a8-3485-4030-a68c-c658998cb570", category:"Shot", time:1, end:2,
  player:"=1+1", team:"A,B", notes:'One "note"', drawings:[] };
const example = { version:1, title:"Test", match:"Example", videoName:"match.mp4", categories:["Shot"], events:[event] };

test("a project round-trips and keeps its timestamps", () => {
  assert.deepEqual(projectSchema.parse(JSON.parse(JSON.stringify(example))), example);
  assert.equal(formatTime(64.51),"1:04.5");
});

test("rejects backwards clips and duplicate event IDs", () => {
  assert.equal(projectSchema.safeParse({...example,events:[{...event,end:.5}]}).success,false);
  assert.equal(projectSchema.safeParse({...example,events:[event,event]}).success,false);
});

test("CSV escapes quotes and neutralizes spreadsheet expressions", () => {
  const csv=eventsCsv(example);
  assert.match(csv, /"'=1\+1","One ""note"""/);
  assert.match(csv, /"1\.000","2\.000"/);
});
