import type L from 'leaflet';
import { localizeText } from '../locales/text';

// Leaflet owns this DOM, outside React. Localize both tooltips and accessible
// labels on initial creation and when the player changes languages.
export function localizeLeafletControls(map: L.Map | null, language: string) {
  if (!map) return;
  for (const [selector, source] of [
    ['.leaflet-control-zoom-in', 'Zoom In'],
    ['.leaflet-control-zoom-out', 'Zoom Out'],
  ]) {
    const button = map.getContainer().querySelector<HTMLElement>(selector);
    const label = localizeText(source, language);
    button?.setAttribute('title', label);
    button?.setAttribute('aria-label', label);
  }
}
