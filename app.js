"use strict";
/* Solana Signal — token due-diligence agent.
   Modes: sample (illustrative), geckoterminal (keyless live), coingecko (visitor's Demo key).
   Every figure in the brief carries its source endpoint + fetch timestamp. */

const $ = (s) => document.querySelector(s);
const nowISO = () => new Date().toISOString();
const fmtUSD = (n) => {
  if (n == null || !isFinite(n)) return "—";
  const a = Math.abs(n);
  if (a >= 1e9) return "$" + (n / 1e9).toFixed(2) + "B";
  if (a >= 1e6) return "$" + (n / 1e6).toFixed(2) + "M";
  if (a >= 1e3) return "$" + (n / 1e3).toFixed(1) + "K";
  return "$" + n.toFixed(2);
};
const fmtPrice = (n) => {
  if (n == null || !isFinite(n)) return "—";
  if (n >= 1) return "$" + n.toFixed(4);
  if (n >= 0.01) return "$" + n.toFixed(5);
  return "$" + n.toPrecision(3);
};
const fmtNum = (n) => (n == null || !isFinite(n)) ? "—" : Math.round(n).toLocaleString("en-US");
const fmtPct = (n) => (n == null || !isFinite(n)) ? "—" : (n > 0 ? "+" : "") + n.toFixed(1) + "%";
const pctClass = (n) => n == null ? "" : (n >= 0 ? "pos" : "neg");
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/* ---------- deterministic sample OHLCV ---------- */
function sampleOhlcv(t) {
  let seed = t.ohlcvSeed * 2654435761 % 4294967296;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
  const out = []; let p = t.priceUsd / Math.exp(t.ohlcvDrift * 168);
  const t0 = Date.now() - 168 * 3600e3;
  for (let i = 0; i < 168; i++) {
    const o = p; const shock = (rnd() - 0.5) * 2 * t.ohlcvVol;
    p = Math.max(p * Math.exp(t.ohlcvDrift + shock), t.priceUsd * 0.02);
    const h = Math.max(o, p) * (1 + rnd() * t.ohlcvVol * 0.6);
    const l = Math.min(o, p) * (1 - rnd() * t.ohlcvVol * 0.6);
    out.push([Math.floor((t0 + i * 3600e3) / 1000), o, h, l, p, t.volume24hUsd / 24 * (0.4 + rnd())]);
  }
  // pin last close to the quoted price so cross-checks stay honest
  out[out.length - 1][4] = t.priceUsd;
  return out;
}

/* ---------- API clients ---------- */
const GT_BASE = "https://api.geckoterminal.com/api/v2";
const CG_BASE = "https://api.coingecko.com/api/v3/onchain";

async function fetchJSON(url, headers) {
  let res;
  try { res = await fetch(url, { headers: headers || {} }); }
  catch (e) { throw new Error("Network error reaching " + new URL(url).host + " (offline, or the request was blocked). " + e.message); }
  if (res.status === 401 || res.status === 403)
    throw new Error("API rejected the key (HTTP " + res.status + "). Check the Demo key is correct and active, or switch to the no-key GeckoTerminal mode.");
  if (res.status === 404)
    throw new Error("Token not found (HTTP 404). Check the mint address — the token may have no DEX pools indexed yet.");
  if (res.status === 429)
    throw new Error("Rate limited (HTTP 429). The free Demo plan allows ~30 calls/min — wait a minute and re-run.");
  if (!res.ok) throw new Error("API error HTTP " + res.status + " from " + new URL(url).host + ".");
  return res.json();
}

function parseTokenPayload(tokJson, infoJson, ohlcvJson, endpoints, mode) {
  const a = tokJson.data.attributes || {};
  const included = tokJson.included || [];
  const pools = included.filter((x) => x.type === "pool").map((x) => {
    const p = x.attributes || {};
    const created = p.pool_created_at ? new Date(p.pool_created_at).getTime() : null;
    return {
      address: x.id.replace(/^solana_/, ""),
      name: p.name || "pool",
      dex: (x.relationships && x.relationships.dex && x.relationships.dex.data.id) || "",
      reserveUsd: num(p.reserve_in_usd),
      volume24hUsd: num(p.volume_usd && p.volume_usd.h24),
      buys24h: num(p.transactions && p.transactions.h24 && p.transactions.h24.buys),
      sells24h: num(p.transactions && p.transactions.h24 && p.transactions.h24.sells),
      ageDays: created ? (Date.now() - created) / 86400e3 : null,
      priceUsd: num(p.base_token_price_usd)
    };
  }).sort((x, y) => (y.reserveUsd || 0) - (x.reserveUsd || 0));

  const ia = (infoJson && infoJson.data && infoJson.data.attributes) || {};
  const holders = ia.holders || {};
  const dist = holders.distribution_percentage || {};
  const ohlcv = ohlcvJson && ohlcvJson.data && ohlcvJson.data.attributes
    ? (ohlcvJson.data.attributes.ohlcv_list || []).slice().reverse() : [];

  return {
    mode, fetchedAt: nowISO(),
    mint: a.address || "", name: a.name || "Unknown token", symbol: a.symbol || "?",
    image: a.image_url || "",
    priceUsd: num(a.price_usd), fdvUsd: num(a.fdv_usd), marketCapUsd: num(a.market_cap_usd),
    totalReserveUsd: num(a.total_reserve_in_usd),
    volume24hUsd: num(a.volume_usd && a.volume_usd.h24),
    change: {
      h1: num(a.price_change_percentage && a.price_change_percentage.h1),
      h6: num(a.price_change_percentage && a.price_change_percentage.h6),
      h24: num(a.price_change_percentage && a.price_change_percentage.h24)
    },
    gtScore: num(ia.gt_score),
    holders: num(holders.count),
    top10Pct: num(dist.top_10),
    mintAuthority: ia.mint_authority ?? null,
    freezeAuthority: ia.freeze_authority ?? null,
    honeypot: ia.is_honeypot ?? null,
    devHoldingPct: num(ia.dev_holding_percentage),
    pools, ohlcv, endpoints
  };
}
const num = (v) => { const n = parseFloat(v); return isFinite(n) ? n : null; };

