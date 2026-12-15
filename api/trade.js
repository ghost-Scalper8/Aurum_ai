export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const token = req.headers['x-metaapi-token'] || process.env.METAAPI_TOKEN;
  const accountId = req.headers['x-metaapi-account-id'] || process.env.METAAPI_ACCOUNT_ID;
  if (!token || !accountId) return res.status(400).json({ error: 'Missing METAAPI_TOKEN or METAAPI_ACCOUNT_ID' });

  const { side, volume, symbol = 'XAUUSDm', stopLoss, takeProfit, region = 'vint-hill' } = req.body || {};
  const payload = {
    actionType: side.toUpperCase() === 'BUY' ? 'ORDER_TYPE_BUY' : 'ORDER_TYPE_SELL',
    symbol,
    volume: Number(volume),
    comment: 'AurumAI'
  };
  if (stopLoss) payload.stopLoss = Number(stopLoss);
  if (takeProfit) payload.takeProfit = Number(takeProfit);

  const r = await fetch(`https://mt-client-api-v1.${region}.agiliumtrade.ai/users/current/accounts/${encodeURIComponent(accountId)}/trade`, {
    method: 'POST',
    headers: { 'auth-token': token, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const data = await r.json();
  return res.status(r.status).json(data);
}
