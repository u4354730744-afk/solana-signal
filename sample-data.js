// Sample dataset — ILLUSTRATIVE ONLY, not live market data.
// Shapes mirror the CoinGecko onchain (GeckoTerminal) API responses the live
// modes consume, so the exact same pipeline, rubric and memo code runs on it.
// Token names and mint addresses below are fictional samples.
window.SAMPLE_TOKENS = [
  {
    mint: "So1arisSampleMint1111111111111111111111111",
    name: "Solaris (sample)", symbol: "SOLAR",
    image: "",
    priceUsd: 1.284, fdvUsd: 128400000, marketCapUsd: 96400000,
    totalReserveUsd: 8420000, volume24hUsd: 3120000,
    change: { h1: 0.8, h6: 2.4, h24: 5.1 },
    gtScore: 88.4, holders: 412380, top10Pct: 21.6,
    mintAuthority: null, freezeAuthority: null, honeypot: false, devHoldingPct: 0.4,
    pools: [
      { name: "SOLAR / SOL", dex: "raydium", reserveUsd: 5210000, volume24hUsd: 1980000, buys24h: 8412, sells24h: 7905, ageDays: 412, priceUsd: 1.283 },
      { name: "SOLAR / USDC", dex: "orca", reserveUsd: 2140000, volume24hUsd: 760000, buys24h: 3104, sells24h: 2988, ageDays: 388, priceUsd: 1.285 },
      { name: "SOLAR / SOL", dex: "meteora", reserveUsd: 1070000, volume24hUsd: 380000, buys24h: 1502, sells24h: 1411, ageDays: 201, priceUsd: 1.282 }
    ],
    ohlcvSeed: 42, ohlcvDrift: 0.0012, ohlcvVol: 0.011
  },
  {
    mint: "MoonCatSampleMint22222222222222222222222222",
    name: "MoonCat (sample)", symbol: "MCAT",
    image: "",
    priceUsd: 0.000412, fdvUsd: 4120000, marketCapUsd: 3980000,
    totalReserveUsd: 286000, volume24hUsd: 512000,
    change: { h1: -3.2, h6: 11.8, h24: 34.6 },
    gtScore: 61.2, holders: 18420, top10Pct: 38.9,
    mintAuthority: null, freezeAuthority: "8xK2…sample", honeypot: false, devHoldingPct: 3.1,
    pools: [
      { name: "MCAT / SOL", dex: "raydium", reserveUsd: 198000, volume24hUsd: 402000, buys24h: 5210, sells24h: 4980, ageDays: 46, priceUsd: 0.000413 },
      { name: "MCAT / SOL", dex: "pumpfun", reserveUsd: 88000, volume24hUsd: 110000, buys24h: 1904, sells24h: 2011, ageDays: 46, priceUsd: 0.000408 }
    ],
    ohlcvSeed: 7, ohlcvDrift: 0.004, ohlcvVol: 0.045
  },
  {
    mint: "RugPupSampleMint333333333333333333333333333",
    name: "RugPup (sample)", symbol: "RPUP",
    image: "",
    priceUsd: 0.0000217, fdvUsd: 217000, marketCapUsd: 198000,
    totalReserveUsd: 9400, volume24hUsd: 61000,
    change: { h1: -18.4, h6: -42.7, h24: 212.0 },
    gtScore: 18.9, holders: 612, top10Pct: 74.3,
    mintAuthority: "9fQa…sample", freezeAuthority: "9fQa…sample", honeypot: false, devHoldingPct: 22.8,
    pools: [
      { name: "RPUP / SOL", dex: "pumpfun", reserveUsd: 9400, volume24hUsd: 61000, buys24h: 812, sells24h: 1046, ageDays: 2, priceUsd: 0.0000217 }
    ],
    ohlcvSeed: 99, ohlcvDrift: -0.01, ohlcvVol: 0.14
  }
];