async function fetchLive(mint, mode, key, step) {
  const base = mode === "coingecko" ? CG_BASE : GT_BASE;
  const headers = mode === "coingecko" ? { "x-cg-demo-api-key": key } : {};
  const ep = {};
  step("fetch-token", "Fetching token market data…");
  ep.token = "GET " + base + "/networks/solana/tokens/" + mint + "?include=top_pools";
  const tok = await fetchJSON(base + "/networks/solana/tokens/" + encodeURIComponent(mint) + "?include=top_pools", headers);
  step("fetch-token", "Token market data received.", true);

  step("fetch-info", "Fetching token info (holders, authorities, GT score)…");
  ep.info = "GET " + base + "/networks/solana/tokens/" + mint + "/info";
  let info = null;
  try { info = await fetchJSON(base + "/networks/solana/tokens/" + encodeURIComponent(mint) + "/info", headers); step("fetch-info", "Token info received.", true); }
  catch (e) { step("fetch-info", "Token info unavailable: " + e.message + " Brief will label those fields missing.", true, true); }

  const pools = (tok.included || []).filter((x) => x.type === "pool")
    .sort((x, y) => (num(y.attributes.reserve_in_usd) || 0) - (num(x.attributes.reserve_in_usd) || 0));
  let ohlcv = null;
  if (pools.length) {
    const poolAddr = pools[0].id.replace(/^solana_/, "");
    step("fetch-ohlcv", "Fetching hourly OHLCV for deepest pool…");
    ep.ohlcv = "GET " + base + "/networks/solana/pools/" + poolAddr + "/ohlcv/hour?limit=168";
    try { ohlcv = await fetchJSON(base + "/networks/solana/pools/" + poolAddr + "/ohlcv/hour?limit=168", headers); step("fetch-ohlcv", "OHLCV received (" + ((ohlcv.data.attributes.ohlcv_list || []).length) + " hourly candles).", true); }
    catch (e) { step("fetch-ohlcv", "OHLCV unavailable: " + e.message, true, true); }
  }
  return parseTokenPayload(tok, info, ohlcv, ep, mode);
}

function sampleToken(mint) {
  const t = window.SAMPLE_TOKENS.find((x) => x.mint === mint) || window.SAMPLE_TOKENS[0];
  return {
    ...t, mode: "sample", fetchedAt: nowISO(), ohlcv: sampleOhlcv(t),
    endpoints: {
      token: "SAMPLE dataset (illustrative) — mirrors GET /onchain/networks/solana/tokens/{mint}?include=top_pools",
      info: "SAMPLE dataset (illustrative) — mirrors GET /onchain/networks/solana/tokens/{mint}/info",
      ohlcv: "SAMPLE dataset (illustrative) — mirrors GET /onchain/networks/solana/pools/{pool}/ohlcv/hour"
    }
  };
}

