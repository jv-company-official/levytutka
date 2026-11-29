const axios = require('axios');
const cheerio = require('cheerio');
const fs = require('fs');

const NTFY_KANAVA = 'jimi_levytutka_tre_99';
const HINTARAJA = 20.0;

const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'fi-FI,fi;q=0.9,en;q=0.8'
};

async function lahetaPushIlmoitus(otsikko, viesti, url) {
  try {
    await axios.post('https://ntfy.sh' + NTFY_KANAVA, viesti, {
      headers: {
        'Title': otsikko,
        'Click': url,
        'Tags': 'cd,fire'
      }
    });
    console.log('Push-ilmoitus lähetetty:', otsikko);
  } catch (e) {
    console.error('Push-virhe:', e.message);
  }
}

// 1. Levykauppa Äx
async function haeLevykauppaAx() {
  const tulokset = [];
  const hakusanat = ['michael+jackson', 'jacksons'];

  for (const haku of hakusanat) {
    try {
      const url = 'https://levykauppax.fi' + haku;
      const { data } = await axios.get(url, { headers: HEADERS });
      const $ = cheerio.load(data);

      $('a').each((i, el) => {
        const href = $(el).attr('href') || '';
        if (!href.match(/^\/(artist|single|album|dvd|book|merch)\/[^/]+\/[^/]+/)) return;

        const rivi = $(el).closest('tr, li, .product-list-item, .release-item, div[class*="product"], div[class*="release"], div[class*="item"]');
        const teksti = (rivi.length ? rivi.text() : $(el).parent().text()).replace(/\s+/g, ' ').trim();
        const hintaMatch = teksti.match(/(\d+[,.]\d{2})\s*€/);

        if (hintaMatch && hintaMatch.at(1)) {
          const rawHinta = hintaMatch.at(1);
          const hintaStr = rawHinta.replace(',', '.');
          const hintaNumero = parseFloat(hintaStr);
          const onLP = /\bLP\b|Vinyyli|12"|7"/i.test(teksti);
          const onCD = /\bCD\b/i.test(teksti);
          const formaatti = onLP ? 'LP' : (onCD ? 'CD' : 'MUU');
          const onKaytetty = /Käytetty/i.test(teksti);

          let nimi = $(el).text().replace(/\s+/g, ' ').trim();
          if (!nimi || nimi.length < 2 || nimi.includes('€')) return;

          const kokoUrl = 'https://levykauppax.fi' + href;

          tulokset.push({
            id: 'ax-' + kokoUrl + '-' + hintaStr,
            artisti: haku.includes('michael') ? 'Michael Jackson' : 'The Jacksons',
            nimi: onKaytetty ? nimi + ' (Käytetty)' : nimi,
            formaatti: formaatti,
            hinta: rawHinta + ' €',
            hintaNumero: hintaNumero,
            kauppa: 'Levykauppa Äx (Tilattavissa Tre)',
            url: kokoUrl
          });
        }
      });
    } catch (e) {
      console.log('Äx hakuvirhe:', e.message);
    }
  }
  console.log('Äx löysi: ' + tulokset.length + ' osumaa');
  return tulokset;
}

// 2. Antikvariaatti Aikakone (Tampere)
async function haeAikakone() {
  const tulokset = [];
  const sivut = [
    'https://aikakoneantikva.com',
    'https://aikakoneantikva.com'
  ];

  for (const sivuUrl of sivut) {
    try {
      const { data } = await axios.get(sivuUrl, {
        responseType: 'arraybuffer',
        headers: HEADERS
      });
      const html = data.toString('latin1');
      const rivit = html.split(/<br\s*\/?>|<\/p>|<\/tr>|\n/i);

      for (const rivi of rivit) {
        const puhdas = rivi.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
        if (/jackson/i.test(puhdas) && puhdas.length > 5 && puhdas.length < 250) {
          const hintaMatch = puhdas.match(/(\d+(?:[,.]\d{1,2})?)\s*€|(\d+)\s*e\b/i);
          const arvo = hintaMatch ? (hintaMatch.at(1) || hintaMatch.at(2)) : null;
          const hintaNumero = arvo ? parseFloat(arvo.replace(',', '.')) : 999;

          tulokset.push({
            id: 'aikakone-' + puhdas.slice(0, 40),
            artisti: 'Michael Jackson / Jacksons',
            nimi: puhdas,
            formaatti: /\bCD\b/i.test(puhdas) ? 'CD' : 'LP',
            hinta: hintaNumero < 999 ? hintaNumero.toFixed(2).replace('.', ',') + ' €' : 'Katso lista',
            hintaNumero: hintaNumero,
            kauppa: 'Antikvariaatti Aikakone (Tampere)',
            url: sivuUrl
          });
        }
      }
    } catch (e) {
      console.log('Aikakone hakuvirhe:', sivuUrl, e.message);
    }
  }
  console.log('Aikakone löysi: ' + tulokset.length + ' osumaa');
  return tulokset;
}

// 3. Swamp Music (Tampere)
async function haeSwamp() {
  const tulokset = [];
  const hakusanat = ['michael+jackson', 'jacksons'];

  for (const haku of hakusanat) {
    try {
      const url = 'https://swampmusic.com' + haku;
      const { data } = await axios.get(url, { headers: HEADERS });
      const $ = cheerio.load(data);

      $('.product-layout, .product-thumb, .product-grid, .product-list').each((i, el) => {
        const nimi = $(el).find('h4 a, .name a, .caption a').first().text().trim();
        const linkki = $(el).find('h4 a, .name a, .caption a').first().attr('href');
        const hintaTeksti = $(el).find('.price').text().trim();
        const hintaMatch = hintaTeksti.match(/(\d+[,.]\d{2})/);

        if (nimi && hintaMatch && hintaMatch.at(1)) {
          const rawHinta = hintaMatch.at(1);
          const hintaNumero = parseFloat(rawHinta.replace(',', '.'));
          tulokset.push({
            id: 'swamp-' + nimi + '-' + rawHinta,
            artisti: haku.includes('michael') ? 'Michael Jackson' : 'The Jacksons',
            nimi: nimi,
            formaatti: /\bLP\b|VINYL|12"|7"/i.test(nimi) ? 'LP' : (/\bCD\b/i.test(nimi) ? 'CD' : 'MUU'),
            hinta: rawHinta + ' €',
            hintaNumero: hintaNumero,
            kauppa: 'Swamp Music (Tampere)',
            url: linkki || url
          });
        }
      });
    } catch (e) {
      console.log('Swamp hakuvirhe:', e.message);
    }
  }
  console.log('Swamp löysi: ' + tulokset.length + ' osumaa');
  return tulokset;
}

async function aja() {
  console.log('Aloitetaan levyhaku...');
  let vanhatLevyt = [];
  try {
    vanhatLevyt = JSON.parse(fs.readFileSync('levyt.json', 'utf8'));
  } catch (e) {}

  const vanhatIdt = new Set(vanhatLevyt.map(l => l.id));

  const [ax, aikakone, swamp] = await Promise.all([
    haeLevykauppaAx(),
    haeAikakone(),
    haeSwamp()
  ]);

  const kaikkiMap = new Map();
  [...ax, ...aikakone, ...swamp].forEach(levy => {
    kaikkiMap.set(levy.id, levy);
  });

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
