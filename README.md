# Solana Signal — Token Due-Diligence Agent

**Paste a Solana token mint. The agent gathers CoinGecko onchain data, cross-checks it, scores risk against a public rubric, and writes a due-diligence brief where every number cites its source endpoint and timestamp.**

Built from scratch during the Superteam × CoinGecko **Long Tail** hackathon (AI Agents track, build window 1–15 Dec 2026). New project, one track.

![Home](screenshots/01-home.png)
![Low-risk brief](screenshots/02-brief-low-risk.png)
![Extreme-risk brief](screenshots/03-brief-extreme-risk.png)

## Run it (30 seconds)

No build step, no dependencies. Any static server works:

```bash
git clone <this-repo>
cd solana-signal
python3 -m http.server 8000
# open http://localhost:8000
```

Or open the live demo: **https://u4354730744-afk.github.io/solana-signal/**

### Three data modes

| Mode | Key needed | What it does |
|---|---|---|
| **Sample** (default) | none | Illustrative dataset (fictional tokens, clearly labelled) that mirrors the API response shapes, so the full pipeline runs instantly. |
| **Live · GeckoTerminal** | none | Real data from the GeckoTerminal public API (CoinGecko's onchain data layer). |
| **Live · CoinGecko** | your free Demo key | Real data from `api.coingecko.com` onchain endpoints. Paste your key in the UI — it is stored only in your browser's localStorage and sent only to CoinGecko. Never commit a key; see `.env.example`. |

Get a free Demo key at https://www.coingecko.com/en/api/pricing (30 calls/min, 10K/month — plenty for briefs; each brief uses 3–4 calls).

## What the agent does

1. **Fetch** — token market data + top pools, token info (holders, mint/freeze authority, honeypot flag, GT trust score), hourly OHLCV of the deepest pool. The pipeline steps are shown live in the UI.
2. **Cross-check** — aggregated price vs deepest-pool price deviation, FDV vs market cap (dilution overhang), buy/sell flow balance, developer holding. Inconsistencies are flagged, not hidden.
3. **Score** — a public, deterministic 0–100 risk rubric (8 factors, thresholds published in the UI and below). Same inputs → same score. Missing data scores the factor maximum and is labelled missing; the agent never invents a number.
4. **Brief** — plain-English memo + stat cards, price/liquidity charts, pool table, score breakdown, comparables. **Every figure shows the endpoint it came from and the fetch timestamp.** One click copies the brief as Markdown with citations intact.
5. **Watch** — save a brief to the watchlist (browser-local snapshot). Re-run later and the agent diffs price, liquidity, holders and risk score against the snapshot: *"what changed since my last brief?"*

## How CoinGecko API is used

CoinGecko onchain data is the core of the product — without it there is no brief. Network: `solana`.

| Endpoint | Used for | Plan |
|---|---|---|
| `GET /onchain/networks/solana/tokens/{mint}?include=top_pools` | price, FDV, market cap, total reserve (liquidity), 24h volume, price change, top pools (reserve, age, buys/sells) | Demo ✅ |
| `GET /onchain/networks/solana/tokens/{mint}/info` | GT trust score, holder count, top-10 holder distribution, mint/freeze authority, honeypot flag, developer holding % | Demo ✅ |
| `GET /onchain/networks/solana/pools/{pool}/ohlcv/hour?limit=168` | 7-day hourly price history, drawdown-from-high volatility factor | Demo ✅ |
| `GET /onchain/networks/solana/trending_pools?include=base_token` | trending list + same-liquidity comparables | Demo ✅ |

In CoinGecko mode calls go to `api.coingecko.com/api/v3/onchain/...` with the visitor's `x-cg-demo-api-key` header. In no-key mode the same shapes are read from the GeckoTerminal public API (`api.geckoterminal.com/api/v2/...`), CoinGecko's onchain data layer. Errors degrade gracefully: bad key, rate limit (429), unknown token (404) and network failures each produce a specific, actionable message; a failed info/OHLCV call labels those fields missing instead of failing the brief.

Data attribution: "Data by CoinGecko API (onchain powered by GeckoTerminal)" is shown in the footer and in every exported brief, per the CoinGecko attribution guide.

## How Solana is used

The product is Solana-native: it analyzes Solana SPL tokens by mint address using Solana onchain DEX data (Raydium, Orca, Meteora, Pump.fun pools) — liquidity depth, pool age, holder concentration, mint/freeze authorities. The watchlist diff turns one-off checks into ongoing Solana token monitoring.

## Risk rubric (0–100, lower = fewer observed risk signals)

| Factor | Max | Thresholds |
|---|---:|---|
| Mint / freeze authority | 16 | 8 pts per authority still active; honeypot = full 16 |
| Liquidity (total reserve) | 20 | ≤$25K: 20 · ≤$100K: 15 · ≤$500K: 10 · ≤$2M: 5 · above: 0 |
| Holder concentration (top 10) | 15 | ≥80%: 15 · ≥60%: 11 · ≥40%: 7 · ≥25%: 3 · below: 0 |
| Holder count | 8 | <500: 8 · <2K: 6 · <10K: 4 · <50K: 2 · above: 0 |
| Oldest pool age | 10 | ≤7d: 10 · ≤30d: 7 · ≤90d: 4 · above: 0 |
| Volatility (drawdown from 7d high) | 12 | ≥70%: 12 · ≥50%: 9 · ≥30%: 6 · ≥15%: 3 · below: 0 |
| Volume / liquidity churn | 9 | >3×: 9 · >1.5×: 6 · >0.75×: 3 · below: 0 |
| GeckoTerminal trust score | 10 | <30: 10 · <50: 7 · <70: 4 · <85: 2 · above: 0 |

## Architecture

Static site, zero build, zero runtime dependencies (charts are hand-rolled canvas):

- `index.html` — page shell
- `styles.css` — dark fintech theme
- `app.js` — API clients (3 modes), pipeline, cross-checks, rubric, memo generator, charts, watchlist
- `sample-data.js` — illustrative sample dataset (fictional tokens, labelled as sample everywhere it appears)

Deploy: push to GitHub, enable Pages on the default branch root. Done.

## Demo video

https://youtube.com/shorts/MbALx2VjIwY (≤3 min: sample brief → extreme-risk brief → watchlist diff → live mode)

## Disclaimer

Not financial advice. A low risk score means few *observed* risk signals in one data snapshot — not that a token is safe.
