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
  return requestedRegion || 'london';
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const token = req.headers['x-metaapi-token'] || process.env.METAAPI_TOKEN;
  const accountId = req.headers['x-metaapi-account-id'] || process.env.METAAPI_ACCOUNT_ID;
  if (!token || !accountId) {
    return res.status(400).json({ error: 'Missing METAAPI_TOKEN or METAAPI_ACCOUNT_ID' });
  }

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  const { side, volume, symbol = 'XAUUSDm', stopLoss, takeProfit, region: reqRegion, comment = 'AurumAI' } = body;
  if (!side || !volume) {
    return res.status(400).json({ error: 'Missing side or volume' });
  }

  const actionType = side.toUpperCase() === 'BUY' ? 'ORDER_TYPE_BUY' : 'ORDER_TYPE_SELL';
  const payload = { actionType, symbol, volume: Number(volume), comment };
  if (stopLoss) payload.stopLoss = Number(stopLoss);
  if (takeProfit) payload.takeProfit = Number(takeProfit);

  try {
    const region = await resolveRegion(token, accountId, reqRegion);
    const tradeRes = await fetch(
      `https://mt-client-api-v1.${region}.agiliumtrade.ai/users/current/accounts/${encodeURIComponent(accountId)}/trade`,
      {
        method: 'POST',
        headers: {
          'auth-token': token,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      }
    );
    const raw = await tradeRes.text();
    let data;
    try {
      data = JSON.parse(raw);
    } catch (_) {
      data = { error: raw.slice(0, 200) || `MetaApi HTTP ${tradeRes.status}` };
    }
    return res.status(tradeRes.status).json(data);
  } catch (err) {
    const detail = (err.cause && (err.cause.code || err.cause.message)) || err.message;
    return res.status(500).json({ error: `Trade fetch error: ${detail}` });
  }
}
