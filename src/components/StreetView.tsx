/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { EyeOff, MapPin, Satellite, MoveHorizontal, Search, ExternalLink } from 'lucide-react';
import { useGame, buildBabelTravelSearchUrl } from '../context/GameContext';

interface StreetViewProps {
  location: { lat: number; lng: number };
}

export default function StreetView({ location }: StreetViewProps) {
  const { t, gameState, hiderCityCountry, hiderLandmarkInfo, languageCode } = useGame();
  const isRo = languageCode === 'ro';
  const containerRef = useRef<HTMLDivElement>(null);
  const satContainerRef = useRef<HTMLDivElement>(null);
  const satMapRef = useRef<L.Map | null>(null);
  const satMarkersLayerRef = useRef<L.LayerGroup | null>(null);
  const streetViewLibrary = useMapsLibrary('streetView');
  const panoramaRef = useRef<google.maps.StreetViewPanorama | null>(null);
  const [hasStreetView, setHasStreetView] = useState<boolean | null>(null);

  const isFinished = gameState?.status === 'finished';

  useEffect(() => {
    if (!containerRef.current || !streetViewLibrary) return;

    setHasStreetView(null);
    const svService = new streetViewLibrary.StreetViewService();

    const mountPanorama = (validLocation: google.maps.LatLng) => {
      setHasStreetView(true);
      if (!panoramaRef.current && containerRef.current) {
        panoramaRef.current = new streetViewLibrary.StreetViewPanorama(containerRef.current, {
          position: validLocation,
          pov: { heading: 0, pitch: 0 },
          zoom: isFinished ? 2 : 1,
          addressControl: false,
          showRoadLabels: isFinished,
          linksControl: true,
          panControl: true,
          enableCloseButton: false,
          fullscreenControl: true,
          zoomControl: true,
        });
      } else if (panoramaRef.current) {
        panoramaRef.current.setPosition(validLocation);
        panoramaRef.current.setZoom(isFinished ? 2 : 1);
      }
    };

    svService.getPanorama({ location, radius: 5000 }, (data, status) => {
      if (status === 'OK' && data?.location?.latLng) {
        mountPanorama(data.location.latLng);
      } else {
        svService.getPanorama({ location, radius: 50000 }, (fallbackData, fallbackStatus) => {
          if (fallbackStatus === 'OK' && fallbackData?.location?.latLng) {
            mountPanorama(fallbackData.location.latLng);
          } else {
            setHasStreetView(false);
          }
        });
      }
    });
  }, [location, streetViewLibrary]);

  // When round finishes, zoom in on the Street View panorama to highlight ZAPI's spot
  useEffect(() => {
    if (panoramaRef.current && isFinished) {
      panoramaRef.current.setZoom(2);
    }
  }, [isFinished]);

  // Sync Side-by-Side Satellite View (Vedere din Satelit)
  const syncSatelliteMap = useCallback(() => {
    const container = satContainerRef.current;
    if (!container) return;
    if (!Number.isFinite(location?.lat) || !Number.isFinite(location?.lng)) return;
    if (container.clientWidth < 10 || container.clientHeight < 10) return;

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
        L.tileLayer(
          'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
          { maxZoom: 19 }
        ).addTo(map);
        const markersLayer = L.layerGroup().addTo(map);
        satMarkersLayerRef.current = markersLayer;
        satMapRef.current = map;
      } else {
        satMapRef.current.invalidateSize();
        satMapRef.current.setView([location.lat, location.lng], targetZoom, { animate: false });
      }
      if (satMarkersLayerRef.current) {
        satMarkersLayerRef.current.clearLayers();
        if (isFinished) {
          const zapiSpotIcon = L.divIcon({
            className: 'custom-pin-streetview-zapi',
            html: `<div style="width:34px;height:34px;border-radius:9999px;background:#F59E0B;border:3px solid #FFFFFF;box-shadow:0 0 20px rgba(245,158,11,0.95);display:flex;align-items:center;justify-content:center;color:#0F172A;font-weight:900;font-size:16px;">★</div>`,
            iconSize: [34, 34],
            iconAnchor: [17, 17],
          });
          L.marker([location.lat, location.lng], { icon: zapiSpotIcon }).addTo(
            satMarkersLayerRef.current
          );
        }
      }
    } catch {
      // ignore
    }
  }, [location?.lat, location?.lng, isFinished]);

  useEffect(() => {
    const timer = window.setTimeout(() => syncSatelliteMap(), 60);
    return () => window.clearTimeout(timer);
  }, [syncSatelliteMap]);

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

  return (
    <div className="w-full h-full rounded-xl overflow-hidden border border-slate-700/80 bg-slate-950 relative flex flex-col select-none">
      {/* Side-by-Side 50/50: Left = Street View | Right = Vedere din Satelit */}
      <div className="flex-1 min-h-0 w-full flex flex-row relative overflow-hidden">
        {/* LEFT 50%: Street View */}
        <div className="w-1/2 h-full relative border-r border-slate-800 overflow-hidden bg-slate-950">
          <div className="absolute top-1.5 left-1.5 z-20 px-1.5 py-0.5 rounded-md bg-slate-950/85 border border-blue-500/40 text-blue-300 text-[9px] sm:text-[10px] font-extrabold flex items-center gap-1 pointer-events-none">
            <MoveHorizontal className="w-2.5 h-2.5 text-amber-400" />
            <span>Street View</span>
          </div>
          {hasStreetView === false ? (
            <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 p-3 text-center">
              <EyeOff className="w-6 h-6 mb-1.5 opacity-50" />
              <p className="text-xs font-medium">{t.noStreetView}</p>
            </div>
          ) : (
            <>
              <div ref={containerRef} className="w-full h-full" />
              {hasStreetView === null && (
                <div className="absolute inset-0 bg-slate-950 flex items-center justify-center">
                  <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-500"></div>
                </div>
              )}
            </>
          )}
        </div>

        {/* RIGHT 50%: Vedere din Satelit */}
        <div className="w-1/2 h-full relative overflow-hidden bg-slate-950">
          <div className="absolute top-1.5 left-1.5 z-[405] px-1.5 py-0.5 rounded-md bg-slate-950/85 border border-amber-500/40 text-amber-300 text-[9px] sm:text-[10px] font-extrabold flex items-center gap-1 pointer-events-none">
            <Satellite className="w-2.5 h-2.5 text-amber-400" />
            <span>{isRo ? 'Vedere din Satelit' : 'Satellite View'}</span>
          </div>
          <div ref={satContainerRef} className="w-full h-full" />
        </div>
      </div>

      {/* End-of-Round Exact ZAPI Reveal Badge + Direct BABEL.TRAVEL Search Link */}
      {isFinished && (
        <div className="bg-slate-950/95 border-t border-amber-500/60 px-2.5 py-1 text-white shrink-0 z-20 flex items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-amber-400 font-extrabold text-[11px]">
              <MapPin className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">
                ★ ZAPI: {hiderCityCountry || t.zapiLocation}
              </span>
            </div>
            {hiderLandmarkInfo && (
              <p className="text-[10px] text-slate-200 leading-snug line-clamp-1">
                {hiderLandmarkInfo}
              </p>
            )}
          </div>
          <a
            href={buildBabelTravelSearchUrl(hiderCityCountry || 'BABEL.TRAVEL', {
              round: String(gameState?.round || 1),
            })}
            target="_blank"
            rel="noopener noreferrer"
            className="px-2 py-1 rounded-md bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-[10px] flex items-center gap-1 shrink-0 shadow-sm cursor-pointer"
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
