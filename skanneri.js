const { chromium } = require('playwright');
const axios = require('axios');
const fs = require('fs');

const NTFY_KANAVA = 'jimi_levytutka_tre_99';
const HINTARAJA = 20.0;

async function lahetaPushIlmoitus(otsikko, viesti, url) {
  try {
  await axios.post('https://ntfy.sh' + '/' + NTFY_KANAVA, viesti, {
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
  const axPolut = [
    { url: 'https://levykauppax.fi' + '/artist/jackson_michael/', artisti: 'Michael Jackson' },
    { url: 'https://levykauppax.fi' + '/artist/jacksons/', artisti: 'The Jacksons' },
    { url: 'https://levykauppax.fi' + '/artist/jackson_5/', artisti: 'Jackson 5' }
  ];

  for (const sivu of axPolut) {
    try {
      console.log('Avataan Äx:', sivu.url);
      await page.goto(sivu.url, { waitUntil: 'domcontentloaded', timeout: 25000 });
      await page.waitForTimeout(3000);
      const axTeksti = await page.evaluate(() => document.body.innerText);
console.log('ÄX NÄKYMÄ:', axTeksti.replace(/\s+/g, ' ').slice(0, 350));

      // Klikataan mahdollinen evästenappi pois edestä
      try {
        await page.locator('button:has-text("Hyväksy"), button:has-text("Accept"), button:has-text("OK")').first().click({ timeout: 2000 });
      } catch (e) {}

      const axLevyt = await page.evaluate((artistiNimi) => {
        const loydetyt = [];
        // Käydään läpi kaikki sivun tuoterivit/laatikot laajasti
        const kaikki = Array.from(document.querySelectorAll('li, article, tr, div'));
        kaikki.forEach(el => {
          const teksti = (el.innerText || '').replace(/\s+/g, ' ').trim();
          if (teksti.length < 15 || teksti.length > 500 || !teksti.includes('€')) return;
          if (!/jackson/i.test(teksti)) return;

          const hinnat = teksti.match(/(\d+[,.]\d{2})\s*€/g);
          if (!hinnat || hinnat.length === 0) return;

          const a = el.querySelector('a');
          if (!a || !a.href) return;

          // Poimitaan otsikko: joko linkin teksti tai teksti kaksoispisteen jälkeen
          let nimi = a.innerText.replace(/\s+/g, ' ').replace(/\d+[,.]\d{2}\s*€/g, '').trim();
          if (!nimi || nimi.length < 2) {
            const m = teksti.match(/Jackson[^:]*:\s*([^•\n€]+)/i);
            if (m && m.at(1)) nimi = m.at(1).trim();
          }
          if (!nimi || nimi.length < 2) return;

          const viimeinenHinta = hinnat.at(-1).replace('€', '').trim();
          const onLP = /\b(2LP|3LP|LP|Vinyyli|Vinyylisinglet|12"|7")\b/i.test(teksti);
          const onCD = /\b(2CD|3CD|CD)\b/i.test(teksti);
          const formaatti = onLP ? 'LP' : (onCD ? 'CD' : 'MUU');
          const onKaytetty = /Käytetty/i.test(teksti);

          loydetyt.push({
            artisti: artistiNimi,
            nimi: onKaytetty && !/käytetty/i.test(nimi) ? nimi + ' (Käytetty)' : nimi,
            formaatti: formaatti,
            rawHinta: viimeinenHinta,
            url: a.href
          });
        });
        return loydetyt;
      }, sivu.artisti);

      axLevyt.forEach(l => {
        const hintaNumero = parseFloat(l.rawHinta.replace(',', '.'));
        if (!isNaN(hintaNumero) && hintaNumero > 0) {
          tulokset.push({
            id: 'ax-' + l.nimi + '-' + l.formaatti + '-' + l.rawHinta,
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

  // 2. SWAMP MUSIC (Tampere)
  const swampHakusanat = [
    { sana: 'Michael Jackson', artisti: 'Michael Jackson' },
    { sana: 'Jacksons', artisti: 'The Jacksons' }
  ];

  for (const haku of swampHakusanat) {
    try {
      console.log('Avataan Swamp ja haetaan:', haku.sana);
      await page.goto('https://swampmusic.com', { waitUntil: 'domcontentloaded', timeout: 25000 });
      await page.waitForTimeout(3500);
      const swampTeksti = await page.evaluate(() => document.body.innerText);
console.log('SWAMP NÄKYMÄ:', swampTeksti.replace(/\s+/g, ' ').slice(0, 350));

      try {
        await page.locator('button:has-text("Hyväksy"), button:has-text("Salli"), button:has-text("OK")').first().click({ timeout: 2000 });
      } catch (e) {}

      const hakukentta = page.locator('input[type="search"], input[type="text"], input[placeholder*="Hae"], input[placeholder*="Etsi"]').first();
      await hakukentta.fill(haku.sana);
      await hakukentta.press('Enter');
      await page.waitForTimeout(3500);

      const swampLevyt = await page.evaluate((artistiNimi) => {
        const loydetyt = [];
        document.querySelectorAll('div, li, article').forEach(el => {
          const teksti = (el.innerText || '').replace(/\s+/g, ' ').trim();
          if (teksti.length < 15 || teksti.length > 400 || !teksti.includes('€')) return;
          if (!/jackson/i.test(teksti)) return;

          const hintaMatch = teksti.match(/(\d+[,.]\d{2})\s*€/);
          const a = el.querySelector('a');
          if (!hintaMatch || !a || !a.href) return;

          const nimi = a.innerText.replace(/\s+/g, ' ').replace(/\d+[,.]\d{2}\s*€/g, '').trim();
          if (!nimi || nimi.length < 2) return;

          const onLP = /\b(2LP|LP|VINYL|VINYYLI|12"|7")\b/i.test(teksti);
          const onCD = /\bCD\b/i.test(teksti);
          loydetyt.push({
            artisti: artistiNimi,
            nimi: nimi,
            formaatti: onLP ? 'LP' : (onCD ? 'CD' : 'MUU'),
            rawHinta: hintaMatch.at(1),
            url: a.href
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

  // 3. ANTIKVARIAATTI AIKAKONE (Playwright-selaimella, niin ei tule 403-estoa!)
  const aikakoneSivut = [
    'http://aikakoneantikva.com' + '/soulfunk.html',
    'http://aikakoneantikva.com' + '/cd-levyt.html',
    'http://aikakoneantikva.com' + '/ulkosing.html'
  ];

  for (const sivuUrl of aikakoneSivut) {
    try {
      console.log('Avataan Aikakone:', sivuUrl);
      await page.goto(sivuUrl, { waitUntil: 'domcontentloaded', timeout: 20000 });
      await page.waitForTimeout(1500);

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
