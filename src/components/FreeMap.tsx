/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useGame } from '../context/GameContext';
import { Navigation, MessageSquare, ChevronDown, ChevronUp, RefreshCw } from 'lucide-react';
import { ZONES } from '../constants';
import { motion, AnimatePresence } from 'motion/react';
import CompassFeedback from './CompassFeedback';
import { Player } from '../types';

export default function FreeMap() {
  const { gameState, playerId, makeGuess, resetGame, lastGuessResult, reactions, geminiMessages, mobileTab } = useGame();
  const [selectedLocation, setSelectedLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [isHintsOpen, setIsHintsOpen] = useState(true);

  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const currentZone = gameState?.zoneId ? ZONES[gameState.zoneId as keyof typeof ZONES] : ZONES.global;
  const currentPlayer = gameState?.players[playerId || ''];
  const canInteract =
    gameState?.status === 'seeking' && (!currentPlayer?.guesses || currentPlayer.guesses.length < 3);

  // Initialize Leaflet Map
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [currentZone.center.lat, currentZone.center.lng],
      zoom: currentZone.zoom + 1,
      minZoom: 2,
      maxZoom: 18,
      worldCopyJump: true,
    });

    const tileLayer = L.tileLayer('https://mt{s}.google.com/vt/lyrs=m&hl=ro&x={x}&y={y}&z={z}', {
      attribution: '&copy; OpenStreetMap contributors',
      subdomains: ['0', '1', '2', '3'],
      maxZoom: 19,
    }).addTo(map);
    tileLayer.on('tileerror', () => {
      tileLayer.setUrl('https://tile.openstreetmap.org/{z}/{x}/{y}.png');
    });

    const layerGroup = L.layerGroup().addTo(map);
    markersLayerRef.current = layerGroup;
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
    };
  }, []);

  // Handle Map Click for Guessing
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const onMapClick = (e: L.LeafletMouseEvent) => {
      if (!canInteract) return;
      setSelectedLocation({ lat: e.latlng.lat, lng: e.latlng.lng });
    };

    map.on('click', onMapClick);
    return () => {
      map.off('click', onMapClick);
    };
  }, [canInteract]);

  // Re-center when zone changes or mobile tab switches
  useEffect(() => {
    if (!mapRef.current) return;
    mapRef.current.invalidateSize();
    mapRef.current.setView([currentZone.center.lat, currentZone.center.lng], currentZone.zoom + 1);
  }, [currentZone.id]);

  useEffect(() => {
    if (!mapRef.current) return;
    setTimeout(() => {
      mapRef.current?.invalidateSize();
    }, 100);
  }, [mobileTab]);

  // Reset selected location when waiting
  useEffect(() => {
    if (gameState?.status === 'waiting') {
      setSelectedLocation(null);
    }
  }, [gameState?.status]);

  // Render Markers (selected pin, guesses, and final hider spot)
  useEffect(() => {
    const group = markersLayerRef.current;
    if (!group) return;
    group.clearLayers();

    // 1. Selected location pin
    if (selectedLocation) {
      const selectedIcon = L.divIcon({
        className: 'custom-selected-pin',
        html: `<div style="width:28px;height:28px;border-radius:9999px;background:#2563EB;border:3px solid #FFFFFF;box-shadow:0 4px 12px rgba(37,99,235,0.5);"></div>`,
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      });
      L.marker([selectedLocation.lat, selectedLocation.lng], { icon: selectedIcon }).addTo(group);
    }

    // 2. Player guesses
    const players = Object.values(gameState?.players || {}) as Player[];
    players.forEach((player) => {
      if (player.id !== playerId && gameState?.status !== 'finished') return;

      (player.guesses || []).forEach((guess, idx) => {
        const guessIcon = L.divIcon({
          className: 'custom-guess-pin',
          html: `
            <div style="position:relative;display:flex;flex-direction:column;align-items:center;">
              <div style="background:#0F172A;color:#FFFFFF;font-family:monospace;font-size:11px;font-weight:700;padding:2px 6px;border-radius:6px;white-space:nowrap;margin-bottom:4px;box-shadow:0 2px 6px rgba(0,0,0,0.25);">
                #${idx + 1}: ${Number.isFinite(guess.distance) ? `${Math.round(guess.distance).toLocaleString()} km` : '✓'}
              </div>
              <div style="width:22px;height:22px;border-radius:9999px;background:#EF4444;border:3px solid #FFFFFF;box-shadow:0 3px 8px rgba(239,68,68,0.5);"></div>
            </div>
          `,
          iconSize: [100, 48],
          iconAnchor: [50, 40],
        });
        L.marker([guess.lat, guess.lng], { icon: guessIcon }).addTo(group);
      });
    });

    // 3. Hider Location (when finished)
    if (gameState?.status === 'finished' && gameState.hiderLocation) {
      const targetIcon = L.divIcon({
        className: 'custom-target-pin',
        html: `
          <div style="position:relative;display:flex;flex-direction:column;align-items:center;">
            <div style="background:#059669;color:#FFFFFF;font-size:12px;font-weight:700;padding:3px 8px;border-radius:8px;white-space:nowrap;margin-bottom:4px;box-shadow:0 4px 10px rgba(5,150,105,0.4);">
              🎯 Locația lui Gemini!
            </div>
            <div style="width:28px;height:28px;border-radius:9999px;background:#10B981;border:4px solid #FFFFFF;box-shadow:0 4px 12px rgba(16,185,129,0.6);"></div>
          </div>
        `,
        iconSize: [140, 56],
        iconAnchor: [70, 46],
      });
      L.marker([gameState.hiderLocation.lat, gameState.hiderLocation.lng], { icon: targetIcon }).addTo(group);

      mapRef.current?.setView([gameState.hiderLocation.lat, gameState.hiderLocation.lng], 6, {
        animate: true,
      });
    }
  }, [selectedLocation, gameState?.players, gameState?.status, gameState?.hiderLocation, playerId]);

  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [geminiMessages]);

  const handleConfirmAction = () => {
    if (!selectedLocation) return;
    if (gameState?.status === 'seeking' && gameState.hiderId !== playerId) {
      makeGuess(selectedLocation);
      setSelectedLocation(null);
    }
  };

  return (
    <div className="relative w-full h-full overflow-hidden bg-slate-100">
      <div ref={mapContainerRef} className="w-full h-full z-0" />

      {/* Floating Emojis Overlay */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden z-[500]">
        <AnimatePresence>
          {reactions.map((reaction) => (
            <motion.div
              key={reaction.id}
              initial={{ opacity: 1, y: '100vh', x: `${reaction.x}vw`, scale: 0.5 }}
              animate={{ opacity: 0, y: '-20vh', scale: 2 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 3, ease: 'easeOut' }}
              className="absolute text-5xl sm:text-6xl drop-shadow-lg"
            >
              {reaction.emoji}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Top Compass & Distance Feedback Overlay */}
      {lastGuessResult && gameState?.status === 'seeking' && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 bg-white/95 backdrop-blur-md px-4 py-2.5 sm:px-6 sm:py-3.5 rounded-2xl shadow-lg border border-slate-200 z-[500]">
          <CompassFeedback distance={lastGuessResult.distance} bearing={lastGuessResult.bearing} />
        </div>
      )}

      {/* Round Finished Floating Card on Map */}
      {gameState?.status === 'finished' && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 bg-white/95 backdrop-blur-md px-5 py-3.5 rounded-2xl shadow-xl border border-slate-200 z-[500] flex items-center gap-4 max-w-[92vw]">
          <div className="text-xs sm:text-sm">
            <p className="font-bold text-slate-900">Runda s-a terminat!</p>
            <p className="text-slate-600 font-mono tabular-nums text-xs">
              Pin-ul verde arată unde s-a ascuns Gemini.
            </p>
          </div>
          <button
            type="button"
            onClick={resetGame}
            className="min-h-[40px] px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Runda Următoare
          </button>
        </div>
      )}

      {/* Gemini Hints Overlay */}
      {geminiMessages.length > 0 && (
        <div className="absolute bottom-20 sm:bottom-6 left-3 right-3 sm:right-auto sm:left-6 sm:w-80 bg-white/95 backdrop-blur-md rounded-2xl shadow-xl border border-slate-200 z-[500] flex flex-col overflow-hidden pointer-events-auto">
          <button
            type="button"
            onClick={() => setIsHintsOpen((prev) => !prev)}
            className="bg-slate-900 px-4 py-2.5 flex items-center justify-between text-white text-left"
          >
            <div className="flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-blue-400" />
              <span className="font-semibold text-xs sm:text-sm">
                Indicii Gemini ({geminiMessages.length})
              </span>
            </div>
            {isHintsOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
          </button>

          {isHintsOpen && (
            <div className="max-h-36 sm:max-h-52 overflow-y-auto p-3 sm:p-4 space-y-2.5">
              {geminiMessages.map((msg) => (
                <div
                  key={msg.id}
                  className="p-2.5 sm:p-3 rounded-xl text-xs sm:text-sm bg-amber-50/90 border border-amber-200/70 text-amber-950 leading-relaxed"
                >
                  {msg.text}
                </div>
              ))}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>
      )}

      {/* Confirm Guess Action Button */}
      {selectedLocation && canInteract && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-[500] w-[calc(100%-24px)] sm:w-auto flex justify-center">
          <button
            type="button"
            onClick={handleConfirmAction}
            className="w-full sm:w-auto min-h-[48px] bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 px-8 rounded-xl shadow-xl transition-transform active:scale-[0.98] flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <Navigation className="w-5 h-5" />
            Confirmă Încercarea (Confirm Guess)
          </button>
        </div>
      )}
    </div>
  );
}
