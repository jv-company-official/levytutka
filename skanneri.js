const axios = require('axios');
const cheerio = require('cheerio');
const fs = require('fs');

const NTFY_KANAVA = 'jimi_levytutka_tre_99';
const HINTARAJA = 20.0;
const SLASH = String.fromCharCode(47);

const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'fi-FI,fi;q=0.9,en;q=0.8'
};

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

// 1. Levykauppa Äx
async function haeLevykauppaAx() {
  const tulokset = [];
  const base = 'https:' + SLASH + SLASH + 'www.levykauppax.fi';
  const sivut = [
    { url: base + SLASH + 'artist' + SLASH + 'jackson_michael' + SLASH, artisti: 'Michael Jackson' },
    { url: base + SLASH + 'artist' + SLASH + 'jackson_michael' + SLASH + '?pcond2=used', artisti: 'Michael Jackson' },
    { url: base + SLASH + 'artist' + SLASH + 'jacksons' + SLASH, artisti: 'The Jacksons' },
    { url: base + SLASH + 'artist' + SLASH + 'jackson_5' + SLASH, artisti: 'Jackson 5' }
  ];

  for (const sivu of sivut) {
    try {
      const { data } = await axios.get(sivu.url, { headers: HEADERS });
      const $ = cheerio.load(data);

      $('li, .release, .product, article, tr').each((i, el) => {
        const teksti = $(el).text().replace(/\s+/g, ' ').trim();
        if (!/jackson/i.test(teksti) || teksti.length > 600) return;

        const hintaMatch = teksti.match(/(\d+[,.]\d{2})\s*€/);
        if (!hintaMatch || !hintaMatch.at(1)) return;

        const rawHinta = hintaMatch.at(1);
        const hintaNumero = parseFloat(rawHinta.replace(',', '.'));
        if (isNaN(hintaNumero) || hintaNumero <= 0) return;

        let nimi = '';
        const kaksoispisteMatch = teksti.match(/Jackson[^:]*:\s*([^•\n]+?)(?:Tuotetta|Enää|Toimitusaika|Levy-yhtiö|Julkaisuvuosi|LP|CD|2LP|3LP|Kasetti|\d+[,.]\d{2}\s*€)/i);
        if (kaksoispisteMatch && kaksoispisteMatch.at(1)) {
          nimi = kaksoispisteMatch.at(1).trim();
        } else {
          nimi = $(el).find('a').filter((idx, a) => $(a).text().trim().length > 2).first().text().trim();
        }
        if (!nimi || nimi.length < 2) return;

        const onLP = /\b(2LP|3LP|LP|Vinyyli|12"|7")\b/i.test(teksti);
        const onCD = /\b(2CD|3CD|CD)\b/i.test(teksti);
        const formaatti = onLP ? 'LP' : (onCD ? 'CD' : 'MUU');
        const onKaytetty = /Käytetty/i.test(teksti);

        const href = $(el).find('a').first().attr('href') || '';
        const kokoUrl = href.startsWith('http') ? href : (href ? base + href : sivu.url);

        tulokset.push({
          id: 'ax-' + nimi + '-' + formaatti + '-' + rawHinta,
          artisti: sivu.artisti,
          nimi: onKaytetty && !/käytetty/i.test(nimi) ? nimi + ' (Käytetty)' : nimi,
          formaatti: formaatti,
          hinta: rawHinta + ' €',
          hintaNumero: hintaNumero,
          kauppa: 'Levykauppa Äx (Tilattavissa Tre)',
          url: kokoUrl
        });
      });
    } catch (e) {
      console.log('Äx hakuvirhe:', sivu.url, e.message);
    }
  }
  console.log('Äx löysi: ' + tulokset.length + ' osumaa');
  return tulokset;
}

// 2. Swamp Music (Tampere)
async function haeSwamp() {
  const tulokset = [];
  const base = 'https:' + SLASH + SLASH + '://swampmusic.com';
  const hakusanat = ['michael+jackson', 'jacksons'];

  for (const haku of hakusanat) {
    try {
      const url = base + SLASH + 'search?q=' + haku;
      const { data } = await axios.get(url, { headers: HEADERS });
      const $ = cheerio.load(data);

      $('a').each((i, el) => {
        const href = $(el).attr('href') || '';
        if (!href.match(/\/p\d+-/)) return;

        const laatikko = $(el).closest('div, li, article');
        const teksti = laatikko.text().replace(/\s+/g, ' ').trim();
        const hintaMatch = teksti.match(/(\d+[,.]\d{2})\s*€/);

        let nimi = $(el).text().replace(/\s+/g, ' ').trim();
        if (!nimi || nimi.length < 3) {
          nimi = laatikko.find('h2, h3, h4, .title').first().text().trim();
        }

        if (nimi && hintaMatch && hintaMatch.at(1) && /jackson/i.test(nimi + ' ' + teksti)) {
          const rawHinta = hintaMatch.at(1);
          const hintaNumero = parseFloat(rawHinta.replace(',', '.'));
          const kokoUrl = href.startsWith('http') ? href : base + href;

          tulokset.push({
            id: 'swamp-' + href,
            artisti: haku.includes('michael') ? 'Michael Jackson' : 'The Jacksons',
            nimi: nimi,
            formaatti: /\b(2LP|LP|VINYL|12"|7")\b/i.test(nimi + ' ' + teksti) ? 'LP' : (/\bCD\b/i.test(nimi + ' ' + teksti) ? 'CD' : 'MUU'),
            hinta: rawHinta + ' €',
            hintaNumero: hintaNumero,
            kauppa: 'Swamp Music (Tampere)',
            url: kokoUrl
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

// 3. Antikvariaatti Aikakone (Tampere)
async function haeAikakone() {
  const tulokset = [];
  const base = 'https:' + SLASH + SLASH + '://aikakoneantikva.com';
  try {
    const paaUrl = base + SLASH + 'levytetu.html';
    const paaRes = await axios.get(paaUrl, { responseType: 'arraybuffer', headers: HEADERS });
    const paaHtml = paaRes.data.toString('latin1');
    const $paa = cheerio.load(paaHtml);

    const alasivut = new Set();
    $paa('a').each((i, el) => {
      const href = $paa(el).attr('href') || '';
      if (href.endsWith('.html') && !href.startsWith('http') && !href.includes('index')) {
        alasivut.add(base + SLASH + href.replace(/^\//, ''));
      }
    });

    for (const sivuUrl of alasivut) {
      try {
        const res = await axios.get(sivuUrl, { responseType: 'arraybuffer', headers: HEADERS });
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
    console.log('Aikakone hakuvirhe:', e.message);
  }
  console.log('Aikakone löysi: ' + tulokset.length + ' osumaa');
  return tulokset;
}

async function aja() {
  console.log('Aloitetaan levyhaku...');
  let vanhatLevyt = [];
  try {
    vanhatLevyt = JSON.parse(fs.readFileSync('levyt.json', 'utf8'));
  } catch (e) {}

  const vanhatIdt = new Set(vanhatLevyt.map(l => l.id));

  const [ax, swamp, aikakone] = await Promise.all([
    haeLevykauppaAx(),
    haeSwamp(),
    haeAikakone()
  ]);

  const kaikkiMap = new Map();
  [...ax, ...swamp, ...aikakone].forEach(levy => {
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
