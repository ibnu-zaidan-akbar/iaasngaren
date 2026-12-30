// Run after next build. The database is simulated on loopback.
import assert from "node:assert/strict";
import http from "node:http";
import test from "node:test";
import next from "next";

test("Team login, profile isolation, switching, logout and public pages", async t => {
  const origin = "http://localhost:3000";
  const path = "/api/team/auth/";
  const profiles = [1,2].map(i=>({id:"00000000-0000-0000-0000-00000000000"+i,display_name:"Test "+i}));
  const sessions = new Map();
  const code = "group-test-only!";
  let calls = 0;
  const ticket = "00000000-0000-4000-8000-000000000001";
  let saved;
  let published = [];
  process.env.CLOUDINARY_CLOUD_NAME="test-only";
  process.env.CLOUDINARY_API_KEY="test";
  process.env.CLOUDINARY_API_SECRET="test-secret";
  const mock = http.createServer(async (req,res) => {
    calls++;
    res.setHeader("content-type","application/json");
    if (req.url.startsWith("/rest/v1/team_profiles?")) return res.end(JSON.stringify(profiles));

    let raw="";
    for await (const chunk of req) raw+=chunk;
    assert.ok(!raw.includes(code));
    const b=JSON.parse(raw);
    if(req.url==="/rest/v1/rpc/team_cleanup"){
      assert.deepEqual(b,{removed:null});
      return res.end("[]");
    }
    if(req.url==="/rest/v1/rpc/team_content"){
      const send=value=>res.end(JSON.stringify(value));
      if(b.op==="list")return send({items:published});
      if(!sessions.has(b.session_digest))return send({error:"unauthorized"});
      if(b.op==="save"){saved=b;return send({ok:true});}
      if(b.op==="mine")return send({items:[{kind:"video",videoId:ticket}]});
      if(b.op==="reserve")return send({ticket});
      if(b.op==="verify")return send({error:"invalid_ticket"});
    }
    if (req.url !== "/rest/v1/rpc/team_session") return res.writeHead(404).end();
    if(b.action==="login" && b.verified){
      sessions.delete(b.previous_hash);
      sessions.set(b.token_hash,profiles.find(p=>p.id===b.profile));
    }
    if(b.action==="logout") sessions.delete(b.token_hash);
    res.end(JSON.stringify(sessions.get(b.token_hash) ?? null));
  });
  await new Promise(resolve=>mock.listen(0,"127.0.0.1",resolve));
  t.after(()=>mock.close());
  process.env.SUPABASE_URL="http://127.0.0.1:"+mock.address().port;
  process.env.SUPABASE_SECRET_KEY="sb_secret_test";
  process.env.GUESTBOOK_ORIGIN=origin;
  process.env.TEAM_ACCESS_CODE=code;
  const app=next({dev:false,dir:process.cwd()});
  await app.prepare();
  const server=http.createServer(app.getRequestHandler());
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  t.after(async()=>{server.close();await app.close();});
  const base="http://127.0.0.1:"+server.address().port;
  const send=(url,cookie="",body,from=origin,headers={})=>fetch(base+url,{
    redirect:"manual",method:body?"POST":"GET",headers:{...headers,cookie,origin:from,"content-type":"application/json"},
    body:JSON.stringify(body),
  });
  for(const url of ["/","/team"]) assert.equal((await send(url)).status,200);
  assert.equal(calls,0);
  await t.test("Cleanup requires a separate scheduler secret and ignores caller targets",async()=>{
    const cron=token=>fetch(base+"/api/cron/team-cleanup?ticket="+ticket,{
      headers:{authorization:"Bearer "+token}
    });
    process.env.CRON_SECRET=code;
    assert.equal((await cron(code)).status,503);
    process.env.CRON_SECRET="test-schedule-only";
    assert.equal((await cron(code)).status,401);
    assert.equal(calls,0);
    const response=await cron(process.env.CRON_SECRET);
    assert.equal(response.status,200);
    assert.deepEqual(await response.json(),{removed:0,failed:0,remaining:0});
    assert.equal(calls,1);
  });
  for (const invalid of [code.slice(1), "a".repeat(65), " ".repeat(16)]) {
    process.env.TEAM_ACCESS_CODE=invalid;
    assert.equal((await send("/api/team/profiles")).status,503);
  }
  process.env.TEAM_ACCESS_CODE=code;
  assert.deepEqual((await (await send("/api/team/profiles")).json()).profiles,profiles);
  const login=(i,cookie="",input=code)=>send(path+"login",cookie,{profileId:profiles[i].id,code:input});
  const read=async cookie=>(await (await send(path+"session",cookie)).json()).member;
  assert.equal((await login(0,"","wrong")).status,401);
  assert.equal((await send(path+"logout","",{},"https://example.org")).status,403);
  const cookie=async promise=>{
    const r=await promise;
    assert.equal(r.status,200);
    const c=r.headers.get("set-cookie");
    assert.match(c,/Path=\/api\/team;/i);
    assert.match(c,/HttpOnly/i);
    assert.match(c,/Max-Age=604800/);
    assert.match(r.headers.get("cache-control"),/no-store/);
    return c.split(";")[0];
  };
  const a=await cookie(login(0)), b=await cookie(login(1));
  assert.deepEqual(await read(a),profiles[0]);
  assert.deepEqual(await read(b),profiles[1]);
  await t.test("Grid returns senders only and opening a letter signs only its video",async()=>{
    const url="/api/team/content?";
    const senders=profiles.map(({id,display_name})=>({profileId:id,displayName:display_name}));
    published=[{...senders[0],kind:"text",message:"Halo"}, {...senders[0],kind:"video",videoId:ticket},
      {...senders[1],kind:"text",message:"Hai"}];
    assert.deepEqual(await (await send(url+"view=senders")).json(),{items:senders});
    const {items}=await (await send(url+"profile="+profiles[0].id)).json();
    assert.equal(items.length,2);
    assert.equal(items[0].message,"Halo");
    assert.ok(new URL(items[1].url).searchParams.has("expires_at"));
    assert.deepEqual(await (await send(url+"profile="+profiles[1].id)).json(),{items:[published[2]]});
    published=[];
  });
  await t.test("Team content validates session, origin, text, ticket and upload size",async()=>{
    const url="/api/team/content";
    const save={action:"save",message:"  Halo!  "};
    assert.deepEqual(await (await send(url)).json(),{items:[]});
    assert.equal((await send(url+"?scope=mine")).status,401);
    assert.equal((await send(url,"",save)).status,401);
    assert.equal((await send(url,a,save,"https://other.example")).status,403);
    for(const input of [{...save,profileId:profiles[1].id},{...save,message:" "},{...save,message:"a".repeat(3001)},
      {...save,published:"false"},{action:"reserve",bytes:100000001},{action:"publish",kind:"video"}])
      assert.equal((await send(url,a,input)).status,400);
    assert.equal((await send(url,b,save,origin,{"X-Team-Profile":profiles[0].id})).status,401);
    assert.equal((await send(url,a,save,origin,{"X-Team-Profile":profiles[0].id})).status,200);
    assert.equal(saved.body,"Halo!");
    assert.equal(saved.visible,true);
    assert.equal(sessions.get(saved.session_digest).id,profiles[0].id);
    await send(url,a,{...save,published:false});
    assert.equal(saved.visible,false);
    const upload=await (await send(url,a,{action:"reserve",bytes:100000000})).json();
    assert.equal(upload.fields.type,"authenticated");
    assert.equal(upload.fields.overwrite,"false");
    assert.ok(upload.fields.signature);
    assert.ok(!JSON.stringify(upload).includes("test-secret"));
    assert.equal((await send(url,b,{action:"finish",ticket})).status,409);
    const mine=await (await send(url+"?scope=mine",a)).json();
    assert.ok(new URL(mine.items[0].url).searchParams.has("expires_at"));
  });
  const switched=await cookie(login(1,a));
  assert.equal(await read(a),null);
  assert.deepEqual(await read(switched),profiles[1]);
  assert.equal((await send(path+"logout",switched,{})).status,200);
  assert.equal(await read(switched),null);
  assert.deepEqual(await read(b),profiles[1]);
});
