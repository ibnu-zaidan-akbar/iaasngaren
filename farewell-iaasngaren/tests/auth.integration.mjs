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
  const code = "group-test-only";
  let calls = 0;
  const mock = http.createServer(async (req,res) => {
    calls++;
    res.setHeader("content-type","application/json");
    if (req.url.startsWith("/rest/v1/team_profiles?")) return res.end(JSON.stringify(profiles));
    if (req.url !== "/rest/v1/rpc/team_session") return res.writeHead(404).end();
    let raw="";
    for await (const chunk of req) raw+=chunk;
    assert.ok(!raw.includes(code));
    const b=JSON.parse(raw);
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
  const send=(url,cookie="",body,from=origin)=>fetch(base+url,{
    redirect:"manual",method:body?"POST":"GET",headers:{cookie,origin:from,"content-type":"application/json"},
    body:JSON.stringify(body),
  });
  for(const url of ["/","/team"]) assert.equal((await send(url)).status,200);
  assert.equal(calls,0);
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
  const switched=await cookie(login(1,a));
  assert.equal(await read(a),null);
  assert.deepEqual(await read(switched),profiles[1]);
  assert.equal((await send(path+"logout",switched,{})).status,200);
  assert.equal(await read(switched),null);
  assert.deepEqual(await read(b),profiles[1]);
});