/* ---------- risk rubric (public, deterministic, 0–100) ---------- */
function scoreRisk(t) {
  const f = [];
  const add = (name, max, pts, evidence) => f.push({ name, max, pts: Math.min(pts, max), evidence });

  let auth = 0; const authEv = [];
  if (t.mintAuthority) { auth += 8; authEv.push("mint authority active (" + t.mintAuthority + ")"); } else authEv.push("mint authority renounced/none");
  if (t.freezeAuthority) { auth += 8; authEv.push("freeze authority active (" + t.freezeAuthority + ")"); } else authEv.push("freeze authority renounced/none");
  if (t.honeypot) { auth = 16; authEv.push("HONEYPOT flag set"); }
  add("Mint / freeze authority", 16, auth, authEv.join("; "));

  const liq = t.totalReserveUsd;
  add("Liquidity (total reserve)", 20,
    liq == null ? 20 : liq <= 25e3 ? 20 : liq <= 100e3 ? 15 : liq <= 500e3 ? 10 : liq <= 2e6 ? 5 : 0,
    liq == null ? "missing — scored maximum" : fmtUSD(liq) + " across " + t.pools.length + " pool(s)");

  const top10 = t.top10Pct;
  add("Holder concentration (top 10)", 15,
    top10 == null ? 15 : top10 >= 80 ? 15 : top10 >= 60 ? 11 : top10 >= 40 ? 7 : top10 >= 25 ? 3 : 0,
    top10 == null ? "missing — scored maximum" : "top 10 hold " + top10.toFixed(1) + "%");

  const hc = t.holders;
  add("Holder count", 8,
    hc == null ? 8 : hc < 500 ? 8 : hc < 2000 ? 6 : hc < 10000 ? 4 : hc < 50000 ? 2 : 0,
    hc == null ? "missing — scored maximum" : fmtNum(hc) + " holders");

  const age = t.pools.length ? Math.max(...t.pools.map((p) => p.ageDays ?? 0)) : null;
  add("Oldest pool age", 10,
    age == null ? 10 : age <= 7 ? 10 : age <= 30 ? 7 : age <= 90 ? 4 : 0,
    age == null ? "missing — scored maximum" : Math.floor(age) + " days");

  let dd = null;
  if (t.ohlcv && t.ohlcv.length > 2) {
    const hi = Math.max(...t.ohlcv.map((c) => c[2]));
    const last = t.ohlcv[t.ohlcv.length - 1][4];
    if (hi > 0) dd = Math.max(0, (1 - last / hi) * 100);
  }
  const volBasis = dd != null ? dd : Math.abs(t.change.h24 || 0);
  add("Volatility (drawdown from 7d high)", 12,
    volBasis >= 70 ? 12 : volBasis >= 50 ? 9 : volBasis >= 30 ? 6 : volBasis >= 15 ? 3 : 0,
    dd != null ? dd.toFixed(1) + "% below 7-day high" : "no OHLCV — used |24h change| " + volBasis.toFixed(1) + "%");

  const ratio = (t.volume24hUsd != null && liq) ? t.volume24hUsd / liq : null;
  add("Volume / liquidity churn", 9,
    ratio == null ? 9 : ratio > 3 ? 9 : ratio > 1.5 ? 6 : ratio > 0.75 ? 3 : 0,
    ratio == null ? "missing — scored maximum" : "24h volume is " + ratio.toFixed(2) + "× total liquidity");

  const gt = t.gtScore;
  add("GeckoTerminal trust score", 10,
    gt == null ? 10 : gt < 30 ? 10 : gt < 50 ? 7 : gt < 70 ? 4 : gt < 85 ? 2 : 0,
    gt == null ? "missing — scored maximum" : "GT score " + gt.toFixed(1) + " / 100");

  const total = f.reduce((s, x) => s + x.pts, 0);
  const band = total < 20 ? ["Low observed risk", "var(--green)"] : total < 45 ? ["Moderate risk", "var(--amber)"]
    : total < 70 ? ["High risk", "#ff8a5c"] : ["Extreme risk", "var(--red)"];
  return { total, band: band[0], color: band[1], factors: f, drawdown: dd, volRatio: ratio };
}

/* ---------- cross-checks ---------- */
function crossChecks(t) {
  const checks = [];
  const deep = t.pools[0];
  if (deep && deep.priceUsd && t.priceUsd) {
    const dev = Math.abs(deep.priceUsd / t.priceUsd - 1) * 100;
    checks.push({ ok: dev < 2, meh: dev >= 2 && dev < 8,
      text: "Aggregated price " + fmtPrice(t.priceUsd) + " vs deepest-pool price " + fmtPrice(deep.priceUsd) +
        " — deviation " + dev.toFixed(2) + "%" + (dev < 2 ? " (consistent)" : dev < 8 ? " (noticeable gap — thin or fragmented liquidity)" : " (large gap — price discovery is unreliable)") });
  }
  if (t.fdvUsd && t.marketCapUsd) {
    const r = t.fdvUsd / t.marketCapUsd;
    checks.push({ ok: r < 1.5, meh: r >= 1.5 && r < 3,
      text: "FDV / market cap = " + r.toFixed(2) + "×" + (r < 1.5 ? " (most supply already circulating)" : " (large uncirculated supply — future dilution overhang)") });
  }
  if (deep && deep.buys24h != null && deep.sells24h != null) {
    const tot = deep.buys24h + deep.sells24h;
    const sellShare = tot ? deep.sells24h / tot * 100 : 0;
    checks.push({ ok: sellShare < 55, meh: sellShare >= 55 && sellShare < 65,
      text: "Deepest pool 24h trades: " + fmtNum(deep.buys24h) + " buys vs " + fmtNum(deep.sells24h) + " sells (" +
        sellShare.toFixed(0) + "% sells)" + (sellShare >= 65 ? " — heavy sell pressure" : sellShare >= 55 ? " — mild sell pressure" : " — balanced flow") });
  }
  if (t.devHoldingPct != null)
    checks.push({ ok: t.devHoldingPct < 5, meh: t.devHoldingPct >= 5 && t.devHoldingPct < 15,
      text: "Developer holding " + t.devHoldingPct.toFixed(1) + "% of supply" + (t.devHoldingPct >= 15 ? " — insiders can move the market alone" : "") });
  return checks;
}

