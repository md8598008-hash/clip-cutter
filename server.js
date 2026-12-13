import express from 'express';
import fetch from 'node-fetch';
import cors from 'cors';

const app = express();
app.use(cors());
app.use(express.static('public'));

app.get('/resolve', async (req, res) => {
  const { url } = req.query;
  if (!url) return res.status(400).json({ error: 'url needed' });
  try {
    const host = new URL(url).hostname;

    if (host.includes('pornhub')) {
      const html = await (await fetch(url, {
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' }
      })).text();
      const m = html.match(/"quality":"(\d+)p","videoUrl":"([^"]+)"/g);
      if (!m) {
        const alt = html.match(/https:\/\/[^"]+\.mp4[^"]*/);
        if (!alt) return res.status(404).json({ error: 'no stream found' });
        return res.json({ src: alt[0].replace(/\\\//g, '/'), referer: 'https://www.pornhub.com/' });
      }
      const list = m.map(x => {
        const [, q, u] = x.match(/"quality":"(\d+)p","videoUrl":"([^"]+)"/);
        return { quality: +q, url: u.replace(/\\\//g, '/') };
      }).sort((a, b) => b.quality - a.quality);
      return res.json({ src: list[0].url, referer: 'https://www.pornhub.com/' });
    }

    if (/\.mp4(\?|$)/.test(url)) return res.json({ src: url, referer: `https://${host}/` });

    const html = await (await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } })).text();
    const m = html.match(/https?:\/\/[^"'\s]+\.mp4[^"'\s]*/);
    if (!m) return res.status(404).json({ error: 'no mp4 in page' });
    return res.json({ src: m[0], referer: `https://${host}/` });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/proxy', async (req, res) => {
  const { url, referer } = req.query;
  if (!url) return res.status(400).send('url needed');
  const r = await fetch(url, {
    headers: { 'Referer': referer || '', 'User-Agent': 'Mozilla/5.0', 'Range': req.headers.range || '' }
  });
  res.status(r.status);
  r.headers.forEach((v, k) => {
    if (['content-type', 'content-length', 'accept-ranges', 'content-range'].includes(k)) res.setHeader(k, v);
  });
  res.setHeader('Access-Control-Allow-Origin', '*');
  r.body.pipe(res);
});

app.listen(process.env.PORT || 3000, () => console.log('running'));
