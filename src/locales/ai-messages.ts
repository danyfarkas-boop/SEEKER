const messages: Record<string, { error: string; notice: string }> = {
  ro: { error: "AI-ul nu este disponibil acum. Încearcă din nou.", notice: "AI GeoBabelSeeker · Conturile și plățile Babel.Travel nu sunt conectate." },
  en: { error: "AI is unavailable right now. Please try again.", notice: "GeoBabelSeeker AI · Babel.Travel accounts and payments are not connected." },
  es: { error: "La IA no está disponible ahora. Inténtalo de nuevo.", notice: "IA GeoBabelSeeker · Las cuentas y los pagos de Babel.Travel no están conectados." },
  fr: { error: "L’IA est indisponible pour le moment. Réessayez.", notice: "IA GeoBabelSeeker · Les comptes et paiements Babel.Travel ne sont pas connectés." },
  de: { error: "Die KI ist derzeit nicht verfügbar. Bitte versuche es erneut.", notice: "GeoBabelSeeker-KI · Babel.Travel-Konten und Zahlungen sind nicht verbunden." },
  it: { error: "L’IA non è disponibile al momento. Riprova.", notice: "IA GeoBabelSeeker · Gli account e i pagamenti Babel.Travel non sono collegati." },
  pt: { error: "A IA não está disponível agora. Tente novamente.", notice: "IA GeoBabelSeeker · As contas e os pagamentos Babel.Travel não estão conectados." },
  hu: { error: "Az MI jelenleg nem érhető el. Próbáld újra.", notice: "GeoBabelSeeker MI · A Babel.Travel-fiókok és fizetések nincsenek összekapcsolva." },
  pl: { error: "AI jest teraz niedostępna. Spróbuj ponownie.", notice: "AI GeoBabelSeeker · Konta i płatności Babel.Travel nie są połączone." },
  nl: { error: "AI is momenteel niet beschikbaar. Probeer het opnieuw.", notice: "GeoBabelSeeker-AI · Babel.Travel-accounts en betalingen zijn niet gekoppeld." },
  tr: { error: "Yapay zekâ şu anda kullanılamıyor. Tekrar deneyin.", notice: "GeoBabelSeeker yapay zekâsı · Babel.Travel hesapları ve ödemeleri bağlı değildir." },
  el: { error: "Η ΤΝ δεν είναι διαθέσιμη τώρα. Δοκιμάστε ξανά.", notice: "ΤΝ GeoBabelSeeker · Οι λογαριασμοί και οι πληρωμές Babel.Travel δεν είναι συνδεδεμένα." },
  ru: { error: "ИИ сейчас недоступен. Попробуйте ещё раз.", notice: "ИИ GeoBabelSeeker · Аккаунты и платежи Babel.Travel не подключены." },
  uk: { error: "ШІ зараз недоступний. Спробуйте ще раз.", notice: "ШІ GeoBabelSeeker · Облікові записи та платежі Babel.Travel не підключені." },
  ar: { error: "الذكاء الاصطناعي غير متاح الآن. يُرجى المحاولة مجددًا.", notice: "ذكاء GeoBabelSeeker الاصطناعي · حسابات ومدفوعات Babel.Travel غير متصلة." },
  he: { error: "הבינה המלאכותית אינה זמינה כרגע. נסו שוב.", notice: "הבינה המלאכותית של GeoBabelSeeker · החשבונות והתשלומים של Babel.Travel אינם מחוברים." },
  hi: { error: "AI अभी उपलब्ध नहीं है। कृपया फिर प्रयास करें।", notice: "GeoBabelSeeker AI · Babel.Travel के खाते और भुगतान जुड़े नहीं हैं।" },
  zh: { error: "AI 暂时无法使用，请重试。", notice: "GeoBabelSeeker AI · 尚未连接 Babel.Travel 账户和付款。" },
  ja: { error: "現在AIを利用できません。もう一度お試しください。", notice: "GeoBabelSeeker AI · Babel.Travelのアカウントと決済は連携されていません。" },
  ko: { error: "현재 AI를 사용할 수 없습니다. 다시 시도해 주세요.", notice: "GeoBabelSeeker AI · Babel.Travel 계정 및 결제는 연결되어 있지 않습니다." },
  sv: { error: "AI är inte tillgänglig just nu. Försök igen.", notice: "GeoBabelSeeker AI · Babel.Travel-konton och betalningar är inte anslutna." },
  cs: { error: "AI momentálně není dostupná. Zkuste to znovu.", notice: "AI GeoBabelSeeker · Účty a platby Babel.Travel nejsou propojeny." },
  bg: { error: "ИИ не е достъпен в момента. Опитайте отново.", notice: "ИИ GeoBabelSeeker · Акаунтите и плащанията Babel.Travel не са свързани." },
  sr: { error: "Вештачка интелигенција тренутно није доступна. Покушајте поново.", notice: "GeoBabelSeeker AI · Babel.Travel налози и плаћања нису повезани." },
};

const trainingLabels: Record<string, string> = {
  ro: "Antrenament · Fără recompense", en: "Training · No rewards",
  es: "Práctica · Sin recompensas", fr: "Entraînement · Sans récompenses",
  de: "Training · Keine Belohnungen", it: "Allenamento · Nessuna ricompensa",
  pt: "Treino · Sem recompensas", hu: "Gyakorlás · Jutalmak nélkül",
  pl: "Trening · Bez nagród", nl: "Training · Geen beloningen",
  tr: "Alıştırma · Ödül yok", el: "Εξάσκηση · Χωρίς ανταμοιβές",
  ru: "Тренировка · Без наград", uk: "Тренування · Без нагород",
  ar: "تدريب · دون مكافآت", he: "אימון · ללא פרסים",
  hi: "अभ्यास · कोई पुरस्कार नहीं", zh: "练习模式 · 无奖励",
  ja: "練習モード · 報酬なし", ko: "연습 모드 · 보상 없음",
  sv: "Träning · Inga belöningar", cs: "Trénink · Bez odměn",
  bg: "Тренировка · Без награди", sr: "Тренинг · Без награда",
};
export function aiMessage(language: string, kind: "error" | "notice") {
  const message = (messages[language] ?? messages.en)[kind];
  return kind === "notice" ? `${trainingLabels[language] ?? trainingLabels.en} · ${message}` : message;
}