/* ---------- charts (hand-rolled canvas, no CDN) ---------- */
function drawPriceChart(canvas, ohlcv) {
  const dpr = window.devicePixelRatio || 1;
  const W = canvas.clientWidth, H = canvas.clientHeight;
  canvas.width = W * dpr; canvas.height = H * dpr;
  const ctx = canvas.getContext("2d"); ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, W, H);
  if (!ohlcv || ohlcv.length < 2) { ctx.fillStyle = "#93a2bd"; ctx.fillText("No OHLCV data", 16, 28); return; }
  const closes = ohlcv.map((c) => c[4]);
  const min = Math.min(...closes), max = Math.max(...closes), pad = (max - min) * 0.08 || max * 0.01;
  const X = (i) => 8 + (W - 16) * i / (closes.length - 1);
  const Y = (v) => H - 22 - (H - 44) * (v - min + pad) / (max - min + 2 * pad);
  ctx.strokeStyle = "#24304a"; ctx.fillStyle = "#93a2bd"; ctx.font = "11px system-ui";
  for (let g = 0; g <= 3; g++) {
    const v = min + (max - min) * g / 3, y = Y(v);
    ctx.beginPath(); ctx.moveTo(8, y); ctx.lineTo(W - 8, y); ctx.stroke();
    ctx.fillText(fmtPrice(v), 10, y - 4);
  }
  const up = closes[closes.length - 1] >= closes[0];
  ctx.beginPath();
  closes.forEach((v, i) => i ? ctx.lineTo(X(i), Y(v)) : ctx.moveTo(X(i), Y(v)));
  ctx.strokeStyle = up ? "#2ee6a8" : "#ff5c6c"; ctx.lineWidth = 2; ctx.stroke();
  ctx.lineTo(X(closes.length - 1), H - 22); ctx.lineTo(X(0), H - 22); ctx.closePath();
  ctx.fillStyle = up ? "rgba(46,230,168,.12)" : "rgba(255,92,108,.12)"; ctx.fill();
  ctx.fillStyle = "#93a2bd";
  ctx.fillText(new Date(ohlcv[0][0] * 1000).toISOString().slice(0, 10), 8, H - 6);
  const last = new Date(ohlcv[ohlcv.length - 1][0] * 1000).toISOString().slice(0, 16).replace("T", " ");
  ctx.fillText(last + " UTC", W - 118, H - 6);
}
function drawLiquidityChart(canvas, pools) {
  const dpr = window.devicePixelRatio || 1;
  const W = canvas.clientWidth, H = canvas.clientHeight;
  canvas.width = W * dpr; canvas.height = H * dpr;
  const ctx = canvas.getContext("2d"); ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, W, H);
  if (!pools.length) { ctx.fillStyle = "#93a2bd"; ctx.fillText("No pools", 16, 28); return; }
  const top = pools.slice(0, 6), max = Math.max(...top.map((p) => p.reserveUsd || 0)) || 1;
  const bh = Math.min(30, (H - 20) / top.length - 10);
  ctx.font = "12px system-ui";
  top.forEach((p, i) => {
    const y = 14 + i * (bh + 12), w = (W - 210) * (p.reserveUsd || 0) / max;
    ctx.fillStyle = "#93a2bd"; ctx.fillText((p.name + " · " + p.dex).slice(0, 26), 8, y + bh - 6);
    ctx.fillStyle = i === 0 ? "#9945ff" : "#2b3c5f";
    ctx.beginPath(); ctx.roundRect(170, y, Math.max(w, 3), bh, 5); ctx.fill();
    ctx.fillStyle = "#e8edf7"; ctx.fillText(fmtUSD(p.reserveUsd), 176 + Math.max(w, 3), y + bh - 6);
  });
}

/* ---------- memo ---------- */
function buildMemo(t, risk, checks) {
  const src = t.mode === "sample" ? "the sample dataset (illustrative, not live)" :
    t.mode === "coingecko" ? "the CoinGecko API" : "the GeckoTerminal public API (CoinGecko onchain)";
  const lines = [];
  lines.push(t.name + " (" + t.symbol + ") trades at " + fmtPrice(t.priceUsd) +
    " with " + fmtUSD(t.totalReserveUsd) + " of DEX liquidity and " + fmtUSD(t.volume24hUsd) +
    " of 24h volume, per " + src + " at " + t.fetchedAt + ". The agent scores it " + risk.total +
    "/100 — " + risk.band.toLowerCase() + " — under the public rubric below.");
  const worst = risk.factors.filter((f) => f.pts >= f.max * 0.6 && f.pts > 0);
  if (worst.length)
    lines.push("The score is driven by: " + worst.map((f) => f.name.toLowerCase() + " (" + f.evidence + ", +" + f.pts + " pts)").join("; ") + ".");
  else
    lines.push("No single factor dominates the score; the usual rug vectors (live authorities, thin liquidity, concentrated holders) are not present in this snapshot.");
  const bad = checks.filter((c) => !c.ok && !c.meh);
  if (bad.length) lines.push("Cross-check warnings: " + bad.map((c) => c.text).join(" "));
  lines.push(risk.total < 20 ? "Verdict: structurally sound on current data. Still size positions for crypto volatility — a clean brief is not a guarantee."
    : risk.total < 45 ? "Verdict: tradeable only with eyes open. The flags above are the position-sizing input, not fine print."
    : risk.total < 70 ? "Verdict: high-risk. Any exposure should be sized as a lottery ticket, with an exit plan before entry."
    : "Verdict: extreme-risk profile. The data shows multiple classic rug vectors at once; the agent would not touch it.");
  return lines;
}

