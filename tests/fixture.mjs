import { pathToFileURL } from "node:url";
import { listenLoopback } from "./loopback.mjs";
import { server } from "../server.mjs";
import { deck } from "../game.mjs";
export function fixture() {
  const start = [
    0, 18, 19, 20, 21, 22, 23, 24, 25, 26, 18, 19, 20, 21, 1, 2, 3, 4, 5, 6, 7,
    8, 9, 10, 11, 12, 12, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 14, 7, 7, 8, 8, 9,
    9, 10, 10, 11, 11, 13, 13, 15, 14, 15,
  ];
  return prepare(start)
}
// B pungs A's one of characters. C and D pass, then both rob B's
// fourth copy on the next orbit. B then draws a bamboo tile from the
// front of the wall and must discard it, giving A the last win.
export function robFixture(){
  return prepare([
    0,18,19,20,21,22,23,24,25,26,18,19,20,21,
    0,0,4,5,6,7,8,9,10,11,12,13,14,
    1,2,3,4,5,6,7,8,9,10,11,12,12,
    1,2,3,4,5,9,10,11,13,14,15,16,16,
    26,25,15,0,18,
  ])
}
function prepare(start){
  const rest = deck();
  for (const t of start) {
    const i = rest.indexOf(t);
    if (i < 0) throw Error("invalid test deck");
    rest.splice(i, 1);
  }
  // Pre-rotate the three outgoing tiles so that the exchange
  // to the next seat restores the original winning fixture.
  const final=[start.splice(0,14), ...Array.from({length:3},()=>start.splice(0,13))]
  const packets=final.map((h,i)=>h.splice(i===0?1:0,3))
  return final.flatMap((h,i)=>packets[(i+1)%4].concat(h)).concat(start,rest);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const app = await listenLoopback(() => server(process.argv[2]==='rob'?robFixture:fixture,()=>[2,4]));
  console.log(app.address().port);
}

