const { chromium } = require('playwright');
const axios = require('axios');
const fs = require('fs');

const NTFY_KANAVA = 'jimi_levytutka_tre_99';
const HINTARAJA = 20.0;

async function lahetaPushIlmoitus(otsikko, viesti, url) {
  try {
    const ntfyUrl = 'https://ntfy.sh' + '/' + NTFY_KANAVA;
    await axios.post(ntfyUrl, viesti, {
      headers: {
        'Title': otsikko,
        'Click': url,
        'Tags': 'cd,fire'
      }
    });
    console.log('Push lähetetty:', otsikko);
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

  // 1. SWAMP MUSIC (Tampere - etsitään suoraan sivun tuotekortit haun jälkeen)
  const swampHakusanat = [
    { sana: 'Michael Jackson', artisti: 'Michael Jackson' },
    { sana: 'Jacksons', artisti: 'The Jacksons' }
  ];

  for (const haku of swampHakusanat) {
    try {
      console.log('Avataan Swamp ja haetaan:', haku.sana);
      await page.goto('https://swampmusic.com' + '/', { waitUntil: 'domcontentloaded', timeout: 25000 });
      await page.waitForTimeout(2000);

      // Kirjoitetaan hakukenttään
      const hakukentta = page.locator('input').first();
      await hakukentta.fill(haku.sana);
      await hakukentta.press('Enter');
      await page.waitForTimeout(4000);

      const swampLevyt = await page.evaluate((artistiNimi) => {
        const loydetyt = [];
        // Swampin tuotekortissa on kuva/otsikko ja hinta (esim. "29,95 €")
        document.querySelectorAll('div, li, article, td').forEach(el => {
          const teksti = (el.innerText || '').replace(/\s+/g, ' ').trim();
          if (teksti.length < 15 || teksti.length > 350) return;
          if (!/jackson/i.test(teksti) || !teksti.includes('€')) return;

          const hintaMatch = teksti.match(/(\d+[,.]\d{2})\s*€/);
          if (!hintaMatch) return;

          // Otetaan ensimmäinen rivi tai linkki otsikoksi
          const rivit = (el.innerText || '').split('\n').map(r => r.trim()).filter(r => r.length > 3 && !r.includes('€') && !/Lisää ostoskoriin|Saatavilla|Lisätiedot/i.test(r));
          const nimi = rivit.at(0);
          if (!nimi) return;

          const a = el.querySelector('a');
          const url = a && a.href ? a.href : window.location.href;
          const onLP = /\b(2LP|3LP|LP|VINYL|VINYYLI|12"|7")\b/i.test(teksti);
          const onCD = /\bCD\b/i.test(teksti);

          loydetyt.push({
            artisti: artistiNimi,
            nimi: nimi,
            formaatti: onLP ? 'LP' : (onCD ? 'CD' : 'MUU'),
            rawHinta: hintaMatch.at(1),
            url: url
          });
        });
        return loydetyt;
      }, haku.artisti);

      swampLevyt.forEach(l => {
        if (!l.rawHinta) return;
        const hintaNumero = parseFloat(l.rawHinta.replace(',', '.'));
        if (!isNaN(hintaNumero) && hintaNumero > 0) {
          tulokset.push({
            id: 'swamp-' + l.nimi + '-' + l.rawHinta,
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

  // 2. ANTIKVARIAATTI AIKAKONE (Tampere - www-osoitteilla)
  const aikakoneSivut = [
    'http://www.aikakoneantikva.com' + '/soulfunk.html',
    'http://www.aikakoneantikva.com' + '/cd-levyt.html',
    'http://www.aikakoneantikva.com' + '/ulkosing.html'
  ];

  for (const sivuUrl of aikakoneSivut) {
    try {
      console.log('Avataan Aikakone:', sivuUrl);
      await page.goto(sivuUrl, { waitUntil: 'domcontentloaded', timeout: 20000 });
      await page.waitForTimeout(2000);

      const sivuTeksti = await page.evaluate(() => document.body.innerText);
      const rivit = sivuTeksti.split('\n');

      for (const rivi of rivit) {
        const puhdas = rivi.replace(/\s+/g, ' ').trim();
        if (/jackson,\s*(michael|jermaine|janet)|jacksons/i.test(puhdas) && puhdas.length > 5 && puhdas.length < 250) {
          const hintaMatch = puhdas.match(/(\d+(?:[,.]\d{1,2})?)\s*€|(\d+(?:[,.]\d{1,2})?)\s*e\b/i);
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
      console.log('Aikakone sivu valmis, osumia yhteensä nyt:', tulokset.length);
    } catch (e) {
      console.log('Aikakone virhe:', sivuUrl, e.message);
    }
  }

  await browser.close();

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
