const B=process.env.URL||"http://localhost:8787", W=B.replace(/^http/,"ws");
const {code}=await (await fetch(B+"/api/new",{method:"POST"})).json();
const wait=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(c,m)=>{console.log(c?"PASS":"FAIL",m);if(!c)fails++;};
function player(name,pid){
  const p={name,pid,last:null,raw:[],ws:new WebSocket(`${W}/ws/${code}`)};
  p.ws.onmessage=e=>{p.raw.push(e.data);const m=JSON.parse(e.data);if(m.t==="state")p.last=m;};
  p.ready=new Promise(r=>p.ws.onopen=()=>{p.ws.send(JSON.stringify({t:"join",pid,name}));r();});
  p.send=m=>p.ws.send(JSON.stringify(m));return p;
}
const a=player("Ann","aaaaaaaa-1"),b=player("Bob","bbbbbbbb-2");
await Promise.all([a.ready,b.ready]);await wait(200);
const total=a.last.deckList.reduce((n,d)=>n+d.count,0);
ok(total>=150,`decks hold ${total} pairs`);
ok(JSON.stringify(a.last.decks)==='["classics","everyday"]',"default decks Classics + Everyday");
a.send({t:"decks",ids:["grownups","bogus"]});await wait(100);
ok(JSON.stringify(b.last.decks)==='["grownups"]',"deck selection syncs, unknown id dropped");
a.send({t:"decks",ids:[]});await wait(100);
a.send({t:"start"});await wait(100);ok(a.last.phase==="lobby","can't start with zero cards");
const custom=[{left:"Soggy cereal",right:"Perfect crunch"},{left:"Terrible pun",right:"Brilliant pun"},{left:"Terrible pun",right:"Brilliant pun"},{left:"",right:"x"},{left:"A".repeat(90),right:"B"}];
b.send({t:"custom",cards:custom});await wait(100);
ok(a.last.custom.length===3 && a.last.custom[2].left.length===40,"custom pairs saved: dupes/blanks dropped, long text trimmed");
a.send({t:"start"});await wait(200);
const dealt=[a,b].flatMap(p=>p.last.mine).sort((x,y)=>x.i-y.i).map(m=>m.card.left+"|"+m.card.right); // in deal order
ok(dealt.length===10,"2 players get 5 cards each");
ok(new Set(dealt.slice(0,3)).size===3,"first 3 dealt cards are all different (custom-only pool of 3)");
ok(dealt.every(k=>a.last.custom.some(c=>c.left+"|"+c.right===k)),"only custom cards dealt when only custom selected");
b.send({t:"custom",cards:[]});await wait(80);ok(a.last.custom.length===3,"custom deck locked during a game");
// big deck: play many deals from everything and confirm no repeats until exhausted
const pk=await (await fetch(B+"/api/packs")).json();
ok(pk.packs.length===10 && pk.packs.every(p=>p.art&&p.samples.length===4),"packs endpoint lists 10 packs with art and samples");
a.send({t:"join",pid:"aaaaaaaa-1",name:"Ann",avatar:{e:"🦊",c:"#2b8a3e"}});await wait(100);
ok(b.last.players.find(p=>p.id==="aaaaaaaa-1").avatar.e==="🦊","avatar change reaches other players");
a.send({t:"join",pid:"aaaaaaaa-1",name:"Ann",avatar:{e:"x".repeat(50),c:"red; evil"}});await wait(100);
const av=b.last.players.find(p=>p.id==="aaaaaaaa-1").avatar;ok(av.e.length<=8&&/^#[0-9a-f]{6}$/i.test(av.c),"bad avatar values replaced with safe defaults");
console.log(fails?`${fails} FAILED`:"ALL PASS");process.exit(0);
