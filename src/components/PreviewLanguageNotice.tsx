import { useGame } from '../context/GameContext';
import { aiMessage } from '../locales/ai-messages';

export default function PreviewLanguageNotice() {
  const { currentLanguage } = useGame();
  return (
    <p className="text-xs leading-relaxed text-amber-500" data-testid="preview-language-notice">
      {aiMessage(currentLanguage.code, "notice")}
    </p>
  );
}
