# Anežka a ztracený Puntík – statický hosting (bez PHP)

Celá složka je statická, stačí ji nahrát na jakýkoli hosting s HTTPS (Netlify, Cloudflare Pages, GitHub Pages).

## Nahrání
- Netlify: otevřete app.netlify.com/drop a přetáhněte celou složku. Dostanete adresu https://něco.netlify.app.
- GitHub Pages: nahrajte složku do repozitáře a zapněte Pages v nastavení.

## Nastavení stanovišť
1. V parku otevřete `https://vase-adresa/?admin=1`.
2. U každého stanoviště klepněte na „Uložit tady“ (6 sekund měří).
3. Klepněte na „Stáhnout stations.json“.
4. Soubor `stations.json` ve složce nahraďte staženým a web znovu nahrajte (u Netlify přetáhněte složku znovu).

## Hlasy
Nahrávky MP3 patří do `audio/`, seznam souborů je v `audio/README.md`. Bez nich čte věty hlas telefonu.

## Zkouška bez parku
Otevřete `https://vase-adresa/?demo=1`. Hra poběží s předstíraným GPS a ovládacím panelem nahoře.

## 3D AR zkouška (Android)
Otevřete `https://vase-adresa/ar.html` v Chrome na telefonu s Androidem (potřebuje Služby Google Play pro AR). Bez AR funguje „Náhled na obrazovce“.

## Ukotvení postav
Postavy stojí ve světě na jednom místě a při otáčení telefonu zůstávají na místě (využívá gyroskop, funguje na iPhonu i Androidu). Tlačítko „Postav sem“ je postaví znovu před kameru.
