export default async function handler(req, res) {
  const token = req.headers['x-metaapi-token'] || process.env.METAAPI_TOKEN;
  const accountId = req.headers['x-metaapi-account-id'] || process.env.METAAPI_ACCOUNT_ID;

  if (!token || !accountId) {
    return res.status(400).json({ error: 'Missing METAAPI_TOKEN or METAAPI_ACCOUNT_ID' });
  }

  try {
    const provRes = await fetch(
      `https://mt-provisioning-api-v1.agiliumtrade.agiliumtrade.ai/users/current/accounts/${encodeURIComponent(accountId)}`,
      { headers: { 'auth-token': token } }
    );
    if (!provRes.ok) {
      return res.status(provRes.status).json({ error: `MetaApi provisioning error (${provRes.status})` });
    }
    const account = await provRes.json();

    const region = account.region || 'vint-hill';
    const infoRes = await fetch(
      `https://mt-client-api-v1.${region}.agiliumtrade.ai/users/current/accounts/${encodeURIComponent(accountId)}/account-information`,
      { headers: { 'auth-token': token } }
    );
    const info = infoRes.ok ? await infoRes.json() : null;

    return res.status(200).json({
      name: account.name,
      login: account.login,
      server: account.server,
      platform: account.platform,
      state: account.state,
      connectionStatus: account.connectionStatus,
      currency: info?.currency || account.baseCurrency || 'USD',
      balance: info?.balance ?? null,
      equity: info?.equity ?? null
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
