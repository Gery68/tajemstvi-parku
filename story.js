/* Příběh: 5 stanovišť, každé je seznam "kroků" (beats).
   say     – postava mluví (text = titulek i text pro hlas; a = název nahrávky v audio/*.mp3)
   tap     – tlačítko, na které dítě klepne
   collect – předmět do sbírky (klepnutím se uloží)
   sfx     – zvuk (bark, bell, chime, wave)
   wait    – pauza v ms
   show    – kdo je na scéně (slot l = vlevo, r = vpravo, c = uprostřed)
   act     – animace postavy */
window.STORY = {
  title: 'Anežka a ztracený Puntík',
  voices: {
    anezka:   { label: 'Anežka',   pitch: 1.55, rate: 0.9 },
    veverka:  { label: 'Veverka',  pitch: 1.9,  rate: 1.1 },
    kacer:    { label: 'Kačer',    pitch: 0.7,  rate: 0.8 },
    zahradnik:{ label: 'Zahradník',pitch: 0.4,  rate: 0.8 },
    puntik:   { label: 'Puntík',   pitch: 1.0,  rate: 1.0 },
  },
  stations: [
    {
      title: 'Start', find: 'Anežku', icon: 'anezka',
      beats: [
        { show: [{ n: 'anezka', slot: 'c', o: { mood: 'sad' } }] },
        { say: 'anezka', a: 's1_1', text: 'Ach! Ty mě vidíš? Ty mě opravdu vidíš?' },
        { say: 'anezka', a: 's1_2', text: 'Ahoj! Já jsem Anežka. Bydlím tady na zámku. Ale ne teď… bydlím tu moc, moc dávno. Před sto padesáti lety!' },
        { say: 'anezka', a: 's1_3', text: 'Tvoje kouzelné okénko se dívá až do mé doby. Proto se můžeme potkat.' },
        { say: 'anezka', a: 's1_4', text: 'Mám velký problém. Šla jsem na procházku s mým pejskem Puntíkem. Je malý, hnědý a má bílý puntík na uchu. Uviděl motýla… a frnk! Utekl mi.' },
        { say: 'anezka', a: 's1_5', text: 'Volala jsem ho, ale nepřišel. A bez Puntíka se nemůžu vrátit domů.' },
        { say: 'anezka', a: 's1_6', text: 'Pomůžeš mi ho najít? Ano? Ty jsi hodný!' },
        { say: 'anezka', a: 's1_7', text: 'Zvířátka v parku Puntíka určitě viděla. Půjdeme se jich zeptat. Sleduj mapu, ukáže ti cestu. Já půjdu s tebou!' },
        { tap: 'Jdeme hledat!', icon: 'tlapka' },
      ],
    },
    {
      title: 'Veverka', find: 'veverku', icon: 'veverka',
      beats: [
        { show: [{ n: 'anezka', slot: 'l', o: { mood: 'sad' } }, { n: 'veverka', slot: 'r' }] },
        { say: 'anezka', a: 's2_1', text: 'Podívej, veverka! Paní veverko, neviděla jste mého pejska?' },
        { say: 'veverka', a: 's2_2', text: 'Pejska? Pejska, pejska… Viděla! Viděla! Hnědý, malý, puntík na uchu?' },
        { say: 'veverka', a: 's2_3', text: 'Běžel tudy, hop, hop, hop! Honil motýla. Já jsem se tak lekla, že mi upadl oříšek!' },
        { say: 'veverka', a: 's2_4', text: 'Běžel tamhle, směrem k vodě. Asi měl žízeň.' },
        { say: 'veverka', a: 's2_5', text: 'A víš co? Nechal tady stopu. Otisk tlapky v hlíně! Vezmi si ho, ukáže ti cestu.' },
        { collect: 'tlapka', hint: 'Klepni na tlapku!' },
        { say: 'anezka', a: 's2_6', text: 'Děkujeme, paní veverko! Pojď, jdeme k vodě!' },
      ],
    },
    {
      title: 'Kačer u vody', find: 'kačera u vody', icon: 'kacer',
      beats: [
        { show: [{ n: 'anezka', slot: 'l', o: { mood: 'sad' } }, { n: 'kacer', slot: 'r' }] },
        { say: 'anezka', a: 's3_1', text: 'Pane kačere! Dobrý den! Neviděl jste tu mého pejska Puntíka?' },
        { say: 'kacer', a: 's3_2', text: 'Kvák… Dobrý den, slečinko. Ano, ano. Byl tu.' },
        { say: 'kacer', a: 's3_3', text: 'Pil vodu. Hodně vody. Lap, lap, lap. A pak se lekl mé ženy kachny. Ona totiž moc hlasitě kváká.' },
        { say: 'kacer', a: 's3_4', text: 'Utekl pryč, k velkým stromům.' },
        { say: 'kacer', a: 's3_5', text: 'Ale on je ještě blízko. Když na něj zaštěkáte, uslyší vás. Zkusíte to? Hezky nahlas!' },
        { say: 'anezka', a: 's3_6', text: 'Pomůžeš mi? Na tři! Raz, dva, tři…' },
        { tap: 'Haf, haf, haf!', icon: 'puntik', sfx: 'bark3' },
        { wait: 2500 },
        { sfx: 'bark_far' },
        { wait: 800 },
        { say: 'anezka', a: 's3_7', text: 'Slyšels to? To byl Puntík! Odpověděl nám!' },
        { say: 'kacer', a: 's3_8', text: 'Kvák. A tady máte další stopu. Mokrá tlapka na kameni. Hodně štěstí.' },
        { collect: 'mokra', hint: 'Klepni na mokrou tlapku!' },
      ],
    },
    {
      title: 'Starý zahradník', find: 'zahradníka', icon: 'zahradnik',
      beats: [
        { show: [{ n: 'anezka', slot: 'l', o: { mood: 'happy' } }, { n: 'zahradnik', slot: 'r' }] },
        { say: 'anezka', a: 's4_1', text: 'Pan zahradník! Ten je taky z mé doby. Dobrý den, pane zahradníku!' },
        { say: 'zahradnik', a: 's4_2', text: 'No ne, slečinka Anežka! Copak tu děláte tak sama?' },
        { say: 'zahradnik', a: 's4_3', text: 'Aha, vy máte pomocníka. To je dobře. Ve dvou se hledá líp.' },
        { say: 'zahradnik', a: 's4_4', text: 'Hledáte Puntíka, viďte? Tak to máte štěstí. Tenhle obojek jsem našel tady v trávě. Asi se mu zachytil o keř, jak běžel.' },
        { sfx: 'bell' },
        { say: 'zahradnik', a: 's4_5', text: 'Slyšíte, jak cinká? Puntík je moc blízko. Běžel támhle, k tomu velkému starému stromu. Rád se schovává mezi kořeny.' },
        { say: 'zahradnik', a: 's4_6', text: 'Tak běžte! A dávejte na něj pozor, slečinko.' },
        { collect: 'obojek', hint: 'Klepni na obojek!', sfx: 'bell' },
        { say: 'anezka', a: 's4_7', text: 'Děkujeme! Pojď, už jsme skoro u něj!' },
      ],
    },
    {
      title: 'Starý strom', find: 'Puntíka', icon: 'puntik',
      beats: [
        { show: [{ n: 'strom', slot: 'c' }, { n: 'anezka', slot: 'l', o: { mood: 'happy' } }] },
        { say: 'anezka', a: 's5_1', text: 'Psst… Slyšíš? Něco tam šustí. Pod tím stromem!' },
        { say: 'anezka', a: 's5_2', text: 'Zavoláme ho spolu. Na tři: Pun-tí-ku! Raz, dva, tři…' },
        { tap: 'Puntíku!', icon: 'puntik', sfx: 'chime' },
        { wait: 2500 },
        { sfx: 'bark3' },
        { show: [{ n: 'strom', slot: 'c', o: { peek: false } }, { n: 'puntik', slot: 'r', act: 'jump' }, { n: 'anezka', slot: 'l', o: { mood: 'happy', leash: false } }] },
        { say: 'anezka', a: 's5_3', text: 'Puntíku! Ty jeden uličníku! Já jsem se o tebe tak bála!' },
        { sfx: 'whine' },
        { say: 'anezka', a: 's5_4', text: 'Děkuju ti. Moc, moc ti děkuju. Bez tebe bych ho nikdy nenašla. Jsi ten nejlepší pomocník na světě!' },
        { say: 'anezka', a: 's5_5', text: 'Teď se musíme vrátit domů, do naší doby. Maminka už čeká.' },
        { say: 'anezka', a: 's5_6', text: 'Ale víš co? Kdykoli půjdeš kolem zámku, zamávej. Já ti zamávám zpátky, i když mě neuvidíš.' },
        { say: 'anezka', a: 's5_7', text: 'Puntíku, řekni pa pa!' },
        { sfx: 'bark' },
        { say: 'anezka', a: 's5_8', text: 'Pa pa!' },
        { tap: 'Zamávat', icon: 'tlapka', sfx: 'chime' },
        { act: 'vanish' },
      ],
    },
  ],
};
