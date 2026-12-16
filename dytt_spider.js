// FongMi 影视 · QuickJS 爬虫：电影天堂(web.aa4747.lol)
// 用法：配置里 {"type":3,"api":"<本文件URL>","searchable":1,"quickSearch":1,"filterable":1}
import { Spider } from "catvod";

const KEY = "UeFk58Si151OmxqH";                 // 站点前端的 AES-128 密钥
const APPID = "__UNI__687ABC2";
const VERSION = "2.2.5";
const UA = "Mozilla/5.0 (Linux; Android 13; Pixel 5) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
const HOSTS = ["https://api.dyapis.cn"];
const PAGE_SIZE = 20;

const CATS = [
    ["1", "电影"], ["2", "电视剧"], ["3", "综艺"], ["4", "动漫"], ["5", "短剧"],
];

/* ---------------- AES-128-CFB（纯 JS，仅需 AES 加密方向） ---------------- */
const SBOX = new Uint8Array(256);
(function () {
    const exp = new Uint8Array(255), log = new Uint8Array(256);
    let x = 1;
    for (let i = 0; i < 255; i++) {
        exp[i] = x; log[x] = i;
        x = (x ^ ((x << 1) & 0xff) ^ ((x & 0x80) ? 0x1b : 0)) & 0xff;
    }
    const rotl = (v, n) => ((v << n) | (v >> (8 - n))) & 0xff;
    for (let a = 0; a < 256; a++) {
        const inv = a === 0 ? 0 : exp[(255 - log[a]) % 255];
        SBOX[a] = (inv ^ rotl(inv, 1) ^ rotl(inv, 2) ^ rotl(inv, 3) ^ rotl(inv, 4) ^ 0x63) & 0xff;
    }
})();

const RCON = [0x01, 0x02, 0x04, 0x08, 0x10, 0x20, 0x40, 0x80, 0x1b, 0x36];
const xtime = (b) => ((b << 1) ^ ((b & 0x80) ? 0x1b : 0)) & 0xff;

function expandKey(key) {
    const w = new Uint8Array(176);
    w.set(key);
    for (let i = 16, r = 0; i < 176; i += 4) {
        let t0 = w[i - 4], t1 = w[i - 3], t2 = w[i - 2], t3 = w[i - 1];
        if (i % 16 === 0) {
            const tmp = t0;
            t0 = SBOX[t1] ^ RCON[r++]; t1 = SBOX[t2]; t2 = SBOX[t3]; t3 = SBOX[tmp];
        }
        w[i] = w[i - 16] ^ t0; w[i + 1] = w[i - 15] ^ t1;
        w[i + 2] = w[i - 14] ^ t2; w[i + 3] = w[i - 13] ^ t3;
    }
    return w;
}

function encryptBlock(w, input) {
    const s = new Uint8Array(input);
    for (let i = 0; i < 16; i++) s[i] ^= w[i];
    for (let round = 1; round <= 10; round++) {
        const t = new Uint8Array(16);
        for (let c = 0; c < 4; c++) {
            for (let r = 0; r < 4; r++) t[c * 4 + r] = SBOX[s[((c + r) % 4) * 4 + r]];
        }
        s.set(t);
        if (round !== 10) {
            for (let c = 0; c < 4; c++) {
                const a0 = s[c * 4], a1 = s[c * 4 + 1], a2 = s[c * 4 + 2], a3 = s[c * 4 + 3];
                s[c * 4] = xtime(a0) ^ (xtime(a1) ^ a1) ^ a2 ^ a3;
                s[c * 4 + 1] = a0 ^ xtime(a1) ^ (xtime(a2) ^ a2) ^ a3;
                s[c * 4 + 2] = a0 ^ a1 ^ xtime(a2) ^ (xtime(a3) ^ a3);
                s[c * 4 + 3] = (xtime(a0) ^ a0) ^ a1 ^ a2 ^ xtime(a3);
            }
        }
        for (let i = 0; i < 16; i++) s[i] ^= w[round * 16 + i];
    }
    return s;
}

const hexToBytes = (hex) => {
    const out = new Uint8Array(hex.length >> 1);
    for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.substr(i * 2, 2), 16);
    return out;
};
const bytesToHex = (b) => {
    let s = "";
    for (let i = 0; i < b.length; i++) s += (b[i] < 16 ? "0" : "") + b[i].toString(16);
    return s;
};
const enc = (s) => new TextEncoder().encode(s);
const dec = (b) => new TextDecoder("utf-8").decode(b);

