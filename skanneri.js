const { chromium } = require('playwright');
const axios = require('axios');
const fs = require('fs');

const NTFY_KANAVA = 'jimi_levytutka_tre_99';
const HINTARAJA = 20.0;

function teeUrl(osat) {
  return osat.join('/');
}

async function lahetaPushIlmoitus(otsikko, viesti, url) {
  try {
    const ntfyUrl = teeUrl(['https:', '', 'ntfy.sh', NTFY_KANAVA]);
    await axios.post(ntfyUrl, viesti, {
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

  // 1. LEVYKAUPPA ÄX
  const axSivut = [
    { url: 'https://www.levykauppax.fi/artist/jackson_michael/', artisti: 'Michael Jackson' },
    { url: 'https://www.levykauppax.fi/artist/jacksons/', artisti: 'The Jacksons' },
    { url: 'https://www.levykauppax.fi/artist/jackson_5/', artisti: 'Jackson 5' }
  ];

  for (const sivu of axSivut) {
    try {
      console.log('Avataan Äx:', sivu.url);
      await page.goto(sivu.url, { waitUntil: 'domcontentloaded', timeout: 25000 });
      await page.waitForTimeout(3000);

      const axLevyt = await page.evaluate((artistiNimi) => {
        const loydetyt = [];
        document.querySelectorAll('li, article, .release, .product, tr, div').forEach(el => {
          const teksti = (el.innerText || '').replace(/\s+/g, ' ').trim();
          if (teksti.length < 15 || teksti.length > 450 || !teksti.includes('€')) return;

          const hintaMatch = teksti.match(/(\d+[,.]\d{2})\s*€/);
          if (!hintaMatch) return;

          const linkkiEl = el.querySelector('a');
          if (!linkkiEl || !linkkiEl.href) return;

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
        if (!l.rawHinta) return;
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
      console.log('Äx valmis, osumia yhteensä nyt:', tulokset.length);
    } catch (e) {
      console.log('Äx virhe:', e.message);
    }
  }

// 2. SWAMP MUSIC (Avaa etusivun ja kirjoittaa hakukenttään)
  const swampHakusanat = [
    { sana: 'Michael Jackson', artisti: 'Michael Jackson' },
    { sana: 'Jacksons', artisti: 'The Jacksons' }
  ];

  for (const haku of swampHakusanat) {
    try {
      console.log('Avataan Swamp ja haetaan:', haku.sana);
      await page.goto('https://www.swampmusic.com/', { waitUntil: 'domcontentloaded', timeout: 25000 });
      await page.waitForTimeout(2000);

      // Etsitään sivun hakukenttä, kirjoitetaan artisti ja painetaan Enter
      const hakukentta = page.locator('input[type="search"], input[type="text"], input[placeholder*="Hae"], input[placeholder*="Search"]').first();
      await hakukentta.fill(haku.sana);
      await hakukentta.press('Enter');
      await page.waitForTimeout(3000);

      const swampLevyt = await page.evaluate((artistiNimi) => {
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
              artisti: artistiNimi,
              nimi: nimi,
              formaatti: onLP ? 'LP' : (onCD ? 'CD' : 'MUU'),
              rawHinta: hintaMatch.at(1),
              url: a.href
            });
          }
        });
        return loydetyt;
      }, haku.artisti);

      swampLevyt.forEach(l => {
        if (!l.rawHinta) return;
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

  // 3. ANTIKVARIAATTI AIKAKONE (Tampere)
 const aikakoneSivut = [
    'http://aikakoneantikva.com/soulfunk.html/',
    'https://www.aikakoneantikva.com/cd-levyt.html',
    'https://www.aikakoneantikva.com/ulkosing.html'
  ];

  for (const sivuUrl of aikakoneSivut) {
    try {
      console.log('Avataan Aikakone:', sivuUrl);
      const res = await axios.get(sivuUrl, { responseType: 'arraybuffer', timeout: 10000 });
      const html = res.data.toString('latin1');
      const rivit = html.split(/<br\s*\/?>|<\/p>|<\/tr>|\n/i);

      for (const rivi of rivit) {
        const puhdas = rivi.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
        if (/jackson,\s*(michael|jermaine|janet)|jacksons/i.test(puhdas) && puhdas.length > 5 && puhdas.length < 250) {
          const hintaMatch = puhdas.match(/(\d+(?:[,.]\d{1,2})?)\s*€|(\d+(?:[,.]\d{1,2})?)\s*e\b/i);
          const arvo = hintaMatch ? (hintaMatch.at(1) || hintaMatch.at(2)) : null;
          const hintaNumero = arvo ? parseFloat(arvo.replace(',', '.')) : 999;

          tulokset.push({
            id: 'aikakone-' + puhdas.slice(0, 45),
            artisti: 'Michael Jackson / Jacksons',
            nimi: puhdas,
            formaatti: /\bCD\b|cdlevyt/i.test(puhdas + ' ' + sivuUrl) ? 'CD' : 'LP',
            hinta: hintaNumero < 999 ? hintaNumero.toFixed(2).replace('.', ',') + ' €' : 'Katso lista',
            hintaNumero: hintaNumero,
            kauppa: 'Antikvariaatti Aikakone (Tampere)',
            url: sivuUrl
          });
        }
      }
    } catch (e) {
      console.log('Aikakone virhe:', sivuUrl, e.message);
    }
  }
  console.log('Aikakone valmis, osumia yhteensä nyt:', tulokset.length);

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
