const { chromium } = require('playwright');
const axios = require('axios');
const cheerio = require('cheerio');
const fs = require('fs');

const NTFY_KANAVA = 'jimi_levytutka_tre_99';
const HINTARAJA = 20.0;
const SLASH = String.fromCharCode(47);

async function lahetaPushIlmoitus(otsikko, viesti, url) {
  try {
    await axios.post('https:' + SLASH + SLASH + 'ntfy.sh' + SLASH + NTFY_KANAVA, viesti, {
      headers: {
        'Title': otsikko,
        'Click': url,
        'Tags': 'cd,fire'
      }
    });
  } catch (e) {
    console.error('Push-virhe:', e.message);
  }
}

async function aja() {
  console.log('Käynnistetään selain...');
  let vanhatLevyt = [];
  try {
    vanhatLevyt = JSON.parse(fs.readFileSync('levyt.json', 'utf8'));
  } catch (e) {}
  const vanhatIdt = new Set(vanhatLevyt.map(l => l.id));

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
    locale: 'fi-FI'
  });
  const page = await context.newPage();

  const tulokset = [];

  // 1. LEVYKAUPPA ÄX (Michael Jackson & The Jacksons)
  const axSivut = [
    { url: 'https:' + SLASH + SLASH + 'www.levykauppax.fi' + SLASH + 'artist' + SLASH + 'jackson_michael' + SLASH, artisti: 'Michael Jackson' },
    { url: 'https:' + SLASH + SLASH + 'www.levykauppax.fi' + SLASH + 'artist' + SLASH + 'jacksons' + SLASH, artisti: 'The Jacksons' },
    { url: 'https:' + SLASH + SLASH + 'www.levykauppax.fi' + SLASH + 'artist' + SLASH + 'jackson_5' + SLASH, artisti: 'Jackson 5' }
  ];

  for (const sivu of axSivut) {
    try {
      console.log('Avataan Äx:', sivu.url);
      await page.goto(sivu.url, { waitUntil: 'networkidle', timeout: 30000 });
      await page.waitForTimeout(2000);

      const axLevyt = await page.evaluate((artistiNimi) => {
        const loydetyt = [];
        const elementit = document.querySelectorAll('li, article, .release, .product, div');
        elementit.forEach(el => {
          const teksti = (el.innerText || '').replace(/\s+/g, ' ').trim();
          if (teksti.length < 15 || teksti.length > 450) return;
          if (!teksti.includes('€')) return;

          const hintaMatch = teksti.match(/(\d+[,.]\d{2})\s*€/);
          if (!hintaMatch) return;

          const linkkiEl = el.querySelector('a[href*="/artist/"], a[href*="/release/"], a[href*="/single/"]');
          if (!linkkiEl) return;

          const nimi = linkkiEl.innerText.replace(/\s+/g, ' ').trim();
          if (!nimi || nimi.length < 2 || nimi.includes('€')) return;

          const onLP = /\b(2LP|3LP|LP|Vinyyli|12"|7")\b/i.test(teksti);
          const onCD = /\b(2CD|3CD|CD)\b/i.test(teksti);
          const formaatti = onLP ? 'LP' : (onCD ? 'CD' : 'MUU');
          const onKaytetty = /Käytetty/i.test(teksti);

          loydetyt.push({
            artisti: artistiNimi,
            nimi: onKaytetty && !/käytetty/i.test(nimi) ? nimi + ' (Käytetty)' : nimi,
            formaatti: formaatti,
            rawHinta: hintaMatch.at(1),
            url: linkkiEl.href
          });
        });
        return loydetyt;
      }, sivu.artisti);

      axLevyt.forEach(l => {
        const hintaNumero = parseFloat(l.rawHinta.replace(',', '.'));
        if (!isNaN(hintaNumero) && hintaNumero > 0) {
          tulokset.push({
            id: 'ax-' + l.url + '-' + l.formaatti + '-' + l.rawHinta,
            artisti: l.artisti,
            nimi: l.nimi,
            formaatti: l.formaatti,
            hinta: l.rawHinta + ' €',
            hintaNumero: hintaNumero,
            kauppa: 'Levykauppa Äx (Tilattavissa Tre)',
            url: l.url
          });
        }
      });
      console.log('Äx sivu valmis, osumia yhteensä nyt:', tulokset.length);
    } catch (e) {
      console.log('Äx virhe:', e.message);
    }
  }

  // 2. SWAMP MUSIC (Tampere)
  const swampHakusanat = ['michael+jackson', 'jacksons'];
  for (const haku of swampHakusanat) {
    try {
      const swampUrl = 'https:' + SLASH + SLASH + '://swampmusic.com' + SLASH + 'search?q=' + haku;
      console.log('Avataan Swamp:', swampUrl);
      await page.goto(swampUrl, { waitUntil: 'networkidle', timeout: 30000 });
      await page.waitForTimeout(2000);

      const swampLevyt = await page.evaluate((hakuSana) => {
        const loydetyt = [];
        document.querySelectorAll('a').forEach(a => {
          if (!a.href || !a.href.match(/\/p\d+-/)) return;
          const kortti = a.closest('div, li, article') || a.parentElement;
          const teksti = (kortti ? kortti.innerText : a.innerText).replace(/\s+/g, ' ').trim();
          const hintaMatch = teksti.match(/(\d+[,.]\d{2})\s*€/);
          const nimi = a.innerText.replace(/\s+/g, ' ').trim();

          if (nimi && nimi.length > 2 && hintaMatch && /jackson/i.test(teksti)) {
            const onLP = /\b(2LP|LP|VINYL|12"|7")\b/i.test(teksti);
            const onCD = /\bCD\b/i.test(teksti);
            loydetyt.push({
              artisti: hakuSana.includes('michael') ? 'Michael Jackson' : 'The Jacksons',
              nimi: nimi,
              formaatti: onLP ? 'LP' : (onCD ? 'CD' : 'MUU'),
              rawHinta: hintaMatch.at(1),
              url: a.href
            });
          }
        });
        return loydetyt;
      }, haku);

      swampLevyt.forEach(l => {
        const hintaNumero = parseFloat(l.rawHinta.replace(',', '.'));
        if (!isNaN(hintaNumero) && hintaNumero > 0) {
          tulokset.push({
            id: 'swamp-' + l.url,
            artisti: l.artisti,
            nimi: l.nimi,
            formaatti: l.formaatti,
            hinta: l.rawHinta + ' €',
            hintaNumero: hintaNumero,
            kauppa: 'Swamp Music (Tampere)',
            url: l.url
          });
        }
      });
      console.log('Swamp valmis, osumia yhteensä nyt:', tulokset.length);
    } catch (e) {
      console.log('Swamp virhe:', e.message);
    }
  }

  await browser.close();

  // 3. ANTIKVARIAATTI AIKAKONE (Tampere)
  try {
    const base = 'https:' + SLASH + SLASH + '://aikakoneantikva.com';
    const paaRes = await axios.get(base + SLASH + 'levytetu.html', { responseType: 'arraybuffer' });
    const $paa = cheerio.load(paaRes.data.toString('latin1'));
    const alasivut = new Set();
    $paa('a').each((i, el) => {
      const href = $paa(el).attr('href') || '';
      if (href.endsWith('.html') && !href.startsWith('http') && !href.includes('index')) {
        alasivut.add(base + SLASH + href.replace(/^\//, ''));
      }
    });

    for (const sivuUrl of alasivut) {
      try {
        const res = await axios.get(sivuUrl, { responseType: 'arraybuffer' });
        const html = res.data.toString('latin1');
        const rivit = html.split(/<br\s*\/?>|<\/p>|<\/tr>|\n/i);
        for (const rivi of rivit) {
          const puhdas = rivi.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
          if (/jackson/i.test(puhdas) && puhdas.length > 5 && puhdas.length < 250) {
            const hintaMatch = puhdas.match(/(\d+(?:[,.]\d{1,2})?)\s*€|(\d+)\s*e\b/i);
            const arvo = hintaMatch ? (hintaMatch.at(1) || hintaMatch.at(2)) : null;
            const hintaNumero = arvo ? parseFloat(arvo.replace(',', '.')) : 999;
            tulokset.push({
              id: 'aikakone-' + puhdas.slice(0, 45),
              artisti: 'Michael Jackson / Jacksons',
              nimi: puhdas,
              formaatti: /\bCD\b|cd-levyt/i.test(puhdas + ' ' + sivuUrl) ? 'CD' : 'LP',
              hinta: hintaNumero < 999 ? hintaNumero.toFixed(2).replace('.', ',') + ' €' : 'Katso lista',
              hintaNumero: hintaNumero,
              kauppa: 'Antikvariaatti Aikakone (Tampere)',
              url: sivuUrl
            });
          }
        }
      } catch (e) {}
    }
  } catch (e) {
    console.log('Aikakone virhe:', e.message);
  }

  // Poistetaan duplikaatit ja järjestetään halvimmasta kalleimpaan
  const kaikkiMap = new Map();
  tulokset.forEach(levy => kaikkiMap.set(levy.id, levy));
  const kaikkiLevyt = Array.from(kaikkiMap.values()).sort((a, b) => a.hintaNumero - b.hintaNumero);

  for (const levy of kaikkiLevyt) {
    if (!vanhatIdt.has(levy.id) && levy.hintaNumero <= HINTARAJA) {
      await lahetaPushIlmoitus(
        'Halpa MJ-levy (' + levy.hinta + ')!',
        levy.nimi + ' – ' + levy.kauppa,
        levy.url
      );
    }
  }

  fs.writeFileSync('levyt.json', JSON.stringify(kaikkiLevyt, null, 2));
  console.log('Valmis! Tallennettu yhteensä ' + kaikkiLevyt.length + ' levyä.');
}

aja();