/* ---------- brief rendering ---------- */
let current = null;
function stat(k, v, src, cls) {
  return `<div class="stat"><div class="k">${k}</div><div class="v ${cls || ""}">${v}</div><div class="src">${esc(src)}</div></div>`;
}
function renderBrief(t, risk, checks, comparables, diff) {
  const ep = t.endpoints, at = " · " + t.fetchedAt;
  const memo = buildMemo(t, risk, checks);
  const flags = [];
  if (t.honeypot) flags.push(["bad", "🚨 Honeypot flag is set — sells may be blocked."]);
  if (t.mintAuthority) flags.push(["bad", "⚠️ Mint authority is still active — supply can be inflated at will."]);
  if (t.freezeAuthority) flags.push(["meh", "⚠️ Freeze authority is still active — wallets can be frozen."]);
  if (!t.mintAuthority && !t.freezeAuthority && !t.honeypot) flags.push(["ok", "✅ Mint and freeze authorities renounced; no honeypot flag."]);
  if (t.totalReserveUsd != null && t.totalReserveUsd < 50000) flags.push(["bad", "⚠️ Liquidity under $50K — a single mid-size sell can crater the price."]);
  if (t.top10Pct != null && t.top10Pct >= 60) flags.push(["bad", "⚠️ Top 10 holders control " + t.top10Pct.toFixed(1) + "% — coordinated exit risk."]);
  if (t.gtScore != null && t.gtScore < 40) flags.push(["meh", "⚠️ GeckoTerminal trust score is low (" + t.gtScore.toFixed(1) + "/100)."]);

  $("#brief").innerHTML = `
  <section class="panel">
    <div class="brief-head">
      <div class="token-id">
        ${t.image ? `<img src="${esc(t.image)}" alt="">` : `<span class="logo">🪙</span>`}
        <div>
          <h2>${esc(t.name)} <span class="badge ${t.mode === "sample" ? "sample" : "live"}">${t.mode === "sample" ? "Sample data" : "Live"}</span></h2>
          <div class="mint-line">${esc(t.mint)}</div>
          <div class="src-note">Brief generated ${t.fetchedAt} · source: ${t.mode === "sample" ? "illustrative sample dataset" : t.mode === "coingecko" ? "CoinGecko API (your key)" : "GeckoTerminal public API"}</div>
        </div>
      </div>
      <div class="score-box">
        <div class="score-num" style="color:${risk.color}">${risk.total}</div>
        <div class="score-label">Risk score / 100<br>${risk.band}</div>
        <div class="score-bar"><div class="score-pin" style="left:${risk.total}%"></div></div>
      </div>
    </div>
    ${diff ? `<div class="flag ${diff.riskDelta > 5 ? "bad" : diff.riskDelta < -5 ? "ok" : "meh"}" style="margin-top:14px">🔁 Since your saved brief (${diff.at}): price ${fmtPct(diff.priceDelta)}, liquidity ${fmtPct(diff.liqDelta)}, holders ${diff.holderDelta >= 0 ? "+" : ""}${fmtNum(diff.holderDelta)}, risk ${diff.riskDelta >= 0 ? "+" : ""}${diff.riskDelta} pts.</div>` : ""}
    <div class="grid">
      ${stat("Price", fmtPrice(t.priceUsd), ep.token + at)}
      ${stat("24h change", fmtPct(t.change.h24), ep.token + at, pctClass(t.change.h24))}
      ${stat("Liquidity (reserve)", fmtUSD(t.totalReserveUsd), ep.token + at)}
      ${stat("24h volume", fmtUSD(t.volume24hUsd), ep.token + at)}
      ${stat("Market cap", fmtUSD(t.marketCapUsd), ep.token + at)}
      ${stat("FDV", fmtUSD(t.fdvUsd), ep.token + at)}
      ${stat("Holders", fmtNum(t.holders), ep.info + at)}
      ${stat("Top-10 share", t.top10Pct == null ? "—" : t.top10Pct.toFixed(1) + "%", ep.info + at)}
      ${stat("GT trust score", t.gtScore == null ? "—" : t.gtScore.toFixed(1) + " / 100", ep.info + at)}
      ${stat("1h / 6h change", fmtPct(t.change.h1) + " / " + fmtPct(t.change.h6), ep.token + at, pctClass(t.change.h6))}
    </div>
    <h3>Risk flags</h3>
    <div class="flags">${flags.map(([c, x]) => `<div class="flag ${c}">${x}</div>`).join("")}</div>
    <h3>Agent memo</h3>
    <div class="memo">${memo.map((p) => `<p>${esc(p)}</p>`).join("")}</div>
    <div class="two-col">
      <div><h3>Price — last 7 days (hourly)</h3><canvas class="chart" id="price-chart"></canvas>
        <div class="src-note">${esc(ep.ohlcv || "OHLCV unavailable")}${at}</div></div>
      <div><h3>Liquidity by pool</h3><canvas class="chart" id="liq-chart"></canvas>
        <div class="src-note">${esc(ep.token)}${at}</div></div>
    </div>
    <h3>Top pools</h3>
    <table><thead><tr><th>Pool</th><th>DEX</th><th class="num">Reserve</th><th class="num">24h volume</th><th class="num">Buys / sells 24h</th><th class="num">Age</th></tr></thead>
    <tbody>${t.pools.slice(0, 6).map((p) => `<tr><td>${esc(p.name)}</td><td>${esc(p.dex)}</td><td class="num">${fmtUSD(p.reserveUsd)}</td><td class="num">${fmtUSD(p.volume24hUsd)}</td><td class="num">${fmtNum(p.buys24h)} / ${fmtNum(p.sells24h)}</td><td class="num">${p.ageDays == null ? "—" : Math.floor(p.ageDays) + "d"}</td></tr>`).join("") || '<tr><td colspan="6">No pools returned.</td></tr>'}</tbody></table>
    <h3>Cross-checks</h3>
    <div class="flags">${checks.map((c) => `<div class="flag ${c.ok ? "ok" : c.meh ? "meh" : "bad"}">${c.ok ? "✅" : "⚠️"} ${esc(c.text)}</div>`).join("") || '<div class="flag meh">Not enough data to cross-check.</div>'}</div>
    <h3>Score breakdown</h3>
    <table><thead><tr><th>Factor</th><th>Evidence</th><th class="num">Points</th></tr></thead>
    <tbody>${risk.factors.map((f) => `<tr><td>${f.name}</td><td>${esc(f.evidence)}</td><td class="num"><b>${f.pts}</b> / ${f.max}</td></tr>`).join("")}</tbody></table>
    ${comparables.length ? `<h3>Comparables (similar liquidity, Solana)</h3>
    <table><thead><tr><th>Token</th><th class="num">Price</th><th class="num">Liquidity</th><th class="num">24h volume</th><th class="num">24h change</th></tr></thead>
    <tbody>${comparables.map((c) => `<tr><td>${esc(c.name)}</td><td class="num">${fmtPrice(c.priceUsd)}</td><td class="num">${fmtUSD(c.totalReserveUsd)}</td><td class="num">${fmtUSD(c.volume24hUsd)}</td><td class="num ${pctClass(c.change24h)}">${fmtPct(c.change24h)}</td></tr>`).join("")}</tbody></table>
    <div class="src-note">Comparables source: ${esc(t.comparablesSource || "")}${at}</div>` : ""}
    <div class="actions">
      <button id="save-watch">📌 Save to watchlist</button>
      <button id="copy-md">📋 Copy brief as Markdown</button>
      <button id="rerun">↻ Re-run</button>
    </div>
  </section>`;
  $("#brief").hidden = false;
  drawPriceChart($("#price-chart"), t.ohlcv);
  drawLiquidityChart($("#liq-chart"), t.pools);
  $("#save-watch").onclick = () => { saveWatch(t, risk); $("#save-watch").textContent = "✅ Saved"; };
  $("#copy-md").onclick = async () => {
    await navigator.clipboard.writeText(briefMarkdown(t, risk, checks, memo));
    $("#copy-md").textContent = "✅ Copied";
  };
  $("#rerun").onclick = () => runAgent(t.mint);
  $("#brief").scrollIntoView({ behavior: "smooth", block: "start" });
}

