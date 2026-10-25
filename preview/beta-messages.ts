// Deliberately independent of React and the game's translation catalogs.
interface BetaMessages {
  nativeName: string;
  title: string;
  instructions: string;
  password: string;
  enter: string;
  note: string;
  incorrect: string;
  throttled: string;
  waitTime: string;
  language: string;
  apply: string;
}

function messages(
  nativeName: string, title: string, instructions: string, password: string,
  enter: string, note: string, incorrect: string, throttled: string, waitTime: string,
  language: string, apply: string,
): BetaMessages {
  return { nativeName, title, instructions, password, enter, note, incorrect, throttled, waitTime, language, apply };
}

export const BETA_MESSAGES = {
  en: messages("English", "Private playtest",
    "Enter the password provided by the organizer to access the game.", "Test password", "Enter game",
    "Game access only. No access to the editor, server source code or Babel.Travel accounts.",
    "Incorrect password.", "Too many attempts.", "Wait {seconds} seconds before trying again.", "Language", "Apply language"),
  ro: messages("Română", "Test privat",
    "Introdu parola primită de la organizator pentru a intra în joc.", "Parola de test", "Intră în joc",
    "Acces doar la joc. Fără acces la editor, codul serverului sau conturile Babel.Travel.",
    "Parolă incorectă.", "Prea multe încercări.", "Așteaptă {seconds} secunde înainte să încerci din nou.", "Limbă", "Aplică limba"),
  es: messages("Español", "Prueba privada",
    "Introduce la contraseña facilitada por el organizador para acceder al juego.", "Contraseña de prueba", "Entrar al juego",
    "Acceso solo al juego. Sin acceso al editor, al código fuente del servidor ni a las cuentas de Babel.Travel.",
    "Contraseña incorrecta.", "Demasiados intentos.", "Espera {seconds} segundos antes de volver a intentarlo.", "Idioma", "Aplicar idioma"),
  fr: messages("Français", "Test privé",
    "Saisissez le mot de passe fourni par l’organisateur pour accéder au jeu.", "Mot de passe du test", "Entrer dans le jeu",
    "Accès au jeu uniquement. Aucun accès à l’éditeur, au code source du serveur ou aux comptes Babel.Travel.",
    "Mot de passe incorrect.", "Trop de tentatives.", "Attendez {seconds} secondes avant de réessayer.", "Langue", "Appliquer la langue"),
  de: messages("Deutsch", "Privater Spieltest",
    "Gib das Passwort des Veranstalters ein, um auf das Spiel zuzugreifen.", "Testpasswort", "Spiel betreten",
    "Nur Spielzugang. Kein Zugriff auf den Editor, den Serverquellcode oder Babel.Travel-Konten.",
    "Falsches Passwort.", "Zu viele Versuche.", "Warte {seconds} Sekunden, bevor du es erneut versuchst.", "Sprache", "Sprache anwenden"),
  it: messages("Italiano", "Test privato",
    "Inserisci la password fornita dall’organizzatore per accedere al gioco.", "Password del test", "Entra nel gioco",
    "Accesso solo al gioco. Nessun accesso all’editor, al codice sorgente del server o agli account Babel.Travel.",
    "Password errata.", "Troppi tentativi.", "Attendi {seconds} secondi prima di riprovare.", "Lingua", "Applica lingua"),
  pt: messages("Português", "Teste privado",
    "Introduza a palavra-passe fornecida pelo organizador para aceder ao jogo.", "Palavra-passe do teste", "Entrar no jogo",
    "Acesso apenas ao jogo. Sem acesso ao editor, ao código-fonte do servidor ou às contas Babel.Travel.",
    "Palavra-passe incorreta.", "Demasiadas tentativas.", "Aguarde {seconds} segundos antes de tentar novamente.", "Idioma", "Aplicar idioma"),
  hu: messages("Magyar", "Zártkörű játékteszt",
    "A játék eléréséhez add meg a szervezőtől kapott jelszót.", "Tesztjelszó", "Belépés a játékba",
    "Csak a játék érhető el. A szerkesztő, a szerver forráskódja és a Babel.Travel-fiókok nem érhetők el.",
    "Helytelen jelszó.", "Túl sok próbálkozás.", "Várj {seconds} másodpercet, mielőtt újra próbálkozol.", "Nyelv", "Nyelv alkalmazása"),
  pl: messages("Polski", "Prywatny test gry",
    "Wpisz hasło otrzymane od organizatora, aby wejść do gry.", "Hasło testowe", "Wejdź do gry",
    "Dostęp tylko do gry. Bez dostępu do edytora, kodu źródłowego serwera ani kont Babel.Travel.",
    "Nieprawidłowe hasło.", "Zbyt wiele prób.", "Odczekaj {seconds} sekund przed ponowną próbą.", "Język", "Zastosuj język"),
  nl: messages("Nederlands", "Besloten speltest",
    "Voer het wachtwoord van de organisator in om het spel te openen.", "Testwachtwoord", "Spel openen",
    "Alleen toegang tot het spel. Geen toegang tot de editor, de broncode van de server of Babel.Travel-accounts.",
    "Onjuist wachtwoord.", "Te veel pogingen.", "Wacht {seconds} seconden voordat je het opnieuw probeert.", "Taal", "Taal toepassen"),
  tr: messages("Türkçe", "Özel oyun testi",
    "Oyuna erişmek için organizatörün verdiği parolayı girin.", "Test parolası", "Oyuna gir",
    "Yalnızca oyuna erişim. Düzenleyiciye, sunucu kaynak koduna veya Babel.Travel hesaplarına erişim yoktur.",
    "Yanlış parola.", "Çok fazla deneme.", "Tekrar denemeden önce {seconds} saniye bekleyin.", "Dil", "Dili uygula"),
  el: messages("Ελληνικά", "Ιδιωτική δοκιμή παιχνιδιού",
    "Εισαγάγετε τον κωδικό που σας έδωσε ο διοργανωτής για να μπείτε στο παιχνίδι.", "Κωδικός δοκιμής", "Είσοδος στο παιχνίδι",
    "Πρόσβαση μόνο στο παιχνίδι. Χωρίς πρόσβαση στον επεξεργαστή, στον πηγαίο κώδικα του διακομιστή ή στους λογαριασμούς Babel.Travel.",
    "Λανθασμένος κωδικός.", "Πάρα πολλές προσπάθειες.", "Περιμένετε {seconds} δευτερόλεπτα πριν δοκιμάσετε ξανά.", "Γλώσσα", "Εφαρμογή γλώσσας"),
  ru: messages("Русский", "Закрытое тестирование игры",
    "Введите пароль, полученный от организатора, чтобы войти в игру.", "Пароль для тестирования", "Войти в игру",
    "Доступ только к игре. Без доступа к редактору, исходному коду сервера или аккаунтам Babel.Travel.",
    "Неверный пароль.", "Слишком много попыток.", "Подождите {seconds} секунд, прежде чем попробовать снова.", "Язык", "Применить язык"),
  uk: messages("Українська", "Закрите тестування гри",
    "Введіть пароль, отриманий від організатора, щоб увійти в гру.", "Пароль для тестування", "Увійти в гру",
    "Доступ лише до гри. Без доступу до редактора, вихідного коду сервера або облікових записів Babel.Travel.",
    "Неправильний пароль.", "Забагато спроб.", "Зачекайте {seconds} секунд, перш ніж спробувати знову.", "Мова", "Застосувати мову"),
  ar: messages("العربية", "اختبار خاص للعبة",
    "أدخل كلمة المرور التي قدمها المنظم للدخول إلى اللعبة.", "كلمة مرور الاختبار", "الدخول إلى اللعبة",
    "الوصول إلى اللعبة فقط. لا يمكن الوصول إلى المحرر أو الشفرة المصدرية للخادم أو حسابات Babel.Travel.",
    "كلمة المرور غير صحيحة.", "محاولات كثيرة جدًا.", "انتظر {seconds} ثانية قبل المحاولة مجددًا.", "اللغة", "تطبيق اللغة"),
  he: messages("עברית", "בדיקת משחק פרטית",
    "הזינו את הסיסמה שקיבלתם מהמארגן כדי להיכנס למשחק.", "סיסמת הבדיקה", "כניסה למשחק",
    "גישה למשחק בלבד. אין גישה לעורך, לקוד המקור של השרת או לחשבונות Babel.Travel.",
    "סיסמה שגויה.", "יותר מדי ניסיונות.", "המתינו {seconds} שניות לפני ניסיון נוסף.", "שפה", "החלת שפה"),
  hi: messages("हिन्दी", "निजी खेल परीक्षण",
    "गेम में प्रवेश करने के लिए आयोजक से मिला पासवर्ड दर्ज करें।", "परीक्षण पासवर्ड", "गेम में प्रवेश करें",
    "केवल गेम तक पहुँच। संपादक, सर्वर के स्रोत कोड या Babel.Travel खातों तक पहुँच नहीं है।",
    "गलत पासवर्ड।", "बहुत अधिक प्रयास।", "फिर से कोशिश करने से पहले {seconds} सेकंड प्रतीक्षा करें।", "भाषा", "भाषा लागू करें"),
  zh: messages("中文", "私人游戏测试",
    "输入组织者提供的密码以进入游戏。", "测试密码", "进入游戏",
    "仅限访问游戏。无法访问编辑器、服务器源代码或 Babel.Travel 账户。",
    "密码错误。", "尝试次数过多。", "请等待 {seconds} 秒后再试。", "语言", "应用语言"),
  ja: messages("日本語", "非公開ゲームテスト",
    "主催者から受け取ったパスワードを入力してゲームに参加してください。", "テスト用パスワード", "ゲームに参加",
    "ゲームへのアクセスのみです。エディター、サーバーのソースコード、Babel.Travel アカウントにはアクセスできません。",
    "パスワードが違います。", "試行回数が多すぎます。", "再試行する前に {seconds} 秒お待ちください。", "言語", "言語を適用"),
  ko: messages("한국어", "비공개 게임 테스트",
    "게임에 접속하려면 주최자에게 받은 비밀번호를 입력하세요.", "테스트 비밀번호", "게임 입장",
    "게임에만 접속할 수 있습니다. 편집기, 서버 소스 코드 또는 Babel.Travel 계정에는 접근할 수 없습니다.",
    "비밀번호가 올바르지 않습니다.", "시도 횟수가 너무 많습니다.", "다시 시도하기 전에 {seconds}초 기다려 주세요.", "언어", "언어 적용"),
  sv: messages("Svenska", "Privat speltest",
    "Ange lösenordet från arrangören för att komma in i spelet.", "Testlösenord", "Gå in i spelet",
    "Endast tillgång till spelet. Ingen tillgång till redigeraren, serverns källkod eller Babel.Travel-konton.",
    "Felaktigt lösenord.", "För många försök.", "Vänta {seconds} sekunder innan du försöker igen.", "Språk", "Tillämpa språk"),
  cs: messages("Čeština", "Soukromý test hry",
    "Pro vstup do hry zadejte heslo, které jste obdrželi od organizátora.", "Testovací heslo", "Vstoupit do hry",
    "Přístup pouze ke hře. Bez přístupu k editoru, zdrojovému kódu serveru nebo účtům Babel.Travel.",
    "Nesprávné heslo.", "Příliš mnoho pokusů.", "Před dalším pokusem počkejte {seconds} sekund.", "Jazyk", "Použít jazyk"),
  bg: messages("Български", "Частен тест на играта",
    "Въведете паролата, получена от организатора, за да влезете в играта.", "Парола за теста", "Вход в играта",
    "Достъп само до играта. Без достъп до редактора, изходния код на сървъра или акаунтите в Babel.Travel.",
    "Неправилна парола.", "Твърде много опити.", "Изчакайте {seconds} секунди, преди да опитате отново.", "Език", "Прилагане на езика"),
  sr: messages("Српски", "Приватно тестирање игре",
    "Унесите лозинку коју сте добили од организатора да бисте ушли у игру.", "Лозинка за тестирање", "Уђи у игру",
    "Приступ само игри. Без приступа уређивачу, изворном коду сервера или Babel.Travel налозима.",
    "Погрешна лозинка.", "Превише покушаја.", "Сачекајте {seconds} секунди пре поновног покушаја.", "Језик", "Примени језик"),
} satisfies Record<string, BetaMessages>;

export type BetaLanguage = keyof typeof BETA_MESSAGES;
export function betaLanguage(value: unknown): BetaLanguage {
  return typeof value === "string" && Object.hasOwn(BETA_MESSAGES, value) ? value as BetaLanguage : "en";
}
export const betaDirection = (language: BetaLanguage) => language === "ar" || language === "he" ? "rtl" : "ltr";
