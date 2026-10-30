# Tajemství starého parku

Mobilní webová hra pro děti a rodiny. Testovací verze 23 provede hráče okruhem Start → Bod 2 → Bod 3 → Studna přání → Návrat na start. Průchozí body vyžadují potvrzení příchodu, studna správnou odpověď a dokončení nastane až po návratu.

## Spuštění

Aplikace potřebuje kvůli GPS bezpečné připojení HTTPS (na počítači funguje také `localhost`). Nahrajte obsah složky na běžný webhosting s HTTPS, případně ji lokálně spusťte webovým serverem.

## Nastavení hry

Souřadnice, názvy a úkoly jsou v poli `checkpoints` na začátku souboru `app.js`. Aktivační vzdálenost `ACTIVATION_RADIUS` je 15 metrů. Odemčení navíc vyžaduje GPS s hlášenou přesností do 25 m a údaj ne starší než 15 sekund. Tyto hodnoty jsou nastavení pro pilot, nikoli potvrzení přesnosti v parku.

V režimu `?test=1` nebo na localhost lze příchod simulovat klávesou `L` nebo tlačítkem. Zkoušení má samostatný klíč úložiště `parkQuestRouteTestProgress-v1`. Běžná hra používá původní `parkQuestRouteProgress-v1`; postup běžné hry se nemigruje do testu. Zvuk se ukládá pro oba režimy společně.

## Kontroly

Spusťte `node tests/check-game.cjs` a `node tests/check-offline.cjs`. První kontroluje celý okruh, chybnou odpověď, obnovení, odmítnutou/nepřesnou/starou polohu, návrat z pozadí, zavření úkolu a oddělení testovacího postupu. Druhý kontroluje offline základ a úklid pouze vlastních cache.

Offline cache obsahuje HTML, verzovaný JS/CSS a manifest. Video, externí mapy a AR nejsou garantovány bez připojení. Při selhání videa lze odpovědět podle textu. Při nefunkčním úložišti lze pokračovat v otevřené stránce s viditelným upozorněním. Dokončenou nebo rozehranou výpravu lze po potvrzení restartovat.

## AR jako oddělený experiment

AR se načítá až po kliknutí v testovacím panelu. Import map připíná Three.js 0.166.1 a řeší původní chybné rozlišení názvu modulu `three`. Model a DRACO dekodér potřebují připojení. Chyba AR neblokuje běžnou hru. V prohlížeči bez podpory immersive-ar se zobrazí vysvětlení a spuštění kamery zůstane vypnuté.

Kamera, hit-test a model používají stejný referenční prostor; orientace k uživateli se zachovává i při aktualizaci anchoru. API: https://threejs.org/docs/pages/WebXRManager.html#setReferenceSpace

Na podporovaném telefonu je stále nutné fyzicky ověřit kameru, detekci podlahy a ukotvení. Model nemá použitelnou animaci mávání. Finální rodinný pilot, kontrola přístupnosti skutečné trasy a iPhone test ještě nejsou dokončené. Nemergovat do `main` před terénním ověřením.
