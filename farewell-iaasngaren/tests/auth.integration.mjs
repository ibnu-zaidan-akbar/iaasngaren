// Run after next build. All OAuth and profile requests stay on loopback.
import assert from "node:assert/strict";
import http from "node:http";
import test from "node:test";
import next from "next";

test("guestbook auth is isolated from both public pages", async t => {
  const origin = "http://localhost:3000";
  const path = "/api/team/auth/";
  const user = { id: "00000000-0000-0000-0000-000000000001", app_metadata: { provider: "google" } };
  let active = true;
  const requests = [];
  const mock = http.createServer((req,res) => {
    requests.push(req.url);
    res.setHeader("content-type","application/json");
    if (req.url.startsWith("/auth/v1/token")) return res.end(JSON.stringify({
      access_token: "test-access", refresh_token: "test-refresh", expires_in: 3600, token_type: "bearer", user,
    }));
    if (req.url.startsWith("/auth/v1/user")) return res.end(JSON.stringify(user));
    if (req.url.startsWith("/rest/v1/guestbook_members")) return res.end(JSON.stringify(
      active ? [{id:user.id,display_name:"Tester"}] : []));
    if (req.url.startsWith("/auth/v1/logout")) return res.end("{}");
    res.writeHead(404).end("{}");
  });
  await new Promise(resolve => mock.listen(0,"127.0.0.1",resolve));
  t.after(()=>mock.close());
  process.env.SUPABASE_URL = "http://127.0.0.1:"+mock.address().port;
  process.env.SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test";
  process.env.GUESTBOOK_ORIGIN = origin;
  const app = next({dev:false,dir:process.cwd()});
  await app.prepare();
  const server = http.createServer(app.getRequestHandler());
  await new Promise(resolve => server.listen(0,"127.0.0.1",resolve));
  t.after(async()=>{server.close();await app.close();});
  const base="http://127.0.0.1:"+server.address().port;
  const get=(url, cookie="", method="GET", from=origin)=>fetch(base+url,{
    redirect:"manual",method,headers:{cookie,origin:from},
  });
  for(const url of ["/","/team"]) assert.equal((await get(url)).status,200);
  assert.equal((await get("/kesan-pesan")).headers.get("location"),"/team");
  assert.equal(requests.length,0);
  assert.equal((await get(path+"logout","","POST","https://example.org")).status,403);
  assert.equal((await (await get(path+"session")).json()).authenticated,false);
  const login=await get(path+"google","","POST");
  assert.equal(login.status,303);
  const location=new URL(login.headers.get("location"));
  assert.equal(location.searchParams.get("redirect_to"),origin+path+"callback");
  assert.equal(location.searchParams.get("provider"),"google");
  assert.ok(location.searchParams.get("code_challenge"));
  const cookies = response => response.headers.getSetCookie().map(c=>{
    assert.match(c,/Path=\/api\/team;/i);
    assert.match(c,/HttpOnly/i);
    return c.split(";")[0];
  }).join("; ");
  const verifier=cookies(login);
  assert.ok(verifier);
  const callback=await get(path+"callback?code=mock",verifier);
  assert.equal(callback.headers.get("location"),origin+"/team");
  const session=cookies(callback);
  const profile=await get(path+"session",session);
  assert.match(profile.headers.get("cache-control"),/no-store/);
  assert.deepEqual(await profile.json(),{authenticated:true,member:{id:user.id,display_name:"Tester"}});
  active=false;
  assert.equal((await (await get(path+"session",session)).json()).authenticated,false);
  const logout=await get(path+"logout",session,"POST");
  assert.equal(logout.status,200);
  assert.ok(logout.headers.getSetCookie().some(c=>c.includes("Max-Age=0")));
});