function cfb(key, iv, data, encrypt) {
    const w = expandKey(key);
    const out = new Uint8Array(data.length);
    let fb = new Uint8Array(iv);
    for (let off = 0; off < data.length; off += 16) {
        const ks = encryptBlock(w, fb);
        const n = Math.min(16, data.length - off);
        const block = new Uint8Array(16);
        for (let i = 0; i < n; i++) {
            out[off + i] = data[off + i] ^ ks[i];
            block[i] = encrypt ? out[off + i] : data[off + i];
        }
        fb = block;
    }
    return out;
}

const keyBytes = enc(KEY);

/** 站点响应 data: 密文前16位 + IV(32位hex) + 其余密文 */
function decryptData(s) {
    const body = String(s);
    let cipherHex, ivHex;
    if (body.length < 48) {
        cipherHex = body.slice(0, body.length - 32);
        ivHex = body.slice(body.length - 32);
    } else {
        cipherHex = body.slice(0, 16) + body.slice(48);
        ivHex = body.slice(16, 48);
    }
    return JSON.parse(dec(cfb(keyBytes, hexToBytes(ivHex), hexToBytes(cipherHex), false)).replace(/\u0000+$/, ""));
}

function encryptParams(obj) {
    const iv = new Uint8Array(16);
    if (typeof crypto !== "undefined" && crypto.getRandomValues) crypto.getRandomValues(iv);
    else for (let i = 0; i < 16; i++) iv[i] = Math.floor(Math.random() * 256);
    const ct = bytesToHex(cfb(keyBytes, iv, enc(JSON.stringify(obj)), true));
    return ct.slice(0, 16) + bytesToHex(iv) + ct.slice(16);
}

/* ---------------- 工具 ---------------- */
const str = (v) => (v === null || v === undefined ? "" : String(v));
const clean = (v) => str(v).replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
const listOf = (v) => (Array.isArray(v) ? v : []);
const exact = (v) => {
    if (Array.isArray(v)) return v.filter((x) => str(x).trim()).join(",");
    return str(v);
};

/* ---------------- 爬虫主体 ---------------- */
export default class Dytt extends Spider {
    hosts = HOSTS.slice();

    homeContent(filter) {
        const result = {
            class: CATS.map(([type_id, type_name]) => ({ type_id, type_name })),
        };
        if (filter) {
            const filters = {};
            for (const [typeId] of CATS) {
                filters[typeId] = [
                    { key: "area", name: "地区", value: [{ n: "全部", v: "" }, { n: "中国大陆", v: "中国大陆" }, { n: "美国", v: "美国" }, { n: "日本", v: "日本" }, { n: "韩国", v: "韩国" }, { n: "中国香港", v: "中国香港" }, { n: "中国台湾", v: "中国台湾" }, { n: "英国", v: "英国" }, { n: "法国", v: "法国" }, { n: "其他", v: "其他" }] },
                    { key: "year", name: "年份", value: [{ n: "全部", v: "" }, { n: "2026", v: "2026" }, { n: "2025", v: "2025" }, { n: "2024", v: "2024" }, { n: "2023", v: "2023" }, { n: "2022", v: "2022" }, { n: "2021", v: "2021" }, { n: "2020", v: "2020" }, { n: "更早", v: "2019" }] },
                    { key: "class", name: "类型", value: [{ n: "全部", v: "" }, { n: "剧情", v: "剧情" }, { n: "喜剧", v: "喜剧" }, { n: "动作", v: "动作" }, { n: "爱情", v: "爱情" }, { n: "科幻", v: "科幻" }, { n: "悬疑", v: "悬疑" }, { n: "恐怖", v: "恐怖" }, { n: "惊悚", v: "惊悚" }, { n: "犯罪", v: "犯罪" }, { n: "动画", v: "动画" }, { n: "纪录片", v: "纪录片" }, { n: "真人秀", v: "真人秀" }, { n: "短剧", v: "短剧" }] },
                    { key: "sort", name: "排序", value: [{ n: "默认", v: "" }, { n: "最多播放", v: "hits" }, { n: "最高评分", v: "score" }] },
                ];
            }
            result.filters = filters;
        }
        return result;
    }

    async init(extend) { }

