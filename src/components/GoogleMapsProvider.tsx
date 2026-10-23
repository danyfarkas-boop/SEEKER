import type { ReactNode } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';

export default function GoogleMapsProvider({
  apiKey,
  children,
}: {
  apiKey: string;
  children: ReactNode;
}) {
  return <APIProvider apiKey={apiKey}>{children}</APIProvider>;
}