function briefMarkdown(t, risk, checks, memo) {
  return [
    "# Due-diligence brief: " + t.name + " (" + t.symbol + ")",
    "- Mint: `" + t.mint + "`",
    "- Generated: " + t.fetchedAt + " · Mode: " + t.mode + (t.mode === "sample" ? " (illustrative sample data, not live)" : ""),
    "- Risk score: **" + risk.total + "/100** (" + risk.band + ")",
    "",
    "## Memo", ...memo, "",
    "## Key figures (with sources)",
    "- Price " + fmtPrice(t.priceUsd) + " — " + t.endpoints.token,
    "- Liquidity " + fmtUSD(t.totalReserveUsd) + " — " + t.endpoints.token,
    "- 24h volume " + fmtUSD(t.volume24hUsd) + " — " + t.endpoints.token,
    "- Holders " + fmtNum(t.holders) + ", top-10 " + (t.top10Pct == null ? "—" : t.top10Pct.toFixed(1) + "%") + " — " + t.endpoints.info,
    "",
    "## Cross-checks", ...checks.map((c) => "- " + c.text),
    "",
    "## Score breakdown",
    ...risk.factors.map((f) => "- " + f.name + ": " + f.pts + "/" + f.max + " — " + f.evidence),
    "",
    "_Data by CoinGecko API (onchain powered by GeckoTerminal). Not financial advice._"
  ].join("\n");
}

/* ---------- watchlist ---------- */
const WATCH_KEY = "solana-signal-watchlist";
const loadWatch = () => { try { return JSON.parse(localStorage.getItem(WATCH_KEY)) || []; } catch { return []; } };
function saveWatch(t, risk) {
  const list = loadWatch().filter((w) => w.mint !== t.mint);
  list.unshift({ mint: t.mint, name: t.name, symbol: t.symbol, at: t.fetchedAt,
    priceUsd: t.priceUsd, totalReserveUsd: t.totalReserveUsd, holders: t.holders, risk: risk.total });
  localStorage.setItem(WATCH_KEY, JSON.stringify(list.slice(0, 12)));
  renderWatch();
}
function diffAgainst(t, risk) {
  const prev = loadWatch().find((w) => w.mint === t.mint);
  if (!prev || prev.at === t.fetchedAt) return null;
  const pct = (a, b) => (a && b) ? (a / b - 1) * 100 : 0;
  return { at: prev.at, priceDelta: pct(t.priceUsd, prev.priceUsd),
    liqDelta: pct(t.totalReserveUsd, prev.totalReserveUsd),
    holderDelta: (t.holders || 0) - (prev.holders || 0), riskDelta: risk.total - prev.risk };
}
function renderWatch() {
  const list = loadWatch();
  $("#watch-panel").hidden = !list.length;
  $("#watchlist").innerHTML = list.map((w) => `
    <div class="watch-row"><div><b>${esc(w.name)}</b> <span class="mono">${esc(w.mint.slice(0, 8))}…</span><br>
    <span class="src-note">saved ${w.at} · price ${fmtPrice(w.priceUsd)} · liquidity ${fmtUSD(w.totalReserveUsd)} · risk ${w.risk}/100</span></div>
    <button data-rerun="${esc(w.mint)}">Re-run &amp; diff</button></div>`).join("");
  document.querySelectorAll("[data-rerun]").forEach((b) => b.onclick = () => { $("#mint").value = b.dataset.rerun; runAgent(b.dataset.rerun); });
}

