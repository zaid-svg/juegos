import assert from "node:assert/strict";
import test from "node:test";
import worker from "./worker.mjs";

test("only the configured route and a valid Access identity may reach private assets", async () => {
  const issuer = "https://zathura-test.cloudflareaccess.com";
  const audience = "verified-application";
  const { publicKey, privateKey } = await crypto.subtle.generateKey({
    name: "RSASSA-PKCS1-v1_5", modulusLength: 2048,
    publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256"
  }, true, ["sign", "verify"]);
  const jwk = await crypto.subtle.exportKey("jwk", publicKey);
  jwk.kid = "current";
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async url => {
    assert.equal(url.href, issuer + "/cdn-cgi/access/certs");
    return Response.json({ keys: [jwk] });
  };
  const requests = [];
  const env = { ACCESS_ISSUER: issuer, ACCESS_AUD: audience, ASSETS: {
    async fetch(req) {
      requests.push(new URL(req.url).pathname);
      return new Response(req.method === "HEAD" ? null : "contenido privado");
    }
  }};
  const to64 = value => Buffer.from(JSON.stringify(value)).toString("base64url");
  async function signed(overrides = {}, algorithm = "RS256") {
    const head = to64({ alg: algorithm, kid: jwk.kid });
    const body = to64({ iss: issuer, aud: [audience], exp: Date.now() / 1000 + 300,
      email: "tester@example.com", ...overrides });
    const data = head + "." + body;
    const signature = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", privateKey, Buffer.from(data));
    return data + "." + Buffer.from(signature).toString("base64url");
  }
  const call = (path, token, host = "https://zathura.space") => worker.fetch(new Request(host + path,
    { headers: token ? { "Cf-Access-Jwt-Assertion": token } : {} }), env);
  const base = "/juegos/privado";
  try {
    assert.equal((await call(base + "/orbita")).status, 403);
    assert.equal((await call(base + "/orbita-despieces")).status, 403);
    assert.equal((await call(base + "/orbita", await signed({ aud: ["other"] }))).status, 403);
    assert.equal((await call(base + "/orbita", await signed({ exp: 1 }))).status, 403);
    assert.equal((await call(base + "/orbita", await signed({}, "none"))).status, 403);
    const valid = await signed();
    const bits = valid.split(".");
    bits[2] = (bits[2][0] === "a" ? "b" : "a") + bits[2].slice(1);
    assert.equal((await call(base + "/orbita", bits.join("."))).status, 403);
    assert.equal((await call(base + "/orbita", valid, "https://zathura-juegos-privado.zathura.workers.dev")).status, 404);
    assert.equal((await call("/juegos/", valid)).status, 404);
    assert.equal(requests.length, 0);
    assert.equal((await call(base, valid)).headers.get("location"), base + "/");
    const former = await call(base + "/orbita", valid);
    assert.equal(former.status, 302);
    assert.equal(former.headers.get("location"), base + "/orbita-despieces");
    const preview = await call(base + "/orbita-despieces", valid);
    assert.equal(preview.status, 200);
    assert.match(preview.headers.get("cache-control"), /no-store/);
    assert.equal(await preview.text(), "contenido privado");
    assert.deepEqual(requests, ["/orbita-despieces.html"]);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
