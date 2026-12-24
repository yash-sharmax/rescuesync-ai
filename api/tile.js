// Real OpenStreetMap tile proxy — proper UA + caching, no API key needed
module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  const z = parseInt(req.query.z, 10), x = parseInt(req.query.x, 10), y = parseInt(req.query.y, 10);
  if (![z, x, y].every(Number.isFinite) || z < 3 || z > 18 || x < 0 || y < 0 || x >= 2 ** z || y >= 2 ** z) {
    return res.status(400).json({ ok: false, error: 'Invalid tile coordinates' });
  }
  try {
    const r = await fetch(`https://tile.openstreetmap.org/${z}/${x}/${y}.png`, {
      headers: { 'User-Agent': 'RescueSyncAI/1.0 (Nexathon 2026 demo; Team MATRIX)' }
    });
    if (!r.ok) return res.status(502).json({ ok: false, error: 'Tile upstream ' + r.status });
    const buf = Buffer.from(await r.arrayBuffer());
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=604800');
    return res.status(200).send(buf);
  } catch (e) {
    return res.status(502).json({ ok: false, error: 'Tile fetch failed' });
  }
};
