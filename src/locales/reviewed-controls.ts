// Hand-reviewed geography-game terminology. "Pin" is a map marker, not a
// security code. Neutral count labels avoid incorrect plural forms at 0/1/2/5.
const keys = [
  'Confirm Pin', 'Place Pin on Map', 'Pin placed on map! Press Confirm:',
  'Round ends after {{0}} more guesses', 'Game continues in {{0}}s',
  'pts', 'North', 'East', 'South', 'West',
] as const;
const rows: Record<string, string> = {
  ro: 'Confirmă marcajul|Pune un marcaj pe hartă|Marcaj plasat! Apasă Confirmă:|Încercări până la sfârșitul rundei: {{0}}|Jocul continuă în {{0}} s|pct|Nord|Est|Sud|Vest',
  en: 'Confirm Pin|Place Pin on Map|Pin placed on map! Press Confirm:|Guesses until the round ends: {{0}}|Game continues in {{0}}s|pts|North|East|South|West',
  es: 'Confirmar marcador|Colocar marcador en el mapa|¡Marcador colocado! Pulsa Confirmar:|Intentos hasta el final de la ronda: {{0}}|El juego continúa en {{0}} s|ptos|Norte|Este|Sur|Oeste',
  fr: 'Confirmer le repère|Placer un repère sur la carte|Repère placé ! Appuie sur Confirmer :|Tentatives avant la fin de la manche : {{0}}|Reprise du jeu dans {{0}} s|pts|Nord|Est|Sud|Ouest',
  de: 'Markierung bestätigen|Markierung auf der Karte setzen|Markierung gesetzt! Bitte bestätigen:|Versuche bis zum Rundenende: {{0}}|Das Spiel geht in {{0}} s weiter|Pkt.|Norden|Osten|Süden|Westen',
  it: 'Conferma il segnaposto|Posiziona un segnaposto sulla mappa|Segnaposto posizionato! Premi Conferma:|Tentativi prima della fine del turno: {{0}}|Il gioco riprende tra {{0}} s|pt|Nord|Est|Sud|Ovest',
  pt: 'Confirmar marcador|Colocar marcador no mapa|Marcador colocado! Carrega em Confirmar:|Tentativas até ao fim da ronda: {{0}}|O jogo continua dentro de {{0}} s|pts|Norte|Este|Sul|Oeste',
  hu: 'Jelölő megerősítése|Jelölő elhelyezése a térképen|Jelölő elhelyezve! Erősítsd meg:|A kör végéig hátralévő tippek: {{0}}|A játék {{0}} mp múlva folytatódik|pont|Észak|Kelet|Dél|Nyugat',
  pl: 'Potwierdź znacznik|Umieść znacznik na mapie|Znacznik umieszczony! Naciśnij Potwierdź:|Liczba prób do końca rundy: {{0}}|Gra będzie kontynuowana za {{0}} s|pkt|Północ|Wschód|Południe|Zachód',
  nl: 'Markering bevestigen|Markering op de kaart plaatsen|Markering geplaatst! Druk op Bevestigen:|Pogingen tot het einde van de ronde: {{0}}|Het spel gaat over {{0}} s verder|pnt|Noord|Oost|Zuid|West',
  tr: 'İşaretçiyi onayla|Haritaya işaretçi yerleştir|İşaretçi yerleştirildi! Onayla düğmesine bas:|Tur sonuna kadar kalan tahmin sayısı: {{0}}|Oyun {{0}} sn sonra devam edecek|puan|Kuzey|Doğu|Güney|Batı',
  el: 'Επιβεβαίωση δείκτη|Τοποθέτηση δείκτη στον χάρτη|Ο δείκτης τοποθετήθηκε! Πάτησε Επιβεβαίωση:|Προσπάθειες μέχρι το τέλος του γύρου: {{0}}|Το παιχνίδι συνεχίζεται σε {{0}} δευτ.|πόντοι|Βορράς|Ανατολή|Νότος|Δύση',
  ru: 'Подтвердить метку|Поставить метку на карте|Метка поставлена! Нажми «Подтвердить»:|Попыток до конца раунда: {{0}}|Игра продолжится через {{0}} с|очк.|Север|Восток|Юг|Запад',
  uk: 'Підтвердити позначку|Поставити позначку на карті|Позначку поставлено! Натисни «Підтвердити»:|Спроб до кінця раунду: {{0}}|Гра продовжиться через {{0}} с|бали|Північ|Схід|Південь|Захід',
  ar: 'تأكيد العلامة|وضع علامة على الخريطة|وُضعت العلامة! اضغط على تأكيد:|المحاولات المتبقية حتى نهاية الجولة: {{0}}|الوقت حتى استئناف اللعبة (ثانية): {{0}}|نقاط|الشمال|الشرق|الجنوب|الغرب',
  he: 'אישור הסמן|הצבת סמן במפה|הסמן הוצב! יש ללחוץ על אישור:|ניסיונות עד סוף הסיבוב: {{0}}|המשחק יימשך בעוד {{0}} שנ׳|נק׳|צפון|מזרח|דרום|מערב',
  hi: 'चिह्न की पुष्टि करें|नक्शे पर चिह्न लगाएँ|चिह्न लगा दिया गया है! पुष्टि करें दबाएँ:|दौर खत्म होने तक बचे प्रयास: {{0}}|खेल {{0}} सेकंड में जारी होगा|अंक|उत्तर|पूर्व|दक्षिण|पश्चिम',
  zh: '确认标记|在地图上放置标记|标记已放置！请点击确认：|本轮结束前的剩余尝试次数：{{0}}|游戏将在 {{0}} 秒后继续|分|北|东|南|西',
  ja: 'マーカーを確定|地図にマーカーを置く|マーカーを置きました！確定を押してください：|ラウンド終了までの残り回答回数：{{0}}|{{0}}秒後にゲームを再開|点|北|東|南|西',
  ko: '마커 확정|지도에 마커 놓기|마커를 놓았습니다! 확정을 누르세요:|라운드 종료까지 남은 시도 횟수: {{0}}|{{0}}초 후 게임이 계속됩니다|점|북쪽|동쪽|남쪽|서쪽',
  sv: 'Bekräfta markör|Placera markör på kartan|Markören är placerad! Tryck på Bekräfta:|Gissningar till rundans slut: {{0}}|Spelet fortsätter om {{0}} s|poäng|Norr|Öster|Söder|Väster',
  cs: 'Potvrdit značku|Umístit značku na mapu|Značka je umístěna! Stiskni Potvrdit:|Počet pokusů do konce kola: {{0}}|Hra pokračuje za {{0}} s|b.|Sever|Východ|Jih|Západ',
  bg: 'Потвърди маркера|Постави маркер на картата|Маркерът е поставен! Натисни „Потвърди“:|Опити до края на рунда: {{0}}|Играта продължава след {{0}} сек.|т.|Север|Изток|Юг|Запад',
  sr: 'Potvrdi oznaku|Postavi oznaku na mapu|Oznaka je postavljena! Pritisni Potvrdi:|Broj pokušaja do kraja runde: {{0}}|Igra se nastavlja za {{0}} s|poena|Sever|Istok|Jug|Zapad',
};
export const reviewedControls: Record<string, Record<string, string>> = Object.fromEntries(
  Object.entries(rows).map(([language, row]) => {
    const values = row.split('|');
    if (values.length !== keys.length) throw new Error(`Invalid reviewed controls: ${language}`);
    return [language, Object.fromEntries(keys.map((key, index) => [key, values[index]]))];
  }),
);
reviewedControls.uk['Requires 20 rounds in EACH of the 7 subjects worldwide, with min {{0}} pts/subject and pin within {{1}} km of Zapi.'] =
  'Потрібно пройти по 20 раундів з КОЖНОЇ із 7 тем у всьому світі, набрати щонайменше {{0}} балів за тему й поставити позначку не далі ніж за {{1}} км від Zapi.';
