/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Compass, Image as ImageIcon, Layers } from 'lucide-react';

interface FreeStreetViewProps {
  location: { lat: number; lng: number };
}

interface WikiPhoto {
  title: string;
  url: string;
}

export default function FreeStreetView({ location }: FreeStreetViewProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const [photos, setPhotos] = useState<WikiPhoto[]>([]);
  const [activeView, setActiveView] = useState<'satellite' | 'photo'>('satellite');
  const [selectedPhotoIdx, setSelectedPhotoIdx] = useState(0);

  // Initialize high-resolution unlabeled Satellite Aerial View of the hiding spot
  useEffect(() => {
    if (!mapContainerRef.current) return;

    if (!mapInstanceRef.current) {
      const map = L.map(mapContainerRef.current, {
        center: [location.lat, location.lng],
        zoom: 17,
        minZoom: 14,
        maxZoom: 19,
        zoomControl: true,
        attributionControl: false,
      });

      // Unlabeled satellite imagery so city/street names are hidden during seeking
      L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        {
          maxZoom: 19,
        }
      ).addTo(map);

      // Subtle target ring at hiding spot
      L.circleMarker([location.lat, location.lng], {
        radius: 10,
        color: '#3B82F6',
        weight: 3,
        fillColor: '#60A5FA',
        fillOpacity: 0.4,
      }).addTo(map);

      mapInstanceRef.current = map;
    } else {
      mapInstanceRef.current.setView([location.lat, location.lng], 17);
    }

    setTimeout(() => {
      mapInstanceRef.current?.invalidateSize();
    }, 150);

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, [location.lat, location.lng]);

  // Fetch nearby georeferenced street/landmark photos from Wikimedia Commons API (free, CORS-enabled)
  useEffect(() => {
    let isMounted = true;
    setPhotos([]);
    setSelectedPhotoIdx(0);

    async function fetchNearbyPhotos() {
      try {
        const geoUrl = `https://commons.wikimedia.org/w/api.php?action=query&list=geosearch&gscoord=${location.lat}|${location.lng}&gsradius=5000&gsnamespace=6&gslimit=6&format=json&origin=*`;
        const geoRes = await fetch(geoUrl);
        const geoData = await geoRes.json();
        const pages = geoData?.query?.geosearch || [];
        if (!pages.length || !isMounted) return;

        const pageIds = pages.map((p: any) => p.pageid).join('|');
        const infoUrl = `https://commons.wikimedia.org/w/api.php?action=query&pageids=${pageIds}&prop=imageinfo&iiprop=url&iiurlwidth=800&format=json&origin=*`;
        const infoRes = await fetch(infoUrl);
        const infoData = await infoRes.json();
        const pageMap = infoData?.query?.pages || {};

        const loadedPhotos: WikiPhoto[] = [];
        for (const key of Object.keys(pageMap)) {
          const item = pageMap[key];
          const thumbUrl = item?.imageinfo?.[0]?.thumburl || item?.imageinfo?.[0]?.url;
          if (thumbUrl && !thumbUrl.endsWith('.svg') && !thumbUrl.endsWith('.pdf') && !thumbUrl.endsWith('.tif')) {
            loadedPhotos.push({
              title: (item.title || '').replace(/^File:/, '').replace(/\.[^.]+$/, ''),
              url: thumbUrl,
            });
          }
        }

        if (isMounted && loadedPhotos.length > 0) {
          setPhotos(loadedPhotos);
          setActiveView('photo');
        } else if (isMounted) {
          setActiveView('satellite');
        }
      } catch {
        if (isMounted) {
          setActiveView('satellite');
        }
      }
    }

    fetchNearbyPhotos();
    return () => {
      isMounted = false;
    };
  }, [location.lat, location.lng]);

  return (
    <div className="w-full h-full rounded-xl overflow-hidden border border-slate-200 relative bg-slate-900 flex flex-col">
      {/* Mode Switcher Header */}
      <div className="absolute top-2.5 left-2.5 right-2.5 z-[400] flex items-center justify-between gap-2 pointer-events-none">
        <div className="flex items-center gap-1 bg-slate-900/85 backdrop-blur-md p-1 rounded-lg pointer-events-auto border border-white/10">
          <button
            type="button"
            onClick={() => {
              setActiveView('satellite');
              setTimeout(() => mapInstanceRef.current?.invalidateSize(), 50);
            }}
            className={`px-2.5 py-1 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors ${
              activeView === 'satellite' ? 'bg-blue-600 text-white' : 'text-slate-300 hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            Satelit 3D
          </button>
          {photos.length > 0 && (
            <button
              type="button"
              onClick={() => setActiveView('photo')}
              className={`px-2.5 py-1 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors ${
                activeView === 'photo' ? 'bg-blue-600 text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5" />
              Foto Stradă ({photos.length})
            </button>
          )}
        </div>
      </div>

      {/* Satellite View */}
      <div
        ref={mapContainerRef}
        className={`w-full h-full flex-1 ${activeView === 'satellite' ? 'block' : 'hidden'}`}
      />

      {/* Real Location Photo View */}
      {activeView === 'photo' && photos.length > 0 && (
        <div className="w-full h-full flex-1 relative bg-slate-950 flex flex-col justify-between">
          <img
            src={photos[selectedPhotoIdx]?.url}
            alt="Indiciu vizual locație"
            referrerPolicy="no-referrer"
            onError={() => setActiveView('satellite')}
            className="w-full h-full object-cover"
          />
          {photos.length > 1 && (
            <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 flex items-center gap-1.5 bg-slate-900/85 backdrop-blur-md px-3 py-1.5 rounded-xl border border-white/10">
              {photos.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setSelectedPhotoIdx(idx)}
                  className={`w-6 h-6 rounded-md text-xs font-mono font-bold transition-colors ${
                    idx === selectedPhotoIdx ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {idx + 1}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
