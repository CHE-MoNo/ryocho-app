{
// 合言葉の画面（gate.js）と sw.js の両方に、組み立てのときに書き込む共通の部分
const V = {"name":"ryocho-2449dbcbe369","data":"./data-2449dbcbe369.bin","salt":"9d1c4b7ae0f2563881b6c93fd47e0a25","iter":600000}; // name 版の名前、data 暗号にした中身、salt と iter 鍵の作り方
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
const $ = q => document.querySelector(q), say = t => { $("#say").textContent = t; };
const home = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
$("#add").hidden = home; $("#here").open = home; if (home) { $("#here summary").hidden = true; }
$("form").onsubmit = async e => {
  e.preventDefault(); const words = $("#words").value.trim(); if (!words) return say("合言葉を入れてください。");
  $("#go").disabled = true; say("開いています。初めは少し時間がかかります。");
  try {
    if (!navigator.serviceWorker || !crypto.subtle) throw Object.assign(new Error("old"), { old: true });
    const bits = await makeKey(words); await unseal(bits); await (await caches.open(KEY)).put("./key", new Response(bits));
    const reg = await navigator.serviceWorker.register("./sw.js"); await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) await new Promise(ok => { navigator.serviceWorker.addEventListener("controllerchange", ok, { once: true }); setTimeout(ok, 3000); });
    location.reload();
  } catch (x) {
    console.warn(x); $("#go").disabled = false;
    say(x.wrong ? "合言葉が違います。もう一度確かめてください。" : x.old ? "このブラウザーでは開けません。iPhoneのSafariで、プライベートブラウズをオフにして開いてください。" : "読み込めませんでした。電波のある所で、もう一度押してください。");
  }
};
}
