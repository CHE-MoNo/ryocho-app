// 合言葉の画面（gate.js）と sw.js の両方に、組み立てのときに書き込む共通の部分
const V = {"name":"ryocho-6b619603d636","data":"./data-6b619603d636.bin","salt":"9d1c4b7ae0f2563881b6c93fd47e0a25","iter":600000}; // name 版の名前、data 暗号にした中身、salt と iter 鍵の作り方
const KEY = "ryocho-key", unhex = s => Uint8Array.from(s.match(/../g), h => parseInt(h, 16));
// 打ちまちがいになりにくいよう、全角、大文字、空白、横線の違いは気にしない
const makeKey = async words => crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: unhex(V.salt), iterations: V.iter }, await crypto.subtle.importKey("raw", new TextEncoder().encode(words.normalize("NFKC").toLowerCase().replace(/[^a-z0-9]/g, "")), "PBKDF2", false, ["deriveBits"]), 256);
// 中身を読み取り、このスマホの中に置く。鍵が違うときは wrong を付けて失敗する
const unseal = async bits => {
  const r = await fetch(V.data, { cache: "no-cache" }); if (!r.ok) throw new Error("status " + r.status);
  const all = new Uint8Array(await r.arrayBuffer()), key = await crypto.subtle.importKey("raw", bits, "AES-GCM", false, ["decrypt"]);
  let b; try { b = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: all.subarray(0, 12) }, key, all.subarray(12))); } catch { throw Object.assign(new Error("wrong"), { wrong: true }); }
  const n = new DataView(b.buffer).getUint32(0), list = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n))); let at = 4 + n;
  const c = await caches.open(V.name);
  for (const [path, type, size] of list) { await c.put(new Request(path), new Response(b.slice(at, at + size), { headers: { "content-type": type, "content-length": String(size) } })); at += size; }
};
// 読み取った中身を、通信なしでも出す。新しい版は、前に入れた合言葉の鍵で読み取る
self.addEventListener("install", e => e.waitUntil((async () => {
  if (await (await caches.open(V.name)).match("./")) return;
  const k = await (await caches.open(KEY)).match("./key"); if (k) await unseal(await k.arrayBuffer()); // 鍵がなければ、合言葉の画面を出す
})()));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(L => Promise.all(L.filter(n => n.startsWith("ryocho-") && n !== V.name && n !== KEY).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url); if (e.request.method !== "GET" || u.origin !== location.origin) return;
  e.respondWith(caches.open(V.name).then(c => c.match(e.request.mode === "navigate" ? "./" : e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