    async categoryContent(tid, pg, filter, extend) {
        const page = Math.max(1, parseInt(pg, 10) || 1);
        const ext = extend && typeof extend === "object" ? extend : {};
        const data = await this.api("/api/app/vodList", {
            type: str(tid) || "",
            area: str(ext.area),
            year: str(ext.year),
            class: str(ext.class),
            lang: str(ext.lang),
            sort: str(ext.sort),
            page,
            limit: PAGE_SIZE,
        });
        const items = listOf(data.list).map((v) => this.toVod(v));
        return {
            page,
            pagecount: Math.max(1, parseInt(data.page_total, 10) || 1),
            limit: PAGE_SIZE,
            total: parseInt(data.count || data.total, 10) || items.length,
            list: items,
        };
    }

    async searchContent(key, quick, pg = "1") {
        const page = Math.max(1, parseInt(pg, 10) || 1);
        const data = await this.api("/api/app/searchList", { wd: str(key).trim(), page, limit: PAGE_SIZE });
        const items = listOf(data.list).map((v) => this.toVod(v));
        return { page, pagecount: Math.max(1, parseInt(data.page_total, 10) || 1), limit: PAGE_SIZE, total: items.length, list: items };
    }

    async detailContent(ids) {
        const out = [];
        for (const raw of listOf(ids)) {
            const id = str(raw).trim();
            if (!id) continue;
            const d = await this.api("/api/vod/details", { id });
            const vod = this.toVod(d);
            const flags = [], urls = [];
            const used = new Set();
            for (const line of listOf(d.vod_play_url)) {
                if (!line || typeof line !== "object") continue;
                let eps = listOf(line.list).filter((e) => e && e.url);
                if (!eps.length && line.key) {
                    try {
                        const got = await this.api("/api/vod/play", { id, player: line.key }, "POST");
                        eps = listOf(got.list).filter((e) => e && e.url);
                    } catch (e) { eps = []; }
                }
                if (!eps.length) continue;
                let name = clean(line.name) || str(line.key);
                if (used.has(name)) name = name + (used.size + 1);
                used.add(name);
                flags.push(name);
                urls.push(eps.map((e, i) => `${clean(e.name) || "第" + (i + 1) + "集"}$${e.url}`).join("#"));
            }
            if (flags.length) {
                vod.vod_play_from = flags.join("$$$");
                vod.vod_play_url = urls.join("$$$");
            }
            out.push(vod);
        }
        return { list: out };
    }

    playerContent(flag, id, vipFlags) {
        const url = str(id).trim();
        return { parse: 0, jx: 0, url, header: { "User-Agent": UA } };
    }

    /* ---------------- 内部 ---------------- */
    toVod(v) {
        const typeId = str(v.type_id);
        const names = { "1": "电影", "2": "电视剧", "3": "综艺", "4": "动漫", "5": "短剧", "6": "福利", "201": "韩剧" };
        return {
            vod_id: str(v.vod_id || v.id),
            vod_name: clean(v.vod_name || v.name),
            vod_pic: str(v.vod_pic || v.pic),
            vod_remarks: clean(v.vod_remarks || v.remarks),
            type_name: names[typeId] || clean(v.type_name_1 || v.type_name),
            vod_year: str(v.vod_year),
            vod_area: str(v.vod_area),
            vod_director: exact(v.vod_director),
            vod_actor: exact(v.vod_actor),
            vod_content: clean(v.vod_content || v.vod_blurb),
        };
    }

    async api(path, params, method = "GET") {
        const body = Object.assign({ appid: APPID, version: VERSION, versionCode: "1", platform: "1101" }, params || {});
        let lastErr = null;
        for (const host of this.hosts) {
            try {
                let res;
                if (method === "GET") {
                    const q = Object.keys(body)
                        .filter((k) => body[k] !== null && body[k] !== undefined && body[k] !== "")
                        .map((k) => encodeURIComponent(k) + "=" + encodeURIComponent(body[k]))
                        .join("&");
                    res = await this.net.req(host + path + "?" + q, { headers: { "User-Agent": UA, accept: "application/json, text/plain, */*" } });
                } else {
                    res = await this.net.req(host + path, {
                        method: "POST",
                        data: { data: encryptParams(body) },
                        postType: "form",
                        headers: { "User-Agent": UA, accept: "application/json, text/plain, */*" },
                    });
                }
                if (res && res.error) throw new Error(str(res.error));
                if (res && res.code && Number(res.code) !== 200) throw new Error("HTTP " + res.code);
                const json = JSON.parse(res.content);
                if (typeof json.data === "string") json.data = decryptData(json.data);
                if (Number(json.code) !== 1 && Number(json.status) !== 1) throw new Error(str(json.msg) || "接口返回失败");
                return json.data || {};
            } catch (e) {
                lastErr = e;
            }
        }
        throw lastErr || new Error("接口请求失败");
    }
}
