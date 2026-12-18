const origin = "https://zathura.space";
const base = "/juegos/privado";
const files = new Map([
  [base + "/", "/index.html"],
  [base + "/orbita-despieces", "/orbita-despieces.html"]
]);
const formerOrbita = base + "/orbita";
const algorithm = { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" };
let jwks;

function base64url(value) {
  if (!/^[A-Za-z0-9_-]+$/.test(value)) throw new Error("Base64url inválido");
  return Uint8Array.from(atob(value.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
}

function claims(value) {
  return JSON.parse(new TextDecoder().decode(base64url(value)));
}

function signingKeys(issuer, kid) {
  const now = Date.now();
  if (!jwks || jwks.issuer !== issuer || jwks.until <= now || (jwks.kids && !jwks.kids.has(kid) && jwks.refresh <= now)) {
    const cache = { issuer, until: now + 300_000, refresh: now + 30_000 };
    cache.keys = fetch(new URL("/cdn-cgi/access/certs", issuer)).then(async res => {
      if (!res.ok) throw new Error("Claves no disponibles");
      const data = await res.json();
      cache.kids = new Set(data.keys.map(key => key.kid));
      return data.keys;
    }).catch(error => {
      if (jwks === cache) jwks = undefined;
      throw error;
    });
    jwks = cache;
  }
  return jwks.keys;
}

export async function authorized(token, issuer, audience) {
  if (!token || token.length > 16384 || !issuer || !audience) return false;
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return false;
    const [head, body, signature] = parts;
    const header = claims(head);
    const data = claims(body);
    const now = Date.now() / 1000;
    if (header.alg !== "RS256" || typeof header.kid !== "string" || data.iss !== issuer ||
        !Array.isArray(data.aud) || !data.aud.includes(audience) ||
        !Number.isFinite(data.exp) || data.exp <= now ||
        (data.nbf !== undefined && (!Number.isFinite(data.nbf) || data.nbf > now)) ||
        typeof data.email !== "string" || !data.email) return false;
    const keys = await signingKeys(issuer, header.kid);
    const jwk = keys.find(key => key.kid === header.kid && key.kty === "RSA");
    if (!jwk) return false;
    const publicKey = await crypto.subtle.importKey("jwk", jwk, algorithm, false, ["verify"]);
    return await crypto.subtle.verify(algorithm, publicKey, base64url(signature), new TextEncoder().encode(head + "." + body));
  } catch {
    return false;
  }
}

const privateHeaders = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex, nofollow, noarchive",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "no-referrer"
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.origin !== origin || (url.pathname !== base && url.pathname !== formerOrbita && !files.has(url.pathname))) {
      return new Response("No encontrado", { status: 404, headers: privateHeaders });
    }
    if (!["GET", "HEAD"].includes(request.method)) {
      return new Response(null, { status: 405, headers: { ...privateHeaders, Allow: "GET, HEAD" } });
    }
    if (!await authorized(request.headers.get("Cf-Access-Jwt-Assertion"), env.ACCESS_ISSUER, env.ACCESS_AUD)) {
      return new Response("Acceso restringido", { status: 403, headers: privateHeaders });
    }
    if (url.pathname === base) {
      return new Response(null, { status: 302, headers: { ...privateHeaders, Location: base + "/" } });
    }
    if (url.pathname === formerOrbita) {
      return new Response(null, { status: 302, headers: { ...privateHeaders, Location: base + "/orbita-despieces" } });
    }
    const asset = await env.ASSETS.fetch(new Request(new URL(files.get(url.pathname), origin), { method: request.method }));
    const headers = new Headers(asset.headers);
    for (const [key, value] of Object.entries(privateHeaders)) headers.set(key, value);
    return new Response(asset.body, { status: asset.status, headers });
  }
};

