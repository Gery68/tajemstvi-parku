# Tajemství starého parku

Mobilní webová hra pro děti a rodiny. Hráč postupně navštíví tři GPS stanoviště, splní úkol a odemkne další bod.

## Spuštění

Aplikace potřebuje kvůli GPS bezpečné připojení HTTPS (na počítači funguje také `localhost`). Nahrajte obsah složky na běžný webhosting s HTTPS, případně ji lokálně spusťte webovým serverem.

## Nastavení hry

Souřadnice, názvy a úkoly jsou v poli `checkpoints` na začátku souboru `app.js`. Aktivační vzdálenost určuje hodnota `ACTIVATION_RADIUS` a nyní je nastavena na 15 metrů.

Při místním testování na počítači lze příchod na stanoviště simulovat klávesou `L`.
