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
  } catcimport React, { useState, useEffect } from 'react';
import { StyleSheet, Text, View, FlatList, TouchableOpacity, Linking, Platform, SafeAreaView, StatusBar, RefreshControl, ActivityIndicator } from 'react-native';

// VAIHDA TÄHÄN OMA GITHUB RAW -OSOITTEESI:
const DATA_URL = 'https://raw.githubusercontent.com/jv-company-official/levytutka/refs/heads/main/levyt.json';

const HINTARAJA = 20;

export default function App() {
  const [aktiivinenOsasto, setAktiivinenOsasto] = useState('HALVAT');
  const [formaattiSuodatin, setFormaattiSuodatin] = useState('KAIKKI');
  const [levyt, setLevyt] = useState([]);
  const [ladataan, setLadataan] = useState(true);
  const [paivitetaan, setPaivitetaan] = useState(false);

  const haeLevyt = async () => {
    try {
      const vastaus = await fetch(`${DATA_URL}?t=${Date.now()}`);
      const data = await vastaus.json();
      setLevyt(data);
    } catch (virhe) {
      console.log('Virhe haettaessa levyjä:', virhe);
    } finally {
      setLadataan(false);
      setPaivitetaan(false);
    }
  };

  useEffect(() => {
    haeLevyt();
  }, []);

  const onRefresh = () => {
    setPaivitetaan(true);
    haeLevyt();
  };

  const suodatetutLevyt = levyt.filter(levy => {
    const osastoOk = aktiivinenOsasto === 'HALVAT' ? levy.hintaNumero <= HINTARAJA : true;
    const formaattiOk = formaattiSuodatin === 'KAIKKI' ? true : levy.formaatti === formaattiSuodatin;
    return osastoOk && formaattiOk;
  });

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#111111" />
      
      <View style={styles.header}>
        <View style={styles.logoLaatikko}>
          <Text style={styles.logoTeksti}>LEVYTUTKA</Text>
        </View>
        <Text style={styles.alaTeksti}>Michael Jackson & The Jacksons • Tampere</Text>
      </View>

      <View style={styles.osastoPalkki}>
        <TouchableOpacity 
          style={[styles.osastoNappi, aktiivinenOsasto === 'HALVAT' && styles.osastoAktiivinen]}
          onPress={() => setAktiivinenOsasto('HALVAT')}
        >
          <Text style={[styles.osastoTeksti, aktiivinenOsasto === 'HALVAT' && styles.osastoTekstiAktiivinen]}>
            🔥 ALLE {HINTARAJA} € ({levyt.filter(l => l.hintaNumero <= HINTARAJA).length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity 
          style={[styles.osastoNappi, aktiivinenOsasto === 'KAIKKI' && styles.osastoAktiivinen]}
          onPress={() => setAktiivinenOsasto('KAIKKI')}
        >
          <Text style={[styles.osastoTeksti, aktiivinenOsasto === 'KAIKKI' && styles.osastoTekstiAktiivinen]}>
            💿 KAIKKI MYYNNISSÄ ({levyt.length})
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.suodatinPalkki}>
        {['KAIKKI', 'LP', 'CD'].map((tyyppi) => (
          <TouchableOpacity 
            key={tyyppi} 
            style={[styles.suodatinNappi, formaattiSuodatin === tyyppi && styles.suodatinAktiivinen]}
            onPress={() => setFormaattiSuodatin(tyyppi)}
          >
            <Text style={[styles.suodatinTeksti, formaattiSuodatin === tyyppi && styles.suodatinTekstiAktiivinen]}>
              {tyyppi}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {ladataan ? (
        <ActivityIndicator size="large" color="#111111" style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={suodatetutLevyt}
          keyExtractor={(item, index) => item.id || String(index)}
          refreshControl={<RefreshControl refreshing={paivitetaan} onRefresh={onRefresh} />}
          contentContainerStyle={{ paddingTop: 10, paddingBottom: 30 }}
          ListEmptyComponent={
            <Text style={styles.tyhjaTeksti}>Ei vielä levyjä haettu. Käynnistä skanneri GitHubissa!</Text>
          }
          renderItem={({ item }) => (
            <TouchableOpacity style={styles.tuoteRivi} onPress={() => Linking.openURL(item.url)}>
              <View style={styles.tuoteInfo}>
                <Text style={styles.artisti}>{item.artisti} : <Text style={styles.levyNimi}>{item.nimi}</Text></Text>
                <Text style={styles.kauppaTeksti}>📍 {item.kauppa}</Text>
              </View>

              <View style={styles.hintaSarake}>
                <View style={styles.formaattiTagi}>
                  <Text style={styles.formaattiTeksti}>{item.formaatti}</Text>
                </View>
                <View style={[styles.hintaNappi, item.hintaNumero <= HINTARAJA && styles.halpaHintaNappi]}>
                  <Text style={styles.hintaTeksti}>{item.hinta}</Text>
                </View>
              </View>
            </TouchableOpacity>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F4F4F4' },
  header: { 
    backgroundColor: '#111111', 
    paddingTop: Platform.OS === 'android' ? 40 : 16, 
    paddingBottom: 16, 
    paddingHorizontal: 16, 
    borderBottomWidth: 4, 
    borderBottomColor: '#FFD100' 
  },
  logoLaatikko: { backgroundColor: '#FFD100', alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, marginBottom: 6 },
  logoTeksti: { color: '#111111', fontWeight: '900', fontSize: 18, letterSpacing: 0.5 },
  alaTeksti: { color: '#FFFFFF', fontSize: 13, fontWeight: '600' },

  osastoPalkki: { flexDirection: 'row', backgroundColor: '#222222' },
  osastoNappi: { flex: 1, paddingVertical: 12, alignItems: 'center', borderBottomWidth: 3, borderBottomColor: 'transparent' },
  osastoAktiivinen: { borderBottomColor: '#FFD100', backgroundColor: '#111111' },
  osastoTeksti: { color: '#AAAAAA', fontWeight: '800', fontSize: 12 },
  osastoTekstiAktiivinen: { color: '#FFD100' },

  suodatinPalkki: { flexDirection: 'row', backgroundColor: '#FFFFFF', padding: 10, borderBottomWidth: 1, borderBottomColor: '#DDDDDD', gap: 8 },
  suodatinNappi: { paddingVertical: 5, paddingHorizontal: 14, borderWidth: 1.5, borderColor: '#111111', backgroundColor: '#FFFFFF' },
  suodatinAktiivinen: { backgroundColor: '#111111' },
  suodatinTeksti: { fontWeight: '800', fontSize: 12, color: '#111111' },
  suodatinTekstiAktiivinen: { color: '#FFD100' },

  tyhjaTeksti: { textAlign: 'center', marginTop: 40, color: '#666666', fontWeight: '600', paddingHorizontal: 20 },

  tuoteRivi: { 
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    backgroundColor: '#FFFFFF', marginHorizontal: 10, marginBottom: 8, padding: 12, 
    borderWidth: 1, borderColor: '#CCCCCC', borderLeftWidth: 4, borderLeftColor: '#111111'
  },
  tuoteInfo: { flex: 1, paddingRight: 10 },
  artisti: { fontSize: 14, fontWeight: '800', color: '#111111', marginBottom: 4 },
  levyNimi: { fontWeight: '500', color: '#333333' },
  kauppaTeksti: { fontSize: 12, color: '#555555', fontWeight: '600' },

  hintaSarake: { alignItems: 'flex-end', gap: 4 },
  formaattiTagi: { backgroundColor: '#EEEEEE', paddingHorizontal: 6, paddingVertical: 2, borderWidth: 1, borderColor: '#999999' },
  formaattiTeksti: { fontSize: 11, fontWeight: '800', color: '#111111' },
  hintaNappi: { backgroundColor: '#E5E7EB', paddingHorizontal: 10, paddingVertical: 5, borderWidth: 1.5, borderColor: '#111111' },
  halpaHintaNappi: { backgroundColor: '#FFD100' },
  hintaTeksti: { fontSize: 14, fontWeight: '900', color: '#111111' }
});h (e) {}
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
