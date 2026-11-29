const axios = require('axios');
const cheerio = require('cheerio');
const fs = require('fs');

const NTFY_KANAVA = 'jimi_levytutka_tre_99';
const HINTARAJA = 20.0;

async function lahetaPushIlmoitus(otsikko, viesti, url) {
  try {
    await axios.post(`https://ntfy.sh{NTFY_KANAVA}`, viesti, {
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

// 1. Levykauppa Äx (Koko valikoima: tilattavissa Tampereelle)
async function haeLevykauppaAx() {
  const tulokset = [];
  const osoitteet = [
    'https://levykauppax.fi',
    'https://levykauppax.fi',
    'https://levykauppax.fi'
  ];

  for (const url of osoitteet) {
    try {
      const { data } = await axios.get(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
      const $ = cheerio.load(data);

      $('.product-list-item, .release-item, article').each((i, el) => {
        const teksti = $(el).text().replace(/\s+/g, ' ').trim();
        const linkki = $(el).find('a').attr('href');
        const hintaMatch = teksti.match(/(\d+[,.]\d{2})\s*€/);

        if (hintaMatch && linkki) {
          const hintaStr = hintaMatch.replace(',', '.');
          const hintaNumero = parseFloat(hintaStr);
          const onLP = /LP|Vinyyli|12"|7"/i.test(teksti);
          const onCD = /CD/i.test(teksti);
          const formaatti = onLP ? 'LP' : (onCD ? 'CD' : 'MUU');
          const onKaytetty = /Käytetty/i.test(teksti);

          const nimi = $(el).find('h2, h3, .title, .release-title').first().text().trim() || teksti.slice(0, 60);
          const kokoUrl = linkki.startsWith('http') ? linkki : `https://levykauppax.fi${linkki}`;

          if (nimi && hintaNumero > 0) {
            tulokset.push({
              id: `ax-${kokoUrl}-${hintaStr}`,
              artisti: url.includes('jackson_michael') ? 'Michael Jackson' : 'The Jacksons / Jackson 5',
              nimi: onKaytetty ? `${nimi} (Käytetty)` : nimi,
              formaatti,
              hinta: `${hintaMatch} €`,
              hintaNumero,
              kauppa: 'Levykauppa Äx (Tilattavissa Tre)',
              url: kokoUrl
            });
          }
        }
      });
    } catch (e) {
      console.log('Äx hakuvirhe:', e.message);
    }
  }
  return tulokset;
}

// 2. Antikvariaatti Aikakone (Tampere)
async function haeAikakone() {
  const tulokset = [];
  try {
    const { data } = await axios.get('https://aikakoneantikva.com', {
      responseType: 'arraybuffer',
      headers: { 'User-Agent': 'Mozilla/5.0' }
    });
    const html = data.toString('latin1');
    const rivit = html.split(/<br\s*\/?>|\n/i);

    for (const rivi of rivit) {
      const puhdas = rivi.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
      if (/jackson/i.test(puhdas)) {
        const hintaMatch = puhdas.match(/(\d+(?:[,.]\d{1,2})?)\s*€|(\d+)\s*e\b/i);
        const arvo = hintaMatch ? (hintaMatch || hintaMatch) : null;
        const hintaNumero = arvo ? parseFloat(arvo.replace(',', '.')) : 0;
        tulokset.push({
          id: `aikakone-${puhdas.slice(0, 30)}`,
          artisti: 'Michael Jackson / Jacksons',
          nimi: puhdas,
          formaatti: /CD/i.test(puhdas) ? 'CD' : 'LP',
          hinta: hintaNumero > 0 ? `${hintaNumero.toFixed(2).replace('.', ',')} €` : 'Katso sivu',
          hintaNumero: hintaNumero || 999,
          kauppa: 'Antikvariaatti Aikakone (Tampere)',
          url: 'https://aikakoneantikva.com'
        });
      }
    }
  } catch (e) {
    console.log('Aikakone hakuvirhe:', e.message);
  }
  return tulokset;
}

// 3. Swamp Music (Tampere)
async function haeSwamp() {
  const tulokset = [];
  try {
    const { data } = await axios.get('https://swampmusic.com', {
      headers: { 'User-Agent': 'Mozilla/5.0' }
    });
    const $ = cheerio.load(data);

    $('.product-layout, .product-thumb').each((i, el) => {
      const nimi = $(el).find('.caption h4 a, .name a').text().trim();
      const linkki = $(el).find('.caption h4 a, .name a').attr('href');
      const hintaTeksti = $(el).find('.price').text().trim();
      const hintaMatch = hintaTeksti.match(/(\d+[,.]\d{2})/);

      if (nimi && hintaMatch) {
        const hintaNumero = parseFloat(hintaMatch.replace(',', '.'));
        tulokset.push({
          id: `swamp-${nimi}-${hintaMatch}`,
          artisti: 'Michael Jackson',
          nimi,
          formaatti: /LP|VINYL/i.test(nimi) ? 'LP' : (/CD/i.test(nimi) ? 'CD' : 'MUU'),
          hinta: `${hintaMatch} €`,
          hintaNumero,
          kauppa: 'Swamp Music (Tampere)',
          url: linkki || 'https://swampmusic.com'
        });
      }
    });
  } catch (e) {
    console.log('Swamp hakuvirhe:', e.message);
  }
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
        `Halpa MJ-levy (${levy.hinta})!`,
        `${levy.nimi} – ${levy.kauppa}`,
        levy.url
      );
    }
  }

  fs.writeFileSync('levyt.json', JSON.stringify(kaikkiLevyt, null, 2));
  console.log(`Valmis! Tallennettu ${kaikkiLevyt.length} levyä.`);
}

aja();
