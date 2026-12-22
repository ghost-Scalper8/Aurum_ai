const regionCache = new Map();

async function resolveRegion(token, accountId, requestedRegion) {
  if (regionCache.has(accountId)) return regionCache.get(accountId);
  try {
    const provRes = await fetch(
      `https://mt-provisioning-api-v1.agiliumtrade.agiliumtrade.ai/users/current/accounts/${encodeURIComponent(accountId)}`,
      { headers: { 'auth-token': token } }
    );
    if (provRes.ok) {
      const account = await provRes.json();
      if (account && account.region) {
        regionCache.set(accountId, account.region);
        return account.region;
      }
    }
  } catch (_) {}
  return requestedRegion || 'new-york';
}

export default async function handler(req, res) {
  const token = req.headers['x-metaapi-token'] || process.env.METAAPI_TOKEN;
  const accountId = req.headers['x-metaapi-account-id'] || process.env.METAAPI_ACCOUNT_ID;
  if (!token || !accountId) {
    return res.status(400).json({ error: 'Missing METAAPI_TOKEN or METAAPI_ACCOUNT_ID' });
  }

  const symbol = req.query.symbol || 'XAUUSDm';
  const tf = req.query.tf || '5m';
  const wantCandles = req.query.candles === '1';

  try {
    const region = await resolveRegion(token, accountId, req.query.region);
    const priceRes = await fetch(
      `https://mt-client-api-v1.${region}.agiliumtrade.ai/users/current/accounts/${encodeURIComponent(accountId)}/symbols/${encodeURIComponent(symbol)}/current-price`,
      { headers: { 'auth-token': token } }
    );
    if (!priceRes.ok) {
      const txt = await priceRes.text();
      return res.status(priceRes.status).json({
        error: `MetaApi ${priceRes.status} (${region}, ${symbol}): ${txt.slice(0, 120)}`
      });
    }
    const priceData = await priceRes.json();

    let candles = null;
    if (wantCandles) {
      try {
        const cRes = await fetch(
          `https://mt-market-data-client-api-v1.${region}.agiliumtrade.ai/users/current/accounts/${encodeURIComponent(accountId)}/historical-market-data/symbols/${encodeURIComponent(symbol)}/timeframes/${encodeURIComponent(tf)}/candles?limit=48`,
          { headers: { 'auth-token': token } }
        );
        if (cRes.ok) {
          const raw = await cRes.json();
          if (Array.isArray(raw)) {
            candles = raw.map(c => ({ open: c.open, high: c.high, low: c.low, close: c.close }));
          }
        }
      } catch (_) {}
    }

    return res.status(200).json({
      symbol,
      region,
      bid: priceData.bid,
      ask: priceData.ask,
      time: priceData.time,
      candles
    });
  } catch (err) {
    const detail = (err.cause && (err.cause.code || err.cause.message)) || err.message;
    return res.status(500).json({ error: `Price fetch error: ${detail}` });
  }
}