/* ---------- trending / comparables ---------- */
async function loadTrending() {
  const mode = $("#mode").value;
  const box = $("#trending");
  if (mode === "sample") {
    $("#trending-title").textContent = "Sample tokens (illustrative)";
    box.innerHTML = window.SAMPLE_TOKENS.map((t) => `
      <button class="trend-card" data-mint="${t.mint}"><b>${esc(t.name)}</b>
      <div class="sub">${t.mint}</div>
      <div class="nums"><span>${fmtPrice(t.priceUsd)}</span><span>Liq ${fmtUSD(t.totalReserveUsd)}</span>
      <span class="${pctClass(t.change.h24)}">${fmtPct(t.change.h24)}</span></div></button>`).join("");
  } else {
    $("#trending-title").textContent = "Trending Solana pools (live)";
    box.textContent = "Loading live trending pools…";
    try {
      const base = mode === "coingecko" ? CG_BASE : GT_BASE;
      const headers = mode === "coingecko" ? { "x-cg-demo-api-key": $("#api-key").value.trim() } : {};
      const j = await fetchJSON(base + "/networks/solana/trending_pools?include=base_token", headers);
      const tokens = {}; (j.included || []).forEach((x) => tokens[x.id] = x.attributes);
      box.innerHTML = (j.data || []).slice(0, 6).map((p) => {
        const rel = p.relationships.base_token.data.id;
        const tk = tokens[rel] || {};
        const mint = rel.replace(/^solana_/, "");
        const a = p.attributes;
        return `<button class="trend-card" data-mint="${esc(mint)}"><b>${esc(tk.name || a.name)}</b>
          <div class="sub">${esc(mint)}</div>
          <div class="nums"><span>${fmtPrice(num(a.base_token_price_usd))}</span><span>Liq ${fmtUSD(num(a.reserve_in_usd))}</span>
          <span class="${pctClass(num(a.price_change_percentage && a.price_change_percentage.h24))}">${fmtPct(num(a.price_change_percentage && a.price_change_percentage.h24))}</span></div></button>`;
      }).join("") || "No trending pools returned.";
    } catch (e) { box.textContent = "Trending unavailable: " + e.message; }
  }
  box.querySelectorAll("[data-mint]").forEach((b) => b.onclick = () => { $("#mint").value = b.dataset.mint; runAgent(b.dataset.mint); });
}

async function comparablesFor(t) {
  if (t.mode === "sample") {
    t.comparablesSource = "SAMPLE dataset (illustrative)";
    return window.SAMPLE_TOKENS.filter((x) => x.mint !== t.mint)
      .map((x) => ({ name: x.name, priceUsd: x.priceUsd, totalReserveUsd: x.totalReserveUsd, volume24hUsd: x.volume24hUsd, change24h: x.change.h24 }));
  }
  try {
    const base = t.mode === "coingecko" ? CG_BASE : GT_BASE;
    const headers = t.mode === "coingecko" ? { "x-cg-demo-api-key": $("#api-key").value.trim() } : {};
    const j = await fetchJSON(base + "/networks/solana/trending_pools?include=base_token", headers);
    const tokens = {}; (j.included || []).forEach((x) => tokens[x.id] = x.attributes);
    t.comparablesSource = "GET " + base + "/networks/solana/trending_pools?include=base_token";
    return (j.data || []).map((p) => {
      const tk = tokens[p.relationships.base_token.data.id] || {};
      return { name: tk.name || p.attributes.name, mint: p.relationships.base_token.data.id.replace(/^solana_/, ""),
        priceUsd: num(p.attributes.base_token_price_usd), totalReserveUsd: num(p.attributes.reserve_in_usd),
        volume24hUsd: num(p.attributes.volume_usd && p.attributes.volume_usd.h24),
        change24h: num(p.attributes.price_change_percentage && p.attributes.price_change_percentage.h24) };
    }).filter((c) => c.mint !== t.mint && c.totalReserveUsd)
      .sort((a, b) => Math.abs(Math.log(a.totalReserveUsd / (t.totalReserveUsd || 1))) - Math.abs(Math.log(b.totalReserveUsd / (t.totalReserveUsd || 1))))
      .slice(0, 4);
  } catch { return []; }
}

/* ---------- pipeline + run ---------- */
const STEPS = [
  ["fetch-token", "📥 Fetch market data"],
  ["fetch-info", "🔎 Fetch holders & authorities"],
  ["fetch-ohlcv", "📈 Fetch price history"],
  ["cross-check", "🧮 Cross-check the numbers"],
  ["score", "⚖️ Score risk (public rubric)"],
  ["brief", "📝 Write cited brief"]
];
function renderPipeline() {
  $("#pipeline-panel").hidden = false;
  $("#error-box").hidden = true;
  $("#pipeline").innerHTML = STEPS.map(([id, label]) =>
    `<li id="step-${id}"><span class="step-ico">⏳</span><div class="step-body"><b>${label}</b><div class="step-detail"></div></div></li>`).join("");
}
function step(id, detail, done, warn) {
  const li = document.getElementById("step-" + id);
  if (!li) return;
  li.querySelector(".step-detail").textContent = detail || "";
  if (done) { li.classList.add(warn ? "fail" : "done"); li.querySelector(".step-ico").textContent = warn ? "⚠️" : "✅"; }
  else li.querySelector(".step-ico").textContent = "🔄";
}
const tick = () => new Promise((r) => setTimeout(r, 60));