reviewedControls.ja['📩 Cod de securitate sincronizat pe {{0}}{{1}}: {{2}}'] =
  '📩 セキュリティコードを同期しました（{{0}}{{1}}）：{{2}}';
Object.assign(reviewedControls.ja, {
  Guess: '回答',
  'Guess on Map': '地図で回答する',
  'Global (Anywhere)': '全世界（どこでも）',
});
Object.assign(reviewedControls.hu, {
  'Visual Clue (Street View 360°)': 'Képi nyom (Street View 360°)',
  'Photo Clue': 'Fényképes nyom',
});
Object.assign(reviewedControls.el, {
  'Visual Clue (Street View 360°)': 'Οπτικό στοιχείο (Street View 360°)',
  'Photo Clue': 'Φωτογραφικό στοιχείο',
});
reviewedControls.sv['Visual Clue (Street View 360°)'] = 'Visuell ledtråd (Street View 360°)';
reviewedControls.sr['Babel.Travel Score'] = 'Babel.Travel rezultat';
reviewedControls.pl.LEVEL = 'POZIOM';
reviewedControls.he.Pin = 'סמן';
reviewedControls.pt['Abonament Premium activ: toate categoriile publicate sunt deschise.'] =
  'Subscrição Premium ativa: todas as categorias publicadas estão disponíveis.';
reviewedControls.cs['10. Apasă pe butonul Start Joc (Ascunde-l pe ZAPI) ca să mă ascund pe hartă!'] =
  '10. Stiskni tlačítko Spustit hru (Schovat ZAPI), abych se mohl schovat na mapě!';
