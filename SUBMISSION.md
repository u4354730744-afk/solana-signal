# Superteam submission draft — Long Tail: AI Agents with CoinGecko Data

**Title:** Solana Signal — Token Due-Diligence Agent with Cited Numbers

**Live demo:** https://u4354730744-afk.github.io/solana-signal/
**GitHub repo:** https://github.com/u4354730744-afk/solana-signal
**Demo video:** https://youtube.com/shorts/MbALx2VjIwY

## Description (paste into the submission form)

Solana Signal is a due-diligence agent for Solana tokens. Paste a mint address (or pick from trending pools) and the agent runs a visible multi-step pipeline — fetch → cross-check → score → brief — powered by CoinGecko onchain data on the `solana` network.

What makes it an agent, not a dashboard:

- **Grounded answers.** Every number in the brief cites the exact endpoint it came from and the fetch timestamp. Missing data is labelled missing and scored as maximum risk — the agent never invents a figure.
- **Cross-checks before conclusions.** Aggregated price vs deepest-pool price deviation, FDV vs market cap dilution, buy/sell flow balance, developer holding. Inconsistencies are flagged in the memo.
- **Transparent risk score.** A public, deterministic 0–100 rubric (8 factors: authorities, liquidity, holder concentration/count, pool age, drawdown volatility, volume churn, GT trust score). Same inputs, same score, full breakdown shown.
- **Monitoring, not just lookup.** Save a brief to the watchlist; re-run later and the agent diffs price, liquidity, holders and risk against your snapshot — "what changed since my last brief?"
- **Shareable output.** One click copies the brief as Markdown with citations intact, ready to paste into Telegram/Discord/X.

Three data modes so judges can evaluate instantly: Sample (illustrative, clearly labelled), Live via the GeckoTerminal public API (no key), and Live via CoinGecko API with the visitor's own free Demo key (stored only in their browser, never committed or sent anywhere else).

## How CoinGecko API is used

CoinGecko onchain data drives every step: `tokens/{mint}?include=top_pools` (price, FDV, liquidity, volume, pools), `tokens/{mint}/info` (GT score, holders, top-10 distribution, mint/freeze authority, honeypot, dev holding), `pools/{pool}/ohlcv/hour` (7-day price history → drawdown factor), `trending_pools` (discovery + comparables). All on the free Demo plan. Attribution is shown in the footer and every exported brief.

## How Solana is used

Solana-native analysis of SPL tokens by mint: DEX liquidity depth and pool age across Raydium/Orca/Meteora/Pump.fun, holder concentration, mint/freeze authorities, and watchlist monitoring of Solana tokens over time.

## Links checklist before submitting

- [ ] Live demo URL opens and sample mode works without a key
- [ ] Public GitHub repo, README complete, no API keys anywhere in history
- [ ] Demo video ≤3 min, viewable by anyone with the link
- [ ] Wallet connected on Superteam Earn for payout