async function runAgent(mintRaw) {
  const mint = (mintRaw || $("#mint").value).trim();
  const mode = $("#mode").value;
  const key = $("#api-key").value.trim();
  renderPipeline();
  $("#brief").hidden = true;
  const btn = $("#run"); btn.disabled = true; btn.textContent = "Agent working…";
  try {
    if (!mint) throw new Error("Paste a Solana mint address first, or pick a token below.");
    if (mode !== "sample" && !/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(mint))
      throw new Error("That doesn't look like a Solana mint address (base58, 32–44 chars).");
    if (mode === "coingecko" && !key)
      throw new Error("CoinGecko mode needs your free Demo API key — paste it above, or use the no-key GeckoTerminal mode.");
    let t;
    if (mode === "sample") {
      step("fetch-token", "Loading sample token dataset (illustrative)…"); await tick();
      t = sampleToken(mint);
      step("fetch-token", "Sample market data loaded.", true);
      step("fetch-info", "Sample holders/authorities loaded.", true);
      step("fetch-ohlcv", "Sample hourly OHLCV generated (168 candles).", true);
    } else {
      t = await fetchLive(mint, mode, key, step);
    }
    step("cross-check", "Comparing aggregated vs pool price, FDV vs market cap, buy/sell flow…"); await tick();
    const checks = crossChecks(t);
    step("cross-check", checks.length + " cross-checks run, " + checks.filter((c) => !c.ok && !c.meh).length + " warning(s).", true);
    step("score", "Applying the 8-factor rubric…"); await tick();
    const risk = scoreRisk(t);
    step("score", "Risk score " + risk.total + "/100 — " + risk.band + ".", true);
    step("brief", "Writing memo with cited figures…"); await tick();
    const comps = await comparablesFor(t);
    const diff = diffAgainst(t, risk);
    current = { t, risk };
    renderBrief(t, risk, checks, comps, diff);
    step("brief", "Brief ready. Every figure cites its endpoint and timestamp.", true);
  } catch (e) {
    const box = $("#error-box");
    box.hidden = false;
    box.textContent = "⚠️ " + e.message;
  } finally {
    btn.disabled = false; btn.textContent = "Run agent";
  }
}

/* ---------- rubric table + wiring ---------- */
function renderRubric() {
  const rows = [
    ["Mint / freeze authority", 16, "8 pts per authority still active; honeypot flag = full 16"],
    ["Liquidity (total reserve)", 20, "≤$25K: 20 · ≤$100K: 15 · ≤$500K: 10 · ≤$2M: 5 · above: 0"],
    ["Holder concentration (top 10)", 15, "≥80%: 15 · ≥60%: 11 · ≥40%: 7 · ≥25%: 3 · below: 0"],
    ["Holder count", 8, "<500: 8 · <2K: 6 · <10K: 4 · <50K: 2 · above: 0"],
    ["Oldest pool age", 10, "≤7d: 10 · ≤30d: 7 · ≤90d: 4 · above: 0"],
    ["Volatility (drawdown from 7d high)", 12, "≥70%: 12 · ≥50%: 9 · ≥30%: 6 · ≥15%: 3 · below: 0"],
    ["Volume / liquidity churn", 9, ">3×: 9 · >1.5×: 6 · >0.75×: 3 · below: 0"],
    ["GeckoTerminal trust score", 10, "<30: 10 · <50: 7 · <70: 4 · <85: 2 · above: 0"]
  ];
  $("#rubric").innerHTML = `<table><thead><tr><th>Factor</th><th class="num">Max</th><th>Thresholds</th></tr></thead>
    <tbody>${rows.map(([n, m, d]) => `<tr><td>${n}</td><td class="num">${m}</td><td>${d}</td></tr>`).join("")}
    <tr><td><b>Total</b></td><td class="num"><b>100</b></td><td>Missing data scores the factor maximum and is labelled missing.</td></tr></tbody></table>`;
}
function init() {
  const savedKey = localStorage.getItem("solana-signal-cg-key") || "";
  $("#api-key").value = savedKey;
  $("#api-key").addEventListener("input", (e) => localStorage.setItem("solana-signal-cg-key", e.target.value.trim()));
  $("#mode").addEventListener("change", () => {
    $("#key-row").hidden = $("#mode").value !== "coingecko";
    loadTrending();
  });
  $("#run").onclick = () => runAgent();
  $("#mint").addEventListener("keydown", (e) => { if (e.key === "Enter") runAgent(); });
  $("#chips").innerHTML = [
    ["BONK", "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263"],
    ["WIF", "EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm"],
    ["Wrapped SOL", "So11111111111111111111111111111111111111112"]
  ].map(([n, m]) => `<button class="chip" data-mint="${m}">Try ${n}</button>`).join("");
  document.querySelectorAll("#chips .chip").forEach((b) => b.onclick = () => {
    if ($("#mode").value === "sample") { $("#mode").value = "geckoterminal"; $("#key-row").hidden = true; loadTrending(); }
    $("#mint").value = b.dataset.mint; runAgent(b.dataset.mint);
  });
  renderRubric(); renderWatch(); loadTrending();
}
document.addEventListener("DOMContentLoaded", init);