const previewNotice = 'Preview: controls and catalog clues in 24 languages. Replies without recordings remain text-only. Dynamic AI is off.';
const notices: Record<string, string> = {
  ro: 'Previzualizare: controale și indicii de catalog în 24 de limbi. Replicile fără înregistrare rămân doar text. AI-ul dinamic este oprit.',
  en: previewNotice,
  es: 'Vista previa: controles y pistas del catálogo en 24 idiomas. Las respuestas sin grabación solo se muestran como texto. La IA dinámica está desactivada.',
  fr: 'Aperçu : commandes et indices du catalogue en 24 langues. Les réponses sans enregistrement restent en texte seul. L’IA dynamique est désactivée.',
  de: 'Vorschau: Bedienelemente und Kataloghinweise in 24 Sprachen. Antworten ohne Aufnahme werden nur als Text angezeigt. Dynamische KI ist deaktiviert.',
  it: 'Anteprima: comandi e indizi del catalogo in 24 lingue. Le risposte senza registrazione restano solo testuali. L’IA dinamica è disattivata.',
  pt: 'Pré-visualização: controlos e pistas do catálogo em 24 línguas. As respostas sem gravação são apresentadas apenas em texto. A IA dinâmica está desativada.',
  hu: 'Előnézet: kezelőelemek és katalógusbeli nyomok 24 nyelven. A felvétel nélküli válaszok csak szövegesek. A dinamikus MI ki van kapcsolva.',
  pl: 'Podgląd: elementy sterowania i wskazówki z katalogu w 24 językach. Odpowiedzi bez nagrania są dostępne tylko jako tekst. Dynamiczna AI jest wyłączona.',
  nl: 'Voorbeeld: bediening en catalogusaanwijzingen in 24 talen. Antwoorden zonder opname blijven alleen tekst. Dynamische AI is uitgeschakeld.',
  tr: 'Önizleme: kontroller ve katalog ipuçları 24 dilde sunulur. Kaydı olmayan yanıtlar yalnızca metin olarak gösterilir. Dinamik yapay zekâ kapalıdır.',
  el: 'Προεπισκόπηση: χειριστήρια και στοιχεία καταλόγου σε 24 γλώσσες. Οι απαντήσεις χωρίς ηχογράφηση παραμένουν μόνο ως κείμενο. Η δυναμική τεχνητή νοημοσύνη είναι απενεργοποιημένη.',
  ru: 'Предпросмотр: управление и подсказки каталога на 24 языках. Ответы без записи доступны только текстом. Динамический ИИ отключён.',
  uk: 'Попередній перегляд: елементи керування й підказки каталогу 24 мовами. Відповіді без запису доступні лише як текст. Динамічний ШІ вимкнено.',
  ar: 'معاينة: عناصر التحكم وتلميحات الكتالوج متاحة بـ24 لغة. الردود التي لا تسجيل لها تُعرض كنص فقط. الذكاء الاصطناعي الديناميكي متوقف.',
  he: 'תצוגה מקדימה: פקדים ורמזי קטלוג ב־24 שפות. תשובות ללא הקלטה מוצגות כטקסט בלבד. הבינה המלאכותית הדינמית כבויה.',
  hi: 'पूर्वावलोकन: नियंत्रण और सूची के संकेत 24 भाषाओं में उपलब्ध हैं। बिना रिकॉर्डिंग वाले उत्तर केवल पाठ के रूप में दिखते हैं। गतिशील AI बंद है।',
  zh: '预览：控件和目录线索支持24种语言。没有录音的回复仅显示文字。动态人工智能已关闭。',
  ja: 'プレビュー：操作項目とカタログのヒントは24言語に対応しています。録音のない回答はテキストのみで表示されます。動的AIは無効です。',
  ko: '미리보기: 조작 항목과 카탈로그 단서는 24개 언어로 제공됩니다. 녹음이 없는 답변은 텍스트로만 표시됩니다. 동적 AI는 꺼져 있습니다.',
  sv: 'Förhandsvisning: kontroller och katalogledtrådar på 24 språk. Svar utan inspelning visas bara som text. Dynamisk AI är avstängd.',
  cs: 'Náhled: ovládání a nápovědy z katalogu ve 24 jazycích. Odpovědi bez nahrávky se zobrazují jen jako text. Dynamická AI je vypnutá.',
  bg: 'Преглед: контроли и подсказки от каталога на 24 езика. Отговорите без запис се показват само като текст. Динамичният ИИ е изключен.',
  sr: 'Pregled: kontrole i tragovi iz kataloga na 24 jezika. Odgovori bez snimka prikazuju se samo kao tekst. Dinamička veštačka inteligencija je isključena.',
};
for (const [language, message] of Object.entries(notices)) reviewedControls[language][previewNotice] = message;
const fromZapi: Record<string, string> = {
  ro: 'de Zapi', en: 'from Zapi', es: 'de Zapi', fr: 'de Zapi',
  de: 'von Zapi', it: 'da Zapi', pt: 'de Zapi', hu: 'Zapitól',
  pl: 'od Zapi', nl: 'van Zapi', tr: "Zapi'den", el: 'από τον Zapi',
  ru: 'от Zapi', uk: 'від Zapi', ar: 'من Zapi', he: 'מ-Zapi',
  hi: 'Zapi से', zh: '距 Zapi', ja: 'Zapi から', ko: 'Zapi로부터',
  sv: 'från Zapi', cs: 'od Zapi', bg: 'от Zapi', sr: 'od Zapi',
};
for (const [language, message] of Object.entries(fromZapi)) reviewedControls[language]['de Zapi'] = message;
