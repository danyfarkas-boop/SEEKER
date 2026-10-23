/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { localizeLeafletControls } from '../utils/localizeLeafletControls';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Camera,
  Satellite,
  ChevronLeft,
  ChevronRight,
  Compass,
  MapPin,
  Columns,
  ZoomIn,
  ZoomOut,
  MoveHorizontal,
  Search,
  ExternalLink,
} from 'lucide-react';
import { useGame, buildBabelTravelSearchUrl } from '../context/GameContext';

interface FreeLocationClueProps {
  location: { lat: number; lng: number };
}

interface StreetPhoto {
  title: string;
  url: string;
}

const EXCLUDED_FILE_KEYWORDS =
  /\b(map|locator|location|diagram|plan|chart|flag|coat_of_arms|blason|wappen|logo|icon|symbol|seal|signature|stamp|orthophoto|satellite|iss0|landsat|sentinel)\b/i;

export default function FreeLocationClue({ location }: FreeLocationClueProps) {
  const { t, gameState, hiderCityCountry, hiderLandmarkInfo, languageCode } = useGame();
  const isRo = languageCode === 'ro';

  // Default to 'both' so the player ALWAYS sees BOTH Street View AND Satellite View right away!
  const [viewMode, setViewMode] = useState<'both' | 'street' | 'satellite'>('both');
  const [photos, setPhotos] = useState<StreetPhoto[]>([]);
  const [photoIdx, setPhotoIdx] = useState(0);
  const [loadingPhotos, setLoadingPhotos] = useState(true);

  // Interactive Street View 360-style Pan & Zoom state
  const [streetPanX, setStreetPanX] = useState(50); // 0% to 100% horizontal look-around
  const [streetZoom, setStreetZoom] = useState(1.15);
  const isDraggingStreetRef = useRef(false);
  const lastClientXRef = useRef(0);

  const satContainerRef = useRef<HTMLDivElement>(null);
  const satMapRef = useRef<L.Map | null>(null);
  useEffect(() => {
    localizeLeafletControls(satMapRef.current, languageCode);
  }, [languageCode]);
  const satMarkersLayerRef = useRef<L.LayerGroup | null>(null);

  const isFinished = gameState?.status === 'finished';

  // Fetch genuine street-level & landmark ground photos from Wikipedia GeoSearch + Wikimedia Commons
  useEffect(() => {
    let isCancelled = false;
    setLoadingPhotos(true);
    setPhotos([]);
    setPhotoIdx(0);
    setStreetPanX(50);
    setStreetZoom(1.15);

    // 1. Wikipedia Article Lead Photos near coordinates (highest quality street/ground views of landmarks)
    const fetchWikipediaLeadPhotos = async (radius: number): Promise<StreetPhoto[]> => {
      try {
        const url = `https://en.wikipedia.org/w/api.php?action=query&generator=geosearch&ggscoord=${location.lat}|${location.lng}&ggsradius=${radius}&ggslimit=10&prop=pageimages&piprop=thumbnail&pithumbsize=1280&format=json&origin=*`;
        const res = await fetch(url);
        const data = await res.json();
        const pages = data?.query?.pages ? (Object.values(data.query.pages) as any[]) : [];
        return pages
          .map((p) => ({
            title: String(p.title || ''),
            url: String(p.thumbnail?.source || ''),
          }))
          .filter(
            (p) =>
              p.url &&
              /\.(jpg|jpeg|png|webp)/i.test(p.url) &&
              !EXCLUDED_FILE_KEYWORDS.test(p.title) &&
              !EXCLUDED_FILE_KEYWORDS.test(p.url)
          );
      } catch {
        return [];
      }
    };

    // 2. Wikimedia Commons Ground/Street Geotagged Photos
    const fetchCommonsStreetPhotos = async (radius: number): Promise<StreetPhoto[]> => {
      try {
        const url = `https://commons.wikimedia.org/w/api.php?action=query&generator=geosearch&ggscoord=${location.lat}|${location.lng}&ggsradius=${radius}&ggsnamespace=6&ggslimit=14&prop=imageinfo&iiprop=url&iiurlwidth=1280&format=json&origin=*`;
        const res = await fetch(url);
        const data = await res.json();
        const pages = data?.query?.pages ? (Object.values(data.query.pages) as any[]) : [];
        return pages
          .map((p) => ({
            title: String(p.title || '').replace(/^File:/i, ''),
            url: String(p.imageinfo?.[0]?.thumburl || p.imageinfo?.[0]?.url || ''),
          }))
          .filter(
            (p) =>
              p.url &&
              /\.(jpg|jpeg|png|webp)$/i.test(p.url) &&
              !EXCLUDED_FILE_KEYWORDS.test(p.title) &&
              !EXCLUDED_FILE_KEYWORDS.test(p.url)
          );
      } catch {
        return [];
      }
    };

    (async () => {
      try {
        const [wikiNear, commonsNear] = await Promise.all([
          fetchWikipediaLeadPhotos(3500),
          fetchCommonsStreetPhotos(2500),
        ]);

        const combined: StreetPhoto[] = [];
        const seenUrls = new Set<string>();

        for (const item of [...wikiNear, ...commonsNear]) {
          if (!seenUrls.has(item.url)) {
            seenUrls.add(item.url);
            combined.push(item);
          }
        }

        if (combined.length === 0) {
          const [wikiWide, commonsWide] = await Promise.all([
            fetchWikipediaLeadPhotos(10000),
            fetchCommonsStreetPhotos(10000),
          ]);
          for (const item of [...wikiWide, ...commonsWide]) {
            if (!seenUrls.has(item.url)) {
              seenUrls.add(item.url);
              combined.push(item);
            }
          }
        }

        if (!isCancelled) {
          setPhotos(combined);
        }
      } finally {
        if (!isCancelled) {
          setLoadingPhotos(false);
        }
      }
    })();

    return () => {
      isCancelled = true;
    };
  }, [location.lat, location.lng]);

  // When round finishes, zoom in on the Street View image as well
  useEffect(() => {
    if (isFinished) {
      setStreetZoom(1.35);
    } else {
      setStreetZoom(1.15);
    }
  }, [isFinished]);

  const showStreetPane = viewMode === 'both' || viewMode === 'street';
  const showSatellitePane = viewMode === 'both' || viewMode === 'satellite';

  const syncSatelliteMap = useCallback(() => {
    const container = satContainerRef.current;
    if (!container || !showSatellitePane) return;
    if (!Number.isFinite(location?.lat) || !Number.isFinite(location?.lng)) return;

    if (container.clientWidth < 10 || container.clientHeight < 10) {
      return;
    }

    const targetZoom = isFinished ? 18 : 17;

    try {
      if (!satMapRef.current) {
        const map = L.map(container, {
          center: [location.lat, location.lng],
          zoom: targetZoom,
          minZoom: 11,
          maxZoom: 19,
          zoomControl: false,
          attributionControl: false,
        });

        L.control.zoom({ position: 'bottomright' }).addTo(map);
        localizeLeafletControls(map, languageCode);

        L.tileLayer(
          'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
          {
            maxZoom: 19,
          }
        ).addTo(map);

        const markersLayer = L.layerGroup().addTo(map);
        satMarkersLayerRef.current = markersLayer;
        satMapRef.current = map;
      } else {
        satMapRef.current.invalidateSize();
        satMapRef.current.setView([location.lat, location.lng], targetZoom, {
          animate: false,
        });
      }

      if (satMarkersLayerRef.current) {
        satMarkersLayerRef.current.clearLayers();
        if (isFinished) {
          const zapiSpotIcon = L.divIcon({
            className: 'custom-pin-streetview-zapi',
            html: `<div style="width:34px;height:34px;border-radius:9999px;background:#F59E0B;border:3px solid #FFFFFF;box-shadow:0 0 20px rgba(245,158,11,0.95);display:flex;align-items:center;justify-content:center;color:#0F172A;font-weight:900;font-size:16px;">
              ★
            </div>`,
            iconSize: [34, 34],
            iconAnchor: [17, 17],
          });
          L.marker([location.lat, location.lng], {
            icon: zapiSpotIcon,
          }).addTo(satMarkersLayerRef.current);
        }
      }
    } catch (err) {
      console.warn('Satellite map update warning:', err);
    }
  }, [showSatellitePane, location?.lat, location?.lng, isFinished]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      syncSatelliteMap();
    }, 60);
    return () => window.clearTimeout(timer);
  }, [syncSatelliteMap, viewMode]);

  useEffect(() => {
    const container = satContainerRef.current;
    if (!container || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      if (container.clientWidth >= 10 && container.clientHeight >= 10) {
        syncSatelliteMap();
      }
    });
    ro.observe(container);
    return () => ro.disconnect();
  }, [syncSatelliteMap]);

  useEffect(() => {
    return () => {
      if (satMapRef.current) {
        try {
          satMapRef.current.remove();
        } catch {
          // ignore
        }
        satMapRef.current = null;
        satMarkersLayerRef.current = null;
      }
    };
  }, []);

  // Street View Interactive Drag-to-Look-Around Handlers
  const handlePointerDown = (e: React.PointerEvent) => {
    isDraggingStreetRef.current = true;
    lastClientXRef.current = e.clientX;
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDraggingStreetRef.current) return;
    const deltaX = e.clientX - lastClientXRef.current;
    lastClientXRef.current = e.clientX;
    setStreetPanX((prev) => Math.max(0, Math.min(100, prev - deltaX * 0.25)));
  };

  const handlePointerUp = () => {
    isDraggingStreetRef.current = false;
  };

  return (
    <div className="w-full h-full rounded-xl overflow-hidden border border-slate-700/80 bg-slate-950 relative flex flex-col select-none">
      {/* Top Bar: 3-Mode Switcher (Street View + Satelit Ambele | Doar Street View | Doar Satelit) */}
      <div className="bg-slate-900/95 border-b border-slate-800 px-1.5 py-1 flex items-center justify-between gap-1 shrink-0 z-20">
        <div className="grid grid-cols-3 gap-1 w-full">
          <button
            type="button"
            onClick={() => setViewMode('both')}
            className={`px-1.5 py-0.5 rounded-lg text-[10px] sm:text-[11px] font-extrabold flex items-center justify-center gap-1 transition-colors cursor-pointer ${
              viewMode === 'both'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'bg-slate-800/80 text-slate-300 hover:text-white'
            }`}
            title={isRo ? 'Arată Street View + Vedere din Satelit simultan (unul lângă altul)' : 'Show Both Street View + Satellite side-by-side'}
          >
            <Columns className="w-3 h-3 shrink-0" />
            <span className="truncate">{isRo ? 'Street + Satelit' : 'Street + Sat'}</span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode('street')}
            className={`px-1.5 py-0.5 rounded-lg text-[10px] sm:text-[11px] font-extrabold flex items-center justify-center gap-1 transition-colors cursor-pointer ${
              viewMode === 'street'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'bg-slate-800/80 text-slate-300 hover:text-white'
            }`}
          >
            <Camera className="w-3 h-3 shrink-0" />
            <span className="truncate">
              Street View {photos.length > 0 ? `(${photos.length})` : ''}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode('satellite')}
            className={`px-1.5 py-0.5 rounded-lg text-[10px] sm:text-[11px] font-extrabold flex items-center justify-center gap-1 transition-colors cursor-pointer ${
              viewMode === 'satellite'
                ? 'bg-amber-500 text-slate-950 shadow-sm'
                : 'bg-slate-800/80 text-slate-300 hover:text-white'
            }`}
          >
            <Satellite className="w-3 h-3 shrink-0" />
            <span className="truncate">{isRo ? 'Vedere din Satelit' : 'Satellite View'}</span>
          </button>
        </div>
      </div>

      {/* Main Visual Content Area: Side-by-Side 50/50 (Left = Street View | Right = Vedere din Satelit) when 'both', or 100% single view */}
      <div className="flex-1 min-h-0 w-full flex flex-row relative overflow-hidden">
        {/* PANE 1 (LEFT 50%): INTERACTIVE STREET VIEW (Pan Left/Right + Zoom + Multiple Street Angles) */}
        {showStreetPane && (
          <div
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={handlePointerUp}
            className={`relative h-full overflow-hidden bg-slate-950 flex items-center justify-center ${
              viewMode === 'both' ? 'w-1/2 border-r border-slate-800' : 'w-full'
            } cursor-grab active:cursor-grabbing`}
          >
            {/* Street View Badge */}
            <div className="absolute top-1.5 left-1.5 z-20 px-1.5 py-0.5 rounded-md bg-slate-950/85 border border-blue-500/40 text-blue-300 text-[9px] sm:text-[10px] font-extrabold flex items-center gap-1 pointer-events-none">
              <MoveHorizontal className="w-2.5 h-2.5 text-amber-400" />
              <span>Street View</span>
            </div>

            {loadingPhotos ? (
              <div className="flex flex-col items-center gap-1.5 text-slate-400 text-xs">
                <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-500" />
                <span>{t.loadingPhoto}</span>
              </div>
            ) : photos.length > 0 ? (
              <>
                <img
                  src={photos[photoIdx].url}
                  alt="Street View Clue"
                  style={{
                    objectPosition: `${streetPanX}% 50%`,
                    transform: `scale(${streetZoom})`,
                  }}
                  className="w-full h-full object-cover select-none transition-transform duration-150"
                  draggable={false}
                />

                {/* Street View Zoom & Angle Controls */}
                <div className="absolute top-1.5 right-1.5 z-20 flex items-center gap-1">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setStreetZoom((z) => Math.min(2.4, +(z + 0.25).toFixed(2)));
                    }}
                    className="w-6 h-6 rounded-md bg-slate-900/85 hover:bg-slate-800 text-white flex items-center justify-center border border-slate-700 cursor-pointer"
                    title="Zoom In Street View"
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setStreetZoom((z) => Math.max(1, +(z - 0.25).toFixed(2)));
                    }}
                    className="w-6 h-6 rounded-md bg-slate-900/85 hover:bg-slate-800 text-white flex items-center justify-center border border-slate-700 cursor-pointer"
                    title="Zoom Out Street View"
                  >
                    <ZoomOut className="w-3.5 h-3.5" />
                  </button>
                </div>

                {photos.length > 1 && (
                  <div className="absolute bottom-1.5 left-1.5 right-1.5 flex items-center justify-between z-20 pointer-events-none">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setPhotoIdx((prev) => (prev - 1 + photos.length) % photos.length);
                        setStreetPanX(50);
                      }}
                      className="pointer-events-auto w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-slate-900/90 hover:bg-blue-600 text-white flex items-center justify-center border border-slate-700 cursor-pointer shadow"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <span className="bg-slate-950/85 text-white text-[9px] sm:text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-md border border-slate-700">
                      #{photoIdx + 1}/{photos.length}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setPhotoIdx((prev) => (prev + 1) % photos.length);
                        setStreetPanX(50);
                      }}
                      className="pointer-events-auto w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-slate-900/90 hover:bg-blue-600 text-white flex items-center justify-center border border-slate-700 cursor-pointer shadow"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </>
            ) : (
              <div className="p-3 text-center text-slate-300 text-xs space-y-1.5">
                <Compass className="w-6 h-6 text-blue-400 mx-auto" />
                <p>{t.noPhotosFound}</p>
              </div>
            )}
          </div>
        )}

        {/* PANE 2 (RIGHT 50%, NEXT TO STREET VIEW): INTERACTIVE SATELLITE VIEW (Vedere din Satelit) */}
        <div
          className={`relative h-full ${
            showSatellitePane
              ? viewMode === 'both'
                ? 'w-1/2 block'
                : 'w-full block'
              : 'hidden'
          }`}
        >
          {/* Satellite Badge */}
          <div className="absolute top-1.5 left-1.5 z-[405] px-1.5 py-0.5 rounded-md bg-slate-950/85 border border-amber-500/40 text-amber-300 text-[9px] sm:text-[10px] font-extrabold flex items-center gap-1 pointer-events-none">
            <Satellite className="w-2.5 h-2.5 text-amber-400" />
            <span>{isRo ? 'Vedere din Satelit' : 'Satellite View'}</span>
          </div>

          <div ref={satContainerRef} className="w-full h-full" />
        </div>
      </div>

      {/* End-of-Round Clean Location Reveal Bar + Direct BABEL.TRAVEL Search Link */}
      {isFinished && (
        <div className="bg-slate-950/95 border-t border-amber-500/60 px-2.5 py-1.5 text-white shrink-0 z-20 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-amber-400 font-extrabold text-[11px] min-w-0">
            <MapPin className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">
              ★ ZAPI: {hiderCityCountry || t.zapiLocation}
            </span>
          </div>
          <a
            href={buildBabelTravelSearchUrl(hiderCityCountry || 'BABEL.TRAVEL', {
              round: String(gameState?.round || 1),
            })}
            target="_blank"
            rel="noopener noreferrer"
            className="px-2 py-0.5 rounded-md bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-[10px] flex items-center gap-1 shrink-0 shadow-sm cursor-pointer"
          >
            <Search className="w-2.5 h-2.5 shrink-0" />
            <span>BABEL.TRAVEL</span>
            <ExternalLink className="w-2.5 h-2.5 shrink-0" />
          </a>
        </div>
      )}
    </div>
  );
}
