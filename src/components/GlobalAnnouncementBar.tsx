import React, { useEffect, useState, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Megaphone,
  AlertTriangle,
  Info,
  CheckCircle2,
  Edit3,
  Trash2,
  Plus,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  X,
  Sparkles,
  Radio,
  Flame,
  Globe2,
  BarChart2,
  Vote,
  RotateCcw,
  Users,
  Lock,
  Check,
  Lightbulb,
  MessageSquare,
  Send,
  HelpCircle,
  Image as ImageIcon,
  Upload,
  Maximize2,
  ExternalLink,
  Eye,
  ArrowUp,
  ArrowDown,
  Link2,
  Clock,
  Loader2,
  Pause
} from 'lucide-react';
import type {
  GlobalAnnouncement,
  AnnouncementColor,
  AnnouncementMediaItem,
  AnnouncementViewEntry,
  PollOption,
  PollData,
  QaData,
  SuggestionEntry
} from '../lib/announcements';
import {
  getGlobalAnnouncements,
  saveGlobalAnnouncements,
  deleteGlobalAnnouncement,
  uploadAnnouncementMedia,
  recordAnnouncementView,
  getAnnouncementViewsMap,
  castPollVote,
  resetPollVotes,
  submitBroadcastSuggestion,
  fetchBroadcastSuggestions,
  deleteBroadcastSuggestion
} from '../lib/announcements';
import { supabase, type Role } from '../lib/supabase';
import { toast } from '../lib/toast';
import { useAuth } from '../contexts/AuthContext';

interface GlobalAnnouncementBarProps {
  userRole?: Role | null;
  userName?: string;
}

interface ColorConfig {
  id: AnnouncementColor;
  label: string;
  bg: string;
  border: string;
  glow: string;
  badge: string;
  titleColor: string;
  accentHex: string;
  icon: React.ReactNode;
}

const COLOR_CONFIGS: Record<AnnouncementColor, ColorConfig> = {
  purple: {
    id: 'purple',
    label: 'بنفسجي إداري',
    bg: 'bg-gradient-to-r from-purple-950/70 via-indigo-950/60 to-purple-950/70',
    border: 'border-purple-500/40',
    glow: 'shadow-[0_0_35px_rgba(168,85,247,0.2)]',
    badge: 'bg-purple-500/20 text-purple-200 border-purple-500/40',
    titleColor: 'text-purple-300',
    accentHex: '#a855f7',
    icon: <Sparkles className="text-purple-300" size={18} />
  },
  blue: {
    id: 'blue',
    label: 'أزرق رسمي',
    bg: 'bg-gradient-to-r from-blue-950/70 via-indigo-950/60 to-sky-950/70',
    border: 'border-blue-500/40',
    glow: 'shadow-[0_0_35px_rgba(59,130,246,0.2)]',
    badge: 'bg-blue-500/20 text-blue-200 border-blue-500/40',
    titleColor: 'text-blue-300',
    accentHex: '#3b82f6',
    icon: <Info className="text-blue-300" size={18} />
  },
  rose: {
    id: 'rose',
    label: 'أحمر عاجل / تحذير',
    bg: 'bg-gradient-to-r from-rose-950/70 via-red-950/60 to-pink-950/70',
    border: 'border-rose-500/40',
    glow: 'shadow-[0_0_35px_rgba(244,63,94,0.25)]',
    badge: 'bg-rose-500/20 text-rose-200 border-rose-500/40',
    titleColor: 'text-rose-300',
    accentHex: '#f43f5e',
    icon: <AlertTriangle className="text-rose-300 animate-pulse" size={18} />
  },
  emerald: {
    id: 'emerald',
    label: 'أخضر إنجاز / خطة',
    bg: 'bg-gradient-to-r from-emerald-950/70 via-teal-950/60 to-cyan-950/70',
    border: 'border-emerald-500/40',
    glow: 'shadow-[0_0_35px_rgba(16,185,129,0.2)]',
    badge: 'bg-emerald-500/20 text-emerald-200 border-emerald-500/40',
    titleColor: 'text-emerald-300',
    accentHex: '#10b981',
    icon: <CheckCircle2 className="text-emerald-300" size={18} />
  },
  amber: {
    id: 'amber',
    label: 'كهرماني / تنبيه مهم',
    bg: 'bg-gradient-to-r from-amber-950/70 via-yellow-950/60 to-orange-950/70',
    border: 'border-amber-500/40',
    glow: 'shadow-[0_0_35px_rgba(245,158,11,0.2)]',
    badge: 'bg-amber-500/20 text-amber-200 border-amber-500/40',
    titleColor: 'text-amber-300',
    accentHex: '#f59e0b',
    icon: <Flame className="text-amber-300" size={18} />
  },
  cyan: {
    id: 'cyan',
    label: 'سماوي نيون / تقني',
    bg: 'bg-gradient-to-r from-cyan-950/70 via-teal-950/60 to-blue-950/70',
    border: 'border-cyan-500/40',
    glow: 'shadow-[0_0_35px_rgba(6,182,212,0.2)]',
    badge: 'bg-cyan-500/20 text-cyan-200 border-cyan-500/40',
    titleColor: 'text-cyan-300',
    accentHex: '#06b6d4',
    icon: <Radio className="text-cyan-300" size={18} />
  },
  sunset: {
    id: 'sunset',
    label: 'غروب دافئ / حماسي',
    bg: 'bg-gradient-to-r from-orange-950/70 via-rose-950/60 to-purple-950/70',
    border: 'border-orange-500/40',
    glow: 'shadow-[0_0_35px_rgba(249,115,22,0.2)]',
    badge: 'bg-orange-500/20 text-orange-200 border-orange-500/40',
    titleColor: 'text-orange-300',
    accentHex: '#f97316',
    icon: <Sparkles className="text-orange-300" size={18} />
  }
};

// ─── Unified Single-Fetch Blob URL + GIF Duration Cache (Zero Repeated Egress) ─
interface CachedMediaAsset {
  blobUrl: string;
  durationMs: number | null;
}

const mediaAssetCache = new Map<string, Promise<CachedMediaAsset>>();
const mediaAssetResolved = new Map<string, CachedMediaAsset>();

function isGifUrl(url: string): boolean {
  if (!url) return false;
  return /\.gif(?:$|[?#])/i.test(url) || url.startsWith('data:image/gif');
}

function parseGifDurationFromBuffer(buf: ArrayBuffer): number | null {
  const bytes = new Uint8Array(buf);
  // Verify GIF magic header ("GIF")
  if (bytes.length < 14 || bytes[0] !== 0x47 || bytes[1] !== 0x49 || bytes[2] !== 0x46) {
    return null;
  }

  let totalMs = 0;
  for (let i = 6; i < bytes.length - 7; i++) {
    // Graphic Control Extension: 0x21 0xF9 0x04 <packed> <delay_lo> <delay_hi> <transparent_idx> 0x00
    if (
      bytes[i] === 0x21 &&
      bytes[i + 1] === 0xf9 &&
      bytes[i + 2] === 0x04 &&
      bytes[i + 7] === 0x00
    ) {
      const delayCs = bytes[i + 4] | (bytes[i + 5] << 8); // 1/100th sec units
      // Per browser spec, delay <= 1 (<=10ms) defaults to 100ms
      totalMs += delayCs <= 1 ? 100 : delayCs * 10;
      i += 7;
    }
  }

  return totalMs > 0 ? totalMs : null;
}

function readCachedGifDuration(url: string): number | null {
  const resolved = mediaAssetResolved.get(url);
  if (resolved) return resolved.durationMs;
  try {
    const raw = localStorage.getItem(`gif_dur_v1:${url}`);
    if (raw) {
      const n = Number(raw);
      if (Number.isFinite(n) && n > 0) return n;
    }
  } catch {}
  return null;
}

/**
 * Fetches each media URL AT MOST ONCE per browser session, creates ONE in-memory
 * `blob:` URL, and parses GIF duration from that exact same `blob.arrayBuffer()`.
 * All subsequent slide loops and Lightbox views read 100% from local RAM (0 CDN egress).
 * Gracefully falls back to the original URL on CORS/network failure.
 */
function loadMediaAssetOnce(url: string): Promise<CachedMediaAsset> {
  if (!url) return Promise.resolve({ blobUrl: '', durationMs: null });
  if (url.startsWith('blob:') || url.startsWith('data:')) {
    const asset: CachedMediaAsset = { blobUrl: url, durationMs: null };
    mediaAssetResolved.set(url, asset);
    return Promise.resolve(asset);
  }

  const already = mediaAssetResolved.get(url);
  if (already) return Promise.resolve(already);

  const inFlight = mediaAssetCache.get(url);
  if (inFlight) return inFlight;

  const promise = (async (): Promise<CachedMediaAsset> => {
    try {
      const res = await fetch(url);
      if (!res.ok) {
        const fallback: CachedMediaAsset = { blobUrl: url, durationMs: null };
        mediaAssetResolved.set(url, fallback);
        return fallback;
      }

      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      let durationMs: number | null = null;

      if (isGifUrl(url) || blob.type === 'image/gif') {
        try {
          const buf = await blob.arrayBuffer();
          durationMs = parseGifDurationFromBuffer(buf);
          if (durationMs && durationMs > 0) {
            try {
              localStorage.setItem(`gif_dur_v1:${url}`, String(durationMs));
            } catch {}
          }
        } catch {}
      }

      const asset: CachedMediaAsset = { blobUrl, durationMs };
      mediaAssetResolved.set(url, asset);
      return asset;
    } catch {
      // External non-CORS URL or transient network error -> gracefully fall back to direct URL
      const fallback: CachedMediaAsset = { blobUrl: url, durationMs: null };
      mediaAssetResolved.set(url, fallback);
      return fallback;
    }
  })();

  mediaAssetCache.set(url, promise);
  return promise;
}

function computeSlideDurationMs(
  url: string,
  gifLoopMs: number | null,
  fallbackStaticSec: number,
  gifLoopsPerSlide: 1 | 2 | 3 = 2
): number {
  const loops = gifLoopsPerSlide === 1 || gifLoopsPerSlide === 3 ? gifLoopsPerSlide : 2;
  if (isGifUrl(url)) {
    if (gifLoopMs && gifLoopMs > 0) {
      // Play each GIF 1, 2, or 3 full loops, clamped cleanly between 3s and 45s
      return Math.min(45000, Math.max(3000, gifLoopMs * loops));
    }
    // Fallback if GIF couldn't be fetched/parsed: 5s per loop (5s / 10s / 15s)
    return 5000 * loops;
  }
  // Static images (PNG/JPG/WebP): 5s default (or custom slideIntervalSec if changed)
  return Math.max(2, fallbackStaticSec || 5) * 1000;
}

// ─── Auto-playing Looping Media Carousel (1 image/GIF or 2+ Slideshow) ────────
interface MediaCarouselProps {
  media: AnnouncementMediaItem[];
  slideIntervalSec?: number;
  gifLoopsPerSlide?: 1 | 2 | 3;
  accentHex?: string;
  onOpenLightbox: (media: AnnouncementMediaItem[], startIndex: number) => void;
  isLightboxOpen?: boolean;
  compact?: boolean;
  horizontal?: boolean;
  mainMessage?: string;
}

const AnnouncementMediaCarousel: React.FC<MediaCarouselProps> = ({
  media,
  slideIntervalSec = 5,
  gifLoopsPerSlide = 2,
  accentHex = '#a855f7',
  onOpenLightbox,
  isLightboxOpen = false,
  compact = false,
  horizontal = false,
  mainMessage
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isTabHidden, setIsTabHidden] = useState<boolean>(() =>
    typeof document !== 'undefined' ? document.hidden : false
  );

  // Pause timers cleanly whenever the browser tab is hidden
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const handleVisibility = () => setIsTabHidden(document.hidden);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  const count = media.length;
  const safeIndex = count > 0 ? currentIndex % count : 0;
  const activeUrl = count > 0 ? media[safeIndex].url : '';
  const effectivePaused = isPaused || isLightboxOpen || isTabHidden;

  // Resolved blob URL for the active slide (loaded once per session into local RAM)
  const [activeResolvedSrc, setActiveResolvedSrc] = useState<string>(
    () => (activeUrl ? mediaAssetResolved.get(activeUrl)?.blobUrl || '' : '')
  );

  const [slideDurationMs, setSlideDurationMs] = useState<number>(() => {
    if (!activeUrl) return 5000;
    const cachedDur = isGifUrl(activeUrl) ? readCachedGifDuration(activeUrl) : null;
    return computeSlideDurationMs(activeUrl, cachedDur, slideIntervalSec, gifLoopsPerSlide);
  });

  // Reset index when media list shrinks
  useEffect(() => {
    if (currentIndex >= count && count > 0) {
      setCurrentIndex(0);
    }
  }, [count, currentIndex]);

  // Unified single-fetch: loads active slide into RAM blob URL + parses GIF duration from same bytes
  useEffect(() => {
    if (!activeUrl) return;
    let cancelled = false;

    const already = mediaAssetResolved.get(activeUrl);
    if (already) {
      setActiveResolvedSrc(already.blobUrl);
      setSlideDurationMs(
        computeSlideDurationMs(activeUrl, already.durationMs, slideIntervalSec, gifLoopsPerSlide)
      );
      return;
    }

    // Immediate duration estimate (from localStorage if known, else fallback) while fetching once
    const knownDur = isGifUrl(activeUrl) ? readCachedGifDuration(activeUrl) : null;
    setActiveResolvedSrc('');
    setSlideDurationMs(
      computeSlideDurationMs(activeUrl, knownDur, slideIntervalSec, gifLoopsPerSlide)
    );

    loadMediaAssetOnce(activeUrl).then((asset) => {
      if (!cancelled) {
        setActiveResolvedSrc(asset.blobUrl);
        setSlideDurationMs(
          computeSlideDurationMs(activeUrl, asset.durationMs, slideIntervalSec, gifLoopsPerSlide)
        );
      }
    });

    return () => {
      cancelled = true;
    };
  }, [activeUrl, slideIntervalSec, gifLoopsPerSlide]);

  // Per-slide setTimeout auto-advance (pauses on hover, Lightbox open, hidden tab, or while initial asset loads)
  useEffect(() => {
    if (count < 2 || effectivePaused || !activeResolvedSrc) return;
    const timer = window.setTimeout(() => {
      setCurrentIndex(prev => (prev + 1) % count);
    }, slideDurationMs);
    return () => window.clearTimeout(timer);
  }, [count, safeIndex, activeUrl, activeResolvedSrc, slideDurationMs, effectivePaused]);

  if (count === 0) return null;

  const currentItem = media[safeIndex];
  const currentCaption = currentItem.caption?.trim() || '';
  const maxHeightClass = compact ? 'max-h-[180px]' : 'max-h-[380px]';

  const goPrev = (e: React.MouseEvent) => {
    e.stopPropagation();
    setCurrentIndex(prev => (prev - 1 + count) % count);
  };

  const goNext = (e: React.MouseEvent) => {
    e.stopPropagation();
    setCurrentIndex(prev => (prev + 1) % count);
  };

  // Compact 2-Column Horizontal Layout (RTL: Text + Caption + Controls on Right, Media on Left)
  if (horizontal) {
    return (
      <div
        className="flex flex-col md:flex-row items-center gap-4 select-none"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
      >
        {/* Right Column: Main Text + Active Slide Caption + Compact Controls */}
        <div className="flex-1 min-w-0 w-full text-right space-y-2.5">
          {mainMessage && (
            <div className="text-sm md:text-[15px] font-medium text-white/95 leading-relaxed whitespace-pre-wrap select-text">
              {mainMessage}
            </div>
          )}

          {/* Active slide optional explanation (synced live) */}
          {currentCaption && (
            <AnimatePresence mode="wait">
              <motion.div
                key={`hcap-${safeIndex}-${currentCaption}`}
                initial={{ opacity: 0, y: -3 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 3 }}
                transition={{ duration: 0.2, ease: 'easeOut' }}
                className="inline-flex items-start gap-2 max-w-full px-3.5 py-2 rounded-xl bg-white/[0.07] border border-white/15 shadow-sm"
              >
                <span
                  className="w-2 h-2 rounded-full mt-1.5 shrink-0"
                  style={{ backgroundColor: accentHex, boxShadow: `0 0 8px ${accentHex}` }}
                />
                <p className="text-xs md:text-[13px] text-white font-bold leading-relaxed whitespace-pre-wrap select-text">
                  {currentCaption}
                </p>
              </motion.div>
            </AnimatePresence>
          )}

          {/* Compact Slide Controls & Zoom Hint */}
          <div className="flex items-center flex-wrap gap-2 pt-0.5">
            {count >= 2 && (
              <>
                <span
                  className="px-2 py-0.5 rounded-full text-[11px] font-black font-mono border shrink-0"
                  style={{
                    backgroundColor: `${accentHex}22`,
                    borderColor: `${accentHex}55`,
                    color: '#ffffff'
                  }}
                >
                  {safeIndex + 1} / {count}
                </span>

                <div className="inline-flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={goPrev}
                    className="w-6 h-6 rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/15 flex items-center justify-center transition-colors cursor-pointer"
                    title="الشريحة السابقة"
                  >
                    <ChevronRight size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={goNext}
                    className="w-6 h-6 rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/15 flex items-center justify-center transition-colors cursor-pointer"
                    title="الشريحة التالية"
                  >
                    <ChevronLeft size={13} />
                  </button>
                </div>

                <div className="flex items-center gap-1.5 px-1">
                  {media.map((_, idx) => {
                    const active = idx === safeIndex;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setCurrentIndex(idx);
                        }}
                        aria-label={`الانتقال إلى الشريحة ${idx + 1}`}
                        className="h-1.5 rounded-full transition-all duration-300 cursor-pointer"
                        style={{
                          width: active ? 18 : 6,
                          backgroundColor: active ? accentHex : 'rgba(255,255,255,0.28)'
                        }}
                      />
                    );
                  })}
                </div>

                {isPaused && (
                  <span className="px-2 py-0.5 rounded-full bg-black/40 border border-white/10 text-[10px] font-bold text-amber-300 flex items-center gap-1">
                    <Pause size={9} />
                    <span>متوقف</span>
                  </span>
                )}
              </>
            )}

            <button
              type="button"
              onClick={() => onOpenLightbox(media, safeIndex)}
              className="text-[11px] text-white/60 hover:text-white transition-colors flex items-center gap-1 cursor-pointer mr-auto md:mr-0"
            >
              <span>🔍 اضغط على الصورة للتكبير</span>
            </button>
          </div>
        </div>

        {/* Left Column: Generous, Crisp Media Frame */}
        <div className="w-full md:w-[520px] lg:w-[640px] xl:w-[720px] shrink-0">
          <div
            onClick={() => onOpenLightbox(media, safeIndex)}
            className="relative group rounded-xl overflow-hidden border border-white/10 bg-black/50 shadow-xl cursor-pointer"
          >
            <div className="h-[240px] md:h-[280px] lg:h-[310px] w-full flex items-center justify-center bg-black/50 overflow-hidden">
              {!activeResolvedSrc ? (
                <div className="flex items-center justify-center gap-2 text-xs text-white/50">
                  <Loader2 size={18} className="animate-spin text-purple-400" />
                  <span>جاري التحميل...</span>
                </div>
              ) : count === 1 ? (
                <img
                  src={activeResolvedSrc}
                  alt={currentCaption || 'مرفق الإعلان'}
                  className="h-[240px] md:h-[280px] lg:h-[310px] w-full object-contain hover:scale-[1.01] transition-transform"
                />
              ) : (
                <AnimatePresence mode="wait">
                  <motion.div
                    key={`hslide-${safeIndex}-${activeResolvedSrc}`}
                    initial={{ opacity: 0, x: 18 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -18 }}
                    transition={{ duration: 0.28, ease: 'easeInOut' }}
                    className="w-full h-full flex items-center justify-center"
                  >
                    <img
                      src={activeResolvedSrc}
                      alt={currentCaption || `شريحة ${safeIndex + 1}`}
                      className="h-[240px] md:h-[280px] lg:h-[310px] w-full object-contain"
                    />
                  </motion.div>
                </AnimatePresence>
              )}
            </div>

            {/* Subtle hover maximize badge */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenLightbox(media, safeIndex);
              }}
              className="absolute top-2 right-2 z-20 bg-black/75 hover:bg-black text-white p-1.5 rounded-lg border border-white/20 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer shadow-md"
              title="عرض بالحجم الكامل"
            >
              <Maximize2 size={13} />
            </button>

            {/* Thin synced progress bar along bottom edge */}
            {count >= 2 && (
              <div className="h-[2.5px] w-full bg-white/10 overflow-hidden">
                {!effectivePaused && activeResolvedSrc && (
                  <motion.div
                    key={`hprog-${safeIndex}-${slideDurationMs}`}
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ duration: slideDurationMs / 1000, ease: 'linear' }}
                    className="h-full w-full origin-right"
                    style={{
                      backgroundColor: accentHex,
                      boxShadow: `0 0 8px ${accentHex}99`
                    }}
                  />
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Single image / GIF (stacked)
  if (count === 1) {
    return (
      <div className="relative group mx-auto w-full max-w-3xl rounded-2xl overflow-hidden border border-white/10 bg-black/40 shadow-xl">
        {currentCaption && (
          <div
            className="px-4 py-2.5 bg-white/[0.07] backdrop-blur-md border-b border-white/10 text-xs md:text-[13px] text-white/95 font-bold leading-relaxed flex items-center justify-center gap-2 text-center"
            dir="rtl"
          >
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: accentHex, boxShadow: `0 0 8px ${accentHex}` }}
            />
            <span className="whitespace-pre-wrap select-text">{currentCaption}</span>
          </div>
        )}
        <div className="relative bg-black/40 flex items-center justify-center min-h-[140px]">
          {!activeResolvedSrc ? (
            <div className="flex items-center justify-center gap-2 py-10 text-xs text-white/50">
              <Loader2 size={18} className="animate-spin text-purple-400" />
              <span>جاري التحميل...</span>
            </div>
          ) : (
            <img
              src={activeResolvedSrc}
              alt={currentCaption || 'مرفق الإعلان'}
              onClick={() => onOpenLightbox(media, 0)}
              className={`w-full ${maxHeightClass} object-contain bg-black/40 cursor-pointer hover:scale-[1.01] hover:brightness-105 transition-all block mx-auto`}
            />
          )}
          <button
            type="button"
            onClick={() => onOpenLightbox(media, 0)}
            className="absolute bottom-3 left-3 bg-black/80 hover:bg-black text-white px-3 py-1.5 rounded-xl border border-white/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1.5 text-xs font-bold cursor-pointer shadow-lg"
          >
            <Maximize2 size={13} />
            <span>تكبير</span>
          </button>
        </div>
      </div>
    );
  }

  // 2+ images / GIFs: Auto-playing looping carousel (stacked)

  return (
    <div
      className="relative group mx-auto w-full max-w-3xl rounded-2xl overflow-hidden border border-white/10 bg-black/40 shadow-xl select-none"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      {/* Optional Per-Slide Caption Strip ABOVE the Image/GIF */}
      {currentCaption && (
        <div
          className="px-4 py-2.5 bg-white/[0.07] backdrop-blur-md border-b border-white/10"
          dir="rtl"
        >
          <AnimatePresence mode="wait">
            <motion.div
              key={`cap-${safeIndex}-${currentCaption}`}
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 4 }}
              transition={{ duration: 0.22, ease: 'easeOut' }}
              className="flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2 min-w-0 flex-1 text-right">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: accentHex, boxShadow: `0 0 8px ${accentHex}` }}
                />
                <p className="text-xs md:text-[13px] text-white/95 font-bold leading-relaxed whitespace-pre-wrap select-text">
                  {currentCaption}
                </p>
              </div>
              <span
                className="px-2 py-0.5 rounded-full text-[10px] font-black font-mono shrink-0 border"
                style={{
                  backgroundColor: `${accentHex}22`,
                  borderColor: `${accentHex}55`,
                  color: '#ffffff'
                }}
              >
                {safeIndex + 1} / {count}
              </span>
            </motion.div>
          </AnimatePresence>
        </div>
      )}

      {/* Slide Stage */}
      <div
        onClick={() => onOpenLightbox(media, safeIndex)}
        className="relative flex items-center justify-center min-h-[180px] bg-black/40 cursor-pointer overflow-hidden"
      >
        {/* Top badges: slide counter + pause indicator */}
        <div className="absolute top-3 left-3 z-20 flex items-center gap-1.5">
          {!currentCaption && (
            <span className="px-2.5 py-1 rounded-full bg-black/75 backdrop-blur-md border border-white/15 text-[11px] font-black text-white font-mono shadow-md">
              {safeIndex + 1} / {count}
            </span>
          )}
          {isPaused && (
            <span className="px-2 py-1 rounded-full bg-black/75 backdrop-blur-md border border-white/15 text-[10px] font-bold text-amber-300 flex items-center gap-1">
              <Pause size={10} />
              <span>متوقف مؤقتاً</span>
            </span>
          )}
        </div>

        {/* Expand button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenLightbox(media, safeIndex);
          }}
          className="absolute top-3 right-3 z-20 bg-black/75 hover:bg-black text-white p-2 rounded-xl border border-white/20 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer shadow-lg"
          title="عرض بالحجم الكامل"
        >
          <Maximize2 size={14} />
        </button>

        {!activeResolvedSrc ? (
          <div className="flex items-center justify-center gap-2 py-12 text-xs text-white/50">
            <Loader2 size={18} className="animate-spin text-purple-400" />
            <span>جاري التحميل...</span>
          </div>
        ) : (
          <AnimatePresence mode="wait">
            <motion.div
              key={`${safeIndex}-${activeResolvedSrc}`}
              initial={{ opacity: 0, x: 24, scale: 0.985 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: -24, scale: 0.985 }}
              transition={{ duration: 0.32, ease: 'easeInOut' }}
              className="w-full flex items-center justify-center"
            >
              <img
                src={activeResolvedSrc}
                alt={currentCaption || `شريحة ${safeIndex + 1}`}
                className={`w-full ${maxHeightClass} object-contain bg-black/40 mx-auto block`}
              />
            </motion.div>
          </AnimatePresence>
        )}

        {/* Prev / Next Controls */}
        <button
          type="button"
          onClick={goPrev}
          className="absolute right-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-black/70 hover:bg-black/90 text-white border border-white/20 flex items-center justify-center transition-all opacity-80 group-hover:opacity-100 hover:scale-105 cursor-pointer shadow-lg"
          title="الشريحة السابقة"
        >
          <ChevronRight size={18} />
        </button>
        <button
          type="button"
          onClick={goNext}
          className="absolute left-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-black/70 hover:bg-black/90 text-white border border-white/20 flex items-center justify-center transition-all opacity-80 group-hover:opacity-100 hover:scale-105 cursor-pointer shadow-lg"
          title="الشريحة التالية"
        >
          <ChevronLeft size={18} />
        </button>
      </div>

      {/* Subtle Per-Slide Progress Bar */}
      <div className="h-[2.5px] w-full bg-white/10 overflow-hidden">
        {!effectivePaused && activeResolvedSrc && (
          <motion.div
            key={`prog-${safeIndex}-${slideDurationMs}`}
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: slideDurationMs / 1000, ease: 'linear' }}
            className="h-full w-full origin-right"
            style={{
              backgroundColor: accentHex,
              boxShadow: `0 0 8px ${accentHex}99`
            }}
          />
        )}
      </div>

      {/* Dot Indicators */}
      <div className="px-4 py-2 bg-black/70 backdrop-blur-md border-t border-white/10 flex items-center justify-center gap-1.5">
        {media.map((_, idx) => {
          const active = idx === safeIndex;
          return (
            <button
              key={idx}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setCurrentIndex(idx);
              }}
              aria-label={`الانتقال إلى الشريحة ${idx + 1}`}
              className="h-2 rounded-full transition-all duration-300 cursor-pointer"
              style={{
                width: active ? 22 : 8,
                backgroundColor: active ? accentHex : 'rgba(255,255,255,0.28)'
              }}
            />
          );
        })}
      </div>
    </div>
  );
};

// ─── Main Component ───────────────────────────────────────────────────────────
export const GlobalAnnouncementBar: React.FC<GlobalAnnouncementBarProps> = ({
  userRole,
  userName = 'المانجر'
}) => {
  const { profile, user } = useAuth();
  const currentUserId = profile?.id || user?.id || profile?.email || profile?.name || userName || 'anon';
  const currentUserName = profile?.name || profile?.email || userName || 'مستخدم';

  const isAdmin = userRole === 'admin';
  const canManage = userRole === 'admin' || userRole === 'manager';

  const [announcements, setAnnouncements] = useState<GlobalAnnouncement[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // Per-announcement collapsed state
  const [collapsedMap, setCollapsedMap] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem('global_announcements_collapsed_map');
      if (saved) return JSON.parse(saved);
      const legacy = localStorage.getItem('global_announcement_collapsed');
      if (legacy === 'true') return { __global__: true };
    } catch {}
    return {};
  });

  // Per-announcement poll / QA interactive states
  const [showResultsMap, setShowResultsMap] = useState<Record<string, boolean>>({});
  const [votingId, setVotingId] = useState<string | null>(null);
  const [votersModalAnnId, setVotersModalAnnId] = useState<string | null>(null);

  const [suggestionInputMap, setSuggestionInputMap] = useState<Record<string, string>>({});
  const [anonMap, setAnonMap] = useState<Record<string, boolean>>({});
  const [submittingSugId, setSubmittingSugId] = useState<string | null>(null);
  const [suggestionsModalAnnId, setSuggestionsModalAnnId] = useState<string | null>(null);
  const [loadedSuggestions, setLoadedSuggestions] = useState<SuggestionEntry[]>([]);
  const [isLoadingSuggestions, setIsLoadingSuggestions] = useState<boolean>(false);

  // Admin-only Views Counter state (ONLY populated when userRole === 'admin')
  const [viewsMap, setViewsMap] = useState<Record<string, AnnouncementViewEntry[]>>({});
  const [viewersModalAnnId, setViewersModalAnnId] = useState<string | null>(null);
  const recordedViewsRef = useRef<Set<string>>(new Set());

  // Full-Screen Lightbox state
  const [lightboxState, setLightboxState] = useState<{
    media: AnnouncementMediaItem[];
    index: number;
  } | null>(null);
  const [, setLightboxAssetTick] = useState<number>(0);

  // Ensure Lightbox slides also use the unified single-fetch Blob URL cache (0 repeated egress)
  useEffect(() => {
    if (!lightboxState || lightboxState.media.length === 0) return;
    const activeItem = lightboxState.media[lightboxState.index] || lightboxState.media[0];
    if (!activeItem?.url || mediaAssetResolved.has(activeItem.url)) return;
    let cancelled = false;
    loadMediaAssetOnce(activeItem.url).then(() => {
      if (!cancelled) setLightboxAssetTick(t => t + 1);
    });
    return () => {
      cancelled = true;
    };
  }, [lightboxState]);

  // Add / Edit Modal state
  const [isEditing, setIsEditing] = useState<boolean>(false);
  const [editingAnnId, setEditingAnnId] = useState<string | null>(null); // null = creating new
  const [announcementKind, setAnnouncementKind] = useState<'text' | 'poll' | 'qa'>('text');
  const [formColor, setFormColor] = useState<AnnouncementColor>('purple');
  const [formTitle, setFormTitle] = useState<string>('📢 إشعار عام لجميع الأقسام');
  const [formMessage, setFormMessage] = useState<string>('');
  const [formMedia, setFormMedia] = useState<AnnouncementMediaItem[]>([]);
  const [newMediaUrl, setNewMediaUrl] = useState<string>('');
  const [newMediaCaption, setNewMediaCaption] = useState<string>('');
  const [formSlideInterval, setFormSlideInterval] = useState<number>(5);
  const [formGifLoops, setFormGifLoops] = useState<1 | 2 | 3>(2);
  const [isUploadingMedia, setIsUploadingMedia] = useState<boolean>(false);

  // Poll Form
  const [pollTitle, setPollTitle] = useState<string>('🗳️ استطلاع رأي الفريق');
  const [pollQuestion, setPollQuestion] = useState<string>('');
  const [pollOptions, setPollOptions] = useState<{ id: string; text: string }[]>([
    { id: 'opt_1', text: 'موافق تماماً' },
    { id: 'opt_2', text: 'أقترح تعديلاً' },
    { id: 'opt_3', text: 'غير موافق' }
  ]);

  // QA Form
  const [qaTitle, setQaTitle] = useState<string>('💡 سؤال ومقترحات الفريق');
  const [qaQuestion, setQaQuestion] = useState<string>('');
  const [isSaving, setIsSaving] = useState<boolean>(false);

  const loadAnnouncements = useCallback(async () => {
    try {
      const list = await getGlobalAnnouncements();
      setAnnouncements(list);

      // Admin-only: fetch view counts & viewer lists
      if (isAdmin && list.length > 0) {
        const ids = list.map(a => a.id);
        const vMap = await getAnnouncementViewsMap(ids);
        setViewsMap(vMap);
      }
    } catch (err) {
      console.warn('Failed to load global announcements:', err);
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  // Initial load + Realtime subscriptions
  useEffect(() => {
    loadAnnouncements();

    const channel = supabase
      .channel('global_announcements_channel')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'page_announcements',
          filter: 'page_key=eq.__global__'
        },
        () => {
          loadAnnouncements();
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'broadcast_suggestions'
        },
        () => {
          loadAnnouncements();
          if (suggestionsModalAnnId) {
            fetchBroadcastSuggestions(suggestionsModalAnnId).then(setLoadedSuggestions);
          }
        }
      )
      .on('broadcast', { event: 'poll_update' }, () => {
        loadAnnouncements();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [loadAnnouncements, suggestionsModalAnnId]);

  // Record unique view ONCE per session for every expanded announcement
  useEffect(() => {
    if (loading || !currentUserId || currentUserId === 'anon' || announcements.length === 0) return;

    announcements.forEach(ann => {
      const isItemCollapsed = !!collapsedMap[ann.id];
      if (!isItemCollapsed && !recordedViewsRef.current.has(ann.id)) {
        recordedViewsRef.current.add(ann.id);
        recordAnnouncementView(ann.id, currentUserId, currentUserName).then(() => {
          if (isAdmin) {
            getAnnouncementViewsMap(announcements.map(a => a.id)).then(setViewsMap);
          }
        });
      }
    });
  }, [announcements, collapsedMap, currentUserId, currentUserName, isAdmin, loading]);

  // ─── Media Upload & Management ──────────────────────────────────────────────
  const handleMediaFilesUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsUploadingMedia(true);
    const uploaded: AnnouncementMediaItem[] = [];
    let failedCount = 0;

    for (const file of Array.from(files)) {
      const res = await uploadAnnouncementMedia(file);
      if (res.url) {
        uploaded.push({ url: res.url });
      } else {
        failedCount++;
        toast.error(res.error || `فشل رفع الملف: ${file.name}`);
      }
    }

    setIsUploadingMedia(false);
    e.target.value = '';

    if (uploaded.length > 0) {
      setFormMedia(prev => [...prev, ...uploaded]);
      toast.success(
        uploaded.length === 1
          ? 'تم رفع الصورة / GIF بنجاح إلى التخزين السحابي! 🖼️'
          : `تم رفع ${uploaded.length} صور / GIF بنجاح! 🖼️`
      );
    } else if (failedCount === 0) {
      toast.error('لم يتم رفع أي ملف');
    }
  };

  const handleAddMediaUrl = () => {
    const cleanUrl = newMediaUrl.trim();
    if (!cleanUrl) {
      toast.error('يرجى إدخال رابط الصورة أو الـ GIF أولاً');
      return;
    }
    setFormMedia(prev => [
      ...prev,
      {
        url: cleanUrl,
        caption: newMediaCaption.trim() || undefined
      }
    ]);
    setNewMediaUrl('');
    setNewMediaCaption('');
    toast.success('تمت إضافة الوسائط إلى الإعلان');
  };

  const handleRemoveMediaItem = (index: number) => {
    setFormMedia(prev => prev.filter((_, idx) => idx !== index));
  };

  const handleMoveMediaItem = (index: number, direction: -1 | 1) => {
    setFormMedia(prev => {
      const target = index + direction;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const temp = copy[index];
      copy[index] = copy[target];
      copy[target] = temp;
      return copy;
    });
  };

  const handleUpdateMediaCaption = (index: number, caption: string) => {
    setFormMedia(prev =>
      prev.map((item, idx) => (idx === index ? { ...item, caption } : item))
    );
  };

  // ─── Open Add / Edit Modal ──────────────────────────────────────────────────
  const handleOpenCreateNew = () => {
    setEditingAnnId(null);
    setAnnouncementKind('text');
    setFormColor('purple');
    setFormTitle('📢 إشعار عام لجميع الأقسام');
    setFormMessage('');
    setFormMedia([]);
    setNewMediaUrl('');
    setNewMediaCaption('');
    setFormSlideInterval(5);
    setFormGifLoops(2);
    setPollTitle('🗳️ استطلاع رأي الفريق');
    setPollQuestion('');
    setPollOptions([
      { id: 'opt_1', text: 'موافق تماماً' },
      { id: 'opt_2', text: 'أقترح تعديلاً' },
      { id: 'opt_3', text: 'غير موافق' }
    ]);
    setQaTitle('💡 سؤال ومقترحات الفريق');
    setQaQuestion('');
    setIsEditing(true);
  };

  const handleOpenEdit = (ann: GlobalAnnouncement) => {
    setEditingAnnId(ann.id);
    setFormColor(ann.color || 'purple');
    const existingMedia: AnnouncementMediaItem[] =
      ann.media && ann.media.length > 0
        ? ann.media.map(m => ({ url: m.url, caption: m.caption }))
        : ann.imageUrl
          ? [{ url: ann.imageUrl }]
          : [];
    setFormMedia(existingMedia);
    setNewMediaUrl('');
    setNewMediaCaption('');
    setFormSlideInterval(ann.slideIntervalSec || 5);
    setFormGifLoops(
      ann.gifLoopsPerSlide === 1 || ann.gifLoopsPerSlide === 2 || ann.gifLoopsPerSlide === 3
        ? ann.gifLoopsPerSlide
        : 2
    );

    if (ann.is_qa && ann.qa_data) {
      setAnnouncementKind('qa');
      setQaTitle(ann.title || '💡 سؤال ومقترحات الفريق');
      setQaQuestion(ann.qa_data.question || ann.message || '');
    } else if (ann.is_poll && ann.poll_data) {
      setAnnouncementKind('poll');
      setPollTitle(ann.title || '🗳️ استطلاع رأي الفريق');
      setPollQuestion(ann.poll_data.question || ann.message || '');
      if (ann.poll_data.options && ann.poll_data.options.length >= 2) {
        setPollOptions(ann.poll_data.options.map(o => ({ id: o.id, text: o.text })));
      } else {
        setPollOptions([
          { id: 'opt_1', text: 'موافق تماماً' },
          { id: 'opt_2', text: 'أقترح تعديلاً' },
          { id: 'opt_3', text: 'غير موافق' }
        ]);
      }
    } else {
      setAnnouncementKind('text');
      setFormTitle(ann.title || '📢 إشعار عام لجميع الأقسام');
      setFormMessage(ann.message || '');
    }
    setIsEditing(true);
  };

  const handleAddPollOption = () => {
    if (pollOptions.length >= 8) {
      toast.error('أقصى حد لخيارات التصويت هو 8 خيارات');
      return;
    }
    const newId = `opt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setPollOptions(prev => [...prev, { id: newId, text: '' }]);
  };

  const handleRemovePollOption = (idToRemove: string) => {
    if (pollOptions.length <= 2) {
      toast.error('يجب أن يحتوي التصويت على خيارين على الأقل');
      return;
    }
    setPollOptions(prev => prev.filter(o => o.id !== idToRemove));
  };

  const handleUpdatePollOption = (id: string, text: string) => {
    setPollOptions(prev => prev.map(o => (o.id === id ? { ...o, text } : o)));
  };

  // ─── Save (Create or Update single item in array) ───────────────────────────
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();

    const cleanMedia: AnnouncementMediaItem[] = formMedia
      .filter(m => m.url && m.url.trim())
      .map(m => ({
        url: m.url.trim(),
        caption: m.caption?.trim() || undefined
      }));

    const existingItem = editingAnnId
      ? announcements.find(a => a.id === editingAnnId)
      : undefined;

    const targetId =
      editingAnnId || `ann_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

    const safeInterval = Math.max(2, Math.min(30, Number(formSlideInterval) || 5));
    const now = new Date().toISOString();

    let nextItem: GlobalAnnouncement;

    if (announcementKind === 'text') {
      if (!formMessage.trim() && cleanMedia.length === 0) {
        toast.error('يرجى كتابة نص الإشعار العام أو إرفاق صورة أولاً');
        return;
      }
      nextItem = {
        id: targetId,
        title: formTitle.trim() || '📢 إشعار عام لجميع الأقسام',
        message: formMessage.trim(),
        imageUrl: cleanMedia[0]?.url,
        media: cleanMedia,
        slideIntervalSec: safeInterval,
        gifLoopsPerSlide: formGifLoops,
        color: formColor,
        is_active: true,
        is_poll: false,
        is_qa: false,
        updated_by: currentUserName,
        updated_at: now,
        created_at: existingItem?.created_at || now
      };
    } else if (announcementKind === 'qa') {
      if (!qaQuestion.trim()) {
        toast.error('يرجى كتابة السؤال أو موضوع الاقتراحات أولاً');
        return;
      }
      const existingSuggestions =
        (existingItem?.is_qa && existingItem.qa_data?.suggestions) || [];
      const qaDataToSave: QaData = {
        question: qaQuestion.trim(),
        totalResponses: existingItem?.qa_data?.totalResponses ?? existingSuggestions.length,
        suggestions: existingSuggestions,
        createdAt: existingItem?.qa_data?.createdAt || now
      };
      nextItem = {
        id: targetId,
        title: qaTitle.trim() || '💡 سؤال ومقترحات الفريق',
        message: qaQuestion.trim(),
        imageUrl: cleanMedia[0]?.url,
        media: cleanMedia,
        slideIntervalSec: safeInterval,
        gifLoopsPerSlide: formGifLoops,
        color: formColor,
        is_active: true,
        is_poll: false,
        is_qa: true,
        qa_data: qaDataToSave,
        updated_by: currentUserName,
        updated_at: now,
        created_at: existingItem?.created_at || now
      };
    } else {
      if (!pollQuestion.trim()) {
        toast.error('يرجى كتابة سؤال أو موضوع استطلاع الرأي أولاً');
        return;
      }
      const validOptions = pollOptions
        .map(o => ({ ...o, text: o.text.trim() }))
        .filter(o => o.text.length > 0);
      if (validOptions.length < 2) {
        toast.error('يجب إدخال نص لخيارين على الأقل للتصويت');
        return;
      }

      const existingVoters =
        (existingItem?.is_poll && existingItem.poll_data?.voters) || {};
      const initialOptions: PollOption[] = validOptions.map(vo => {
        const votes = Object.values(existingVoters).filter(
          (v: any) => v && v.optionId === vo.id
        ).length;
        return { id: vo.id, text: vo.text, votes };
      });
      const totalVotes =
        Object.keys(existingVoters).length > 0
          ? Object.keys(existingVoters).length
          : initialOptions.reduce((acc, o) => acc + o.votes, 0);

      const pollDataToSave: PollData = {
        question: pollQuestion.trim(),
        options: initialOptions,
        voters: existingVoters,
        totalVotes,
        createdAt: existingItem?.poll_data?.createdAt || now
      };

      nextItem = {
        id: targetId,
        title: pollTitle.trim() || '🗳️ استطلاع رأي الفريق',
        message: pollQuestion.trim(),
        imageUrl: cleanMedia[0]?.url,
        media: cleanMedia,
        slideIntervalSec: safeInterval,
        gifLoopsPerSlide: formGifLoops,
        color: formColor,
        is_active: true,
        is_poll: true,
        poll_data: pollDataToSave,
        is_qa: false,
        updated_by: currentUserName,
        updated_at: now,
        created_at: existingItem?.created_at || now
      };
    }

    const nextList = editingAnnId
      ? announcements.map(a => (a.id === editingAnnId ? nextItem : a))
      : [nextItem, ...announcements];

    setIsSaving(true);
    const res = await saveGlobalAnnouncements(nextList, currentUserName);
    setIsSaving(false);

    if (res.success) {
      setAnnouncements(nextList);
      setIsEditing(false);
      setEditingAnnId(null);
      setCollapsedMap(prev => {
        const updated = { ...prev, [targetId]: false };
        try {
          localStorage.setItem('global_announcements_collapsed_map', JSON.stringify(updated));
        } catch {}
        return updated;
      });
      toast.success(
        editingAnnId
          ? '✅ تم تحديث الإعلان الشامل بنجاح!'
          : '🌐 تم نشر الإعلان الشامل الجديد لجميع الصفحات بنجاح!'
      );
    } else {
      toast.error(res.error || 'حدث خطأ أثناء الحفظ');
    }
  };

  // ─── Delete single announcement ─────────────────────────────────────────────
  const handleDeleteOne = async (annId: string) => {
    if (!window.confirm('هل أنت متأكد من حذف هذا الإعلان من جميع الصفحات؟')) return;

    const remaining = announcements.filter(a => a.id !== annId);
    if (remaining.length === 0) {
      const ok = await deleteGlobalAnnouncement();
      if (ok) {
        setAnnouncements([]);
        setIsEditing(false);
        setEditingAnnId(null);
        toast.success('🗑️ تم الحذف بنجاح');
      } else {
        toast.error('حدث خطأ أثناء الحذف');
      }
    } else {
      const res = await saveGlobalAnnouncements(remaining, currentUserName);
      if (res.success) {
        setAnnouncements(remaining);
        setIsEditing(false);
        setEditingAnnId(null);
        toast.success('🗑️ تم حذف الإعلان بنجاح');
      } else {
        toast.error(res.error || 'حدث خطأ أثناء الحذف');
      }
    }
  };

  // ─── Suggestions (Q&A) Handlers ─────────────────────────────────────────────
  const handleSubmitSuggestion = async (e: React.FormEvent, annId: string) => {
    e.preventDefault();
    const clean = (suggestionInputMap[annId] || '').trim();
    if (!clean) {
      toast.error('يرجى كتابة إجابتك أو اقتراحك أولاً');
      return;
    }

    setSubmittingSugId(annId);
    const isAnon = !!anonMap[annId];
    const senderId = isAnon ? `anon_${Date.now()}` : currentUserId;
    const senderName = isAnon ? 'مجهول 🕵️' : currentUserName;
    const res = await submitBroadcastSuggestion(clean, senderId, senderName, annId);
    setSubmittingSugId(null);

    if (res.success) {
      setSuggestionInputMap(prev => ({ ...prev, [annId]: '' }));
      toast.success('🎉 تم إرسال اقتراحك للإدارة وحفظه في Supabase بنجاح!');
      loadAnnouncements();
    } else {
      toast.error(res.error || 'حدث خطأ أثناء إرسال الاقتراح');
    }
  };

  const handleOpenSuggestionsModal = async (annId: string) => {
    if (!isAdmin) return;
    setSuggestionsModalAnnId(annId);
    setIsLoadingSuggestions(true);
    const list = await fetchBroadcastSuggestions(annId);
    setLoadedSuggestions(list);
    setIsLoadingSuggestions(false);
  };

  const handleDeleteSuggestionItem = async (sugId: string) => {
    if (!isAdmin || !suggestionsModalAnnId) return;
    const ok = await deleteBroadcastSuggestion(sugId, suggestionsModalAnnId);
    if (ok) {
      setLoadedSuggestions(prev => prev.filter(s => s.id !== sugId));
      loadAnnouncements();
      toast.success('تم حذف الاقتراح');
    }
  };

  // ─── Poll Handlers ──────────────────────────────────────────────────────────
  const getUserVoteForAnn = (ann: GlobalAnnouncement) => {
    if (!ann.is_poll || !ann.poll_data?.voters) return null;
    const voters = ann.poll_data.voters;
    const cleanId = String(currentUserId).trim().toLowerCase();
    const cleanEmail = profile?.email ? String(profile.email).trim().toLowerCase() : '';
    const cleanName = profile?.name ? String(profile.name).trim().toLowerCase() : '';

    if (voters[cleanId]) return voters[cleanId];
    if (cleanEmail && voters[cleanEmail]) return voters[cleanEmail];
    if (cleanName && voters[cleanName]) return voters[cleanName];

    const foundEntry = Object.entries(voters).find(([k, v]) => {
      const kLow = k.toLowerCase();
      return (
        kLow === cleanId ||
        (cleanEmail && kLow === cleanEmail) ||
        (cleanName && kLow === cleanName) ||
        (v.voterName && cleanName && v.voterName.toLowerCase() === cleanName)
      );
    });

    return foundEntry ? foundEntry[1] : null;
  };

  const handleCastVote = async (ann: GlobalAnnouncement, optionId: string) => {
    if (votingId) return;
    if (!ann.is_poll || !ann.poll_data) return;

    if (getUserVoteForAnn(ann)) {
      toast.error('لقد قمت بالتصويت بالفعل مسبقاً! كل عضو له صوت واحد فقط.');
      return;
    }

    setVotingId(ann.id);
    const res = await castPollVote(optionId, currentUserId, currentUserName, ann.id);
    setVotingId(null);

    if (res.success && res.pollData) {
      setAnnouncements(prev =>
        prev.map(a => (a.id === ann.id ? { ...a, poll_data: res.pollData } : a))
      );
      setShowResultsMap(prev => ({ ...prev, [ann.id]: true }));
      toast.success('🎉 شكراً لتصويتك! تم تسجيل صوتك بنجاح.');

      try {
        const ch = supabase.channel('global_announcements_channel');
        ch.send({ type: 'broadcast', event: 'poll_update', payload: {} });
      } catch {}
    } else {
      toast.error(res.error || 'حدث خطأ أثناء إرسال صوتك');
    }
  };

  const handleResetVotes = async (annId: string) => {
    if (!window.confirm('هل أنت متأكد من تصفير نتائج التصويت بالكامل لجميع الأعضاء؟ سيتمكن الجميع من التصويت مجدداً.')) return;

    const res = await resetPollVotes(currentUserName, annId);
    if (res.success) {
      await loadAnnouncements();
      setShowResultsMap(prev => ({ ...prev, [annId]: false }));
      toast.success('🔄 تم تصفير نتائج التصويت بنجاح!');
    } else {
      toast.error(res.error || 'حدث خطأ أثناء تصفير التصويت');
    }
  };

  // ─── Collapse Toggle ────────────────────────────────────────────────────────
  const toggleCollapse = (annId: string) => {
    setCollapsedMap(prev => {
      const next = { ...prev, [annId]: !prev[annId] };
      try {
        localStorage.setItem('global_announcements_collapsed_map', JSON.stringify(next));
        if (annId === '__global__') {
          localStorage.setItem('global_announcement_collapsed', String(next[annId]));
        }
      } catch {}
      return next;
    });
  };

  // ─── Open Admin Viewers Modal ───────────────────────────────────────────────
  const handleOpenViewersModal = async (annId: string) => {
    if (!isAdmin) return;
    setViewersModalAnnId(annId);
    const fresh = await getAnnouncementViewsMap([annId]);
    setViewsMap(prev => ({ ...prev, [annId]: fresh[annId] || [] }));
  };

  if (loading) return null;

  // Empty state (no global announcements)
  if (announcements.length === 0) {
    if (!canManage) return null;

    return (
      <div className="mb-4" dir="rtl">
        <button
          onClick={handleOpenCreateNew}
          className="w-full py-2.5 px-4 rounded-2xl bg-gradient-to-r from-purple-500/[0.04] via-blue-500/[0.04] to-purple-500/[0.04] hover:from-purple-500/[0.1] hover:to-blue-500/[0.1] border border-dashed border-purple-500/20 hover:border-purple-500/50 flex items-center justify-between text-xs text-muted hover:text-purple-300 transition-all group shadow-sm cursor-pointer"
        >
          <div className="flex items-center gap-2.5">
            <div className="w-6 h-6 rounded-lg bg-purple-500/10 flex items-center justify-center text-purple-400 group-hover:scale-110 transition-transform">
              <Globe2 size={14} />
            </div>
            <span>
              <strong className="text-white font-bold">إشعار عام أو استطلاع رأي للنظام:</strong> كتابة تنبيه أو إطلاق تصويت يظهر في كل الصفحات
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-purple-400 group-hover:translate-x-[-2px] transition-transform">
            <Plus size={14} />
            <span>+ إعلان شامل جديد</span>
          </div>
        </button>

        {isEditing && renderEditModal()}
      </div>
    );
  }

  return (
    <div className="mb-6 space-y-3" dir="rtl">
      {/* Admin/Manager top action bar to add more global announcements */}
      {canManage && (
        <div className="flex items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2 text-[11px] text-white/60 font-bold">
            <Globe2 size={13} className="text-purple-400" />
            <span>الإعلانات الشاملة النشطة ({announcements.length})</span>
          </div>
          <button
            type="button"
            onClick={handleOpenCreateNew}
            className="px-3 py-1.5 rounded-xl bg-purple-500/15 hover:bg-purple-500/25 border border-purple-500/35 hover:border-purple-400/60 text-purple-200 hover:text-white text-[11px] font-black transition-all flex items-center gap-1.5 cursor-pointer shadow-sm"
          >
            <Plus size={13} />
            <span>+ إعلان شامل جديد</span>
          </button>
        </div>
      )}

      {/* Render every active global announcement */}
      {announcements.map((ann) => {
        const activeColor =
          ann.color && COLOR_CONFIGS[ann.color] ? COLOR_CONFIGS[ann.color] : COLOR_CONFIGS.purple;
        const isPollMode = ann.is_poll === true && !!ann.poll_data;
        const isQaMode = ann.is_qa === true && !!ann.qa_data;
        const isItemCollapsed = !!collapsedMap[ann.id];
        const userVote = getUserVoteForAnn(ann);
        const hasVoted = !!userVote;
        const showResultsOverride = !!showResultsMap[ann.id];
        const annMedia: AnnouncementMediaItem[] =
          ann.media && ann.media.length > 0
            ? ann.media
            : ann.imageUrl
              ? [{ url: ann.imageUrl }]
              : [];
        const annViews = isAdmin ? (viewsMap[ann.id] || []) : [];

        return (
          <motion.div
            key={ann.id}
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            className={`relative overflow-hidden rounded-2xl border backdrop-blur-2xl transition-all ${activeColor.bg} ${activeColor.border} ${activeColor.glow}`}
          >
            {/* Glow Accent Line */}
            <div
              className="h-[2px] w-full opacity-80"
              style={{
                background: `linear-gradient(90deg, transparent 0%, ${activeColor.accentHex} 50%, transparent 100%)`
              }}
            />

            {/* Header Bar */}
            <div className="px-5 py-3 flex items-center justify-between gap-3 border-b border-white/[0.06]">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="p-2 rounded-xl bg-white/10 border border-white/15 shadow-sm shrink-0"
                  style={{ boxShadow: `0 0 15px ${activeColor.accentHex}40` }}
                >
                  {isQaMode ? (
                    <Lightbulb size={18} style={{ color: activeColor.accentHex }} />
                  ) : isPollMode ? (
                    <Vote size={18} style={{ color: activeColor.accentHex }} />
                  ) : (
                    activeColor.icon
                  )}
                </div>

                <div className="flex items-center gap-2 flex-wrap min-w-0">
                  <span className={`text-xs md:text-sm font-black tracking-wide ${activeColor.titleColor} flex items-center gap-1.5`}>
                    <span>
                      {ann.title ||
                        (isQaMode
                          ? '💡 سؤال ومقترحات الفريق'
                          : isPollMode
                            ? '🗳️ تصويت عام'
                            : '📢 إشعار عام')}
                    </span>
                  </span>

                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${activeColor.badge}`}>
                    {isQaMode ? 'سؤال ومقترحات 💡' : isPollMode ? 'استطلاع رأي مباشر 🗳️' : activeColor.label}
                  </span>

                  {/* Admin-Only Views Counter Pill */}
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => handleOpenViewersModal(ann.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/35 text-sky-200 transition-colors cursor-pointer"
                      title="عرض قائمة الأعضاء الذين شاهدوا هذا الإعلان (للأدمن فقط)"
                    >
                      <Eye size={11} className="text-sky-300" />
                      <span>{annViews.length} شاهدوه</span>
                    </button>
                  )}

                  {/* Suggestions count badge for Q&A (Admin only) */}
                  {isQaMode && isAdmin && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 border border-amber-500/30 text-amber-200">
                      <MessageSquare size={11} className="text-amber-300" />
                      <span>{ann.qa_data?.totalResponses || ann.qa_data?.suggestions?.length || 0} اقتراح</span>
                    </span>
                  )}

                  {/* Total votes badge for polls */}
                  {isPollMode && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-white/10 border border-white/15 text-white/90">
                      <Users size={11} className="text-purple-300" />
                      <span>{ann.poll_data?.totalVotes || 0} صوت</span>
                    </span>
                  )}

                  {/* User Voted Badge */}
                  {isPollMode && hasVoted && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 border border-emerald-500/40 text-emerald-200">
                      <Check size={11} />
                      <span>تم تسجيل صوتك</span>
                    </span>
                  )}

                  {/* Universal Live Pulse Indicator */}
                  <span className="hidden lg:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold bg-white/5 border border-white/10 text-white/70">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                    <span>شامل كل الصفحات</span>
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {canManage && (
                  <div className="flex items-center gap-1.5 pl-2 border-l border-white/10">
                    {isPollMode && (
                      <>
                        <button
                          onClick={() => setVotersModalAnnId(ann.id)}
                          className="p-1.5 px-2.5 rounded-lg bg-white/5 hover:bg-white/15 border border-white/10 hover:border-white/20 text-muted hover:text-white transition-all text-xs flex items-center gap-1 cursor-pointer"
                          title="عرض تفاصيل وأسماء المصوتين"
                        >
                          <Users size={13} />
                          <span className="hidden md:inline text-[11px] font-bold">المصوتين</span>
                        </button>
                        <button
                          onClick={() => handleResetVotes(ann.id)}
                          className="p-1.5 px-2.5 rounded-lg bg-amber-500/10 hover:bg-amber-500/25 border border-amber-500/20 hover:border-amber-500/40 text-amber-300 transition-all text-xs flex items-center gap-1 cursor-pointer"
                          title="تصفير نتائج التصويت"
                        >
                          <RotateCcw size={13} />
                          <span className="hidden md:inline text-[11px] font-bold">تصفير</span>
                        </button>
                      </>
                    )}
                    {isQaMode && isAdmin && (
                      <button
                        onClick={() => handleOpenSuggestionsModal(ann.id)}
                        className="p-1.5 px-2.5 rounded-lg bg-amber-500/10 hover:bg-amber-500/25 border border-amber-500/20 hover:border-amber-500/40 text-amber-300 transition-all text-xs flex items-center gap-1 cursor-pointer"
                        title="عرض وإدارة الاقتراحات والإجابات"
                      >
                        <MessageSquare size={13} />
                        <span className="hidden md:inline text-[11px] font-bold">
                          الاقتراحات ({ann.qa_data?.totalResponses || ann.qa_data?.suggestions?.length || 0})
                        </span>
                      </button>
                    )}
                    <button
                      onClick={() => handleOpenEdit(ann)}
                      className="p-1.5 px-2.5 rounded-lg bg-white/5 hover:bg-white/15 border border-white/10 hover:border-white/20 text-muted hover:text-white transition-all text-xs flex items-center gap-1 cursor-pointer"
                      title="تعديل الإشعار العام"
                    >
                      <Edit3 size={13} />
                      <span className="hidden sm:inline text-[11px] font-bold">تعديل</span>
                    </button>
                    <button
                      onClick={() => handleDeleteOne(ann.id)}
                      className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/25 border border-rose-500/20 hover:border-rose-500/40 text-rose-400 transition-all text-xs flex items-center gap-1 cursor-pointer"
                      title="حذف الإشعار العام"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                )}

                {/* Collapse / Expand */}
                <button
                  onClick={() => toggleCollapse(ann.id)}
                  className="p-1.5 px-2.5 rounded-lg bg-white/5 hover:bg-white/15 text-muted hover:text-white transition-colors flex items-center gap-1 text-xs cursor-pointer"
                  title={isItemCollapsed ? 'عرض تفاصيل الإشعار' : 'طي الإشعار'}
                >
                  {isItemCollapsed ? (
                    <>
                      <span className="text-[11px] font-medium hidden sm:inline">عرض</span>
                      <ChevronDown size={14} />
                    </>
                  ) : (
                    <>
                      <span className="text-[11px] font-medium hidden sm:inline">طي</span>
                      <ChevronUp size={14} />
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Expanded Content */}
            <AnimatePresence>
              {!isItemCollapsed && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className={!isPollMode && !isQaMode && annMedia.length > 0 ? 'px-4 py-3' : 'px-6 py-4'}
                >
                  {/* CASE 1: Standard Text Announcement */}
                  {!isPollMode && !isQaMode && (
                    annMedia.length > 0 ? (
                      <AnnouncementMediaCarousel
                        media={annMedia}
                        slideIntervalSec={ann.slideIntervalSec}
                        gifLoopsPerSlide={ann.gifLoopsPerSlide}
                        accentHex={activeColor.accentHex}
                        isLightboxOpen={!!lightboxState}
                        horizontal
                        mainMessage={ann.message}
                        onOpenLightbox={(m, i) => setLightboxState({ media: m, index: i })}
                      />
                    ) : (
                      <div className="text-sm md:text-[15px] font-medium text-white/95 leading-relaxed whitespace-pre-wrap select-text">
                        {ann.message}
                      </div>
                    )
                  )}

                  {/* CASE 2: Interactive Poll */}
                  {isPollMode && ann.poll_data && (
                    <div className="space-y-4">
                      <div className="text-sm md:text-base font-black text-white leading-relaxed flex items-start gap-2">
                        <span className="text-lg">❓</span>
                        <span className="flex-1">{ann.poll_data.question}</span>
                      </div>

                      {annMedia.length > 0 && (
                        <AnnouncementMediaCarousel
                          media={annMedia}
                          slideIntervalSec={ann.slideIntervalSec}
                          gifLoopsPerSlide={ann.gifLoopsPerSlide}
                          accentHex={activeColor.accentHex}
                          isLightboxOpen={!!lightboxState}
                          onOpenLightbox={(m, i) => setLightboxState({ media: m, index: i })}
                        />
                      )}

                      {!hasVoted && !showResultsOverride ? (
                        <div className="space-y-2.5 my-3">
                          <div className="flex items-center justify-between text-xs text-white/60 mb-1">
                            <span className="font-bold">اختر إجابتك للتصويت (صوت واحد لكل عضو):</span>
                            <button
                              type="button"
                              onClick={() => setShowResultsMap(prev => ({ ...prev, [ann.id]: true }))}
                              className="text-white/80 hover:text-white hover:underline text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
                            >
                              <BarChart2 size={13} className="text-purple-400" />
                              <span>عرض النتائج دون تصويت</span>
                            </button>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {ann.poll_data.options.map((option, idx) => (
                              <button
                                key={option.id}
                                disabled={votingId === ann.id}
                                onClick={() => handleCastVote(ann, option.id)}
                                className="p-3.5 rounded-2xl bg-white/[0.04] hover:bg-white/[0.12] border border-white/10 hover:border-white/30 text-right flex items-center justify-between gap-3 transition-all duration-200 cursor-pointer group shadow-sm hover:scale-[1.01] active:scale-[0.99] disabled:opacity-50"
                              >
                                <div className="flex items-center gap-3 min-w-0">
                                  <span className="w-7 h-7 rounded-xl bg-white/10 group-hover:bg-white/20 text-white font-black text-xs flex items-center justify-center shrink-0 border border-white/15">
                                    {idx + 1}
                                  </span>
                                  <span className="text-sm font-bold text-white truncate">
                                    {option.text}
                                  </span>
                                </div>
                                <div className="text-xs text-muted/70 group-hover:text-white flex items-center gap-1.5 shrink-0">
                                  <span className="text-[10px] font-bold hidden md:inline">صوّت</span>
                                  <div className="w-5 h-5 rounded-full border border-white/30 group-hover:border-white flex items-center justify-center group-hover:bg-white/10">
                                    <div className="w-2.5 h-2.5 rounded-full bg-white opacity-0 group-hover:opacity-100 transition-opacity" />
                                  </div>
                                </div>
                              </button>
                            ))}
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-3 my-3">
                          <div className="flex items-center justify-between text-xs text-white/70 mb-1">
                            <span className="font-bold flex items-center gap-1.5 text-white/90">
                              <BarChart2 size={14} style={{ color: activeColor.accentHex }} />
                              <span>النتائج الحية لتصويت الفريق:</span>
                            </span>
                            {!hasVoted && (
                              <button
                                type="button"
                                onClick={() => setShowResultsMap(prev => ({ ...prev, [ann.id]: false }))}
                                className="text-white/80 hover:text-white hover:underline text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
                              >
                                <Vote size={13} className="text-emerald-400" />
                                <span>الرجوع وخوض التصويت 🗳️</span>
                              </button>
                            )}
                          </div>

                          <div className="space-y-2.5">
                            {ann.poll_data.options.map((option) => {
                              const total = ann.poll_data!.totalVotes || 0;
                              const percentage = total > 0 ? Math.round((option.votes / total) * 100) : 0;
                              const isMyChoice = userVote?.optionId === option.id;

                              return (
                                <div
                                  key={option.id}
                                  className={`p-3.5 rounded-2xl border transition-all ${
                                    isMyChoice
                                      ? 'bg-white/[0.08] border-white/30 shadow-md'
                                      : 'bg-white/[0.02] border-white/10'
                                  }`}
                                  style={
                                    isMyChoice
                                      ? { boxShadow: `0 0 0 1px ${activeColor.accentHex}80` }
                                      : undefined
                                  }
                                >
                                  <div className="flex items-center justify-between gap-2 mb-2">
                                    <div className="flex items-center gap-2 flex-wrap">
                                      <span className="text-sm font-bold text-white">{option.text}</span>
                                      {isMyChoice && (
                                        <span
                                          className="px-2 py-0.5 rounded-md text-[10px] font-black border flex items-center gap-1 shadow-sm"
                                          style={{
                                            backgroundColor: `${activeColor.accentHex}30`,
                                            color: '#ffffff',
                                            borderColor: `${activeColor.accentHex}60`
                                          }}
                                        >
                                          <Check size={11} />
                                          <span>اختيارك ✓</span>
                                        </span>
                                      )}
                                    </div>
                                    <div className="flex items-center gap-2 text-xs font-black text-white shrink-0">
                                      <span className="text-sm font-black" style={{ color: activeColor.accentHex }}>
                                        {percentage}%
                                      </span>
                                      <span className="text-[11px] text-muted font-normal">
                                        ({option.votes}{' '}
                                        {option.votes === 1
                                          ? 'صوت'
                                          : option.votes === 2
                                            ? 'صوتان'
                                            : option.votes <= 10
                                              ? 'أصوات'
                                              : 'صوت'})
                                      </span>
                                    </div>
                                  </div>
                                  <div className="h-2.5 w-full rounded-full bg-white/10 overflow-hidden relative">
                                    <motion.div
                                      initial={{ width: 0 }}
                                      animate={{ width: `${percentage}%` }}
                                      transition={{ duration: 0.6, ease: 'easeOut' }}
                                      className="h-full rounded-full"
                                      style={{
                                        backgroundColor: activeColor.accentHex,
                                        boxShadow: `0 0 10px ${activeColor.accentHex}80`
                                      }}
                                    />
                                  </div>
                                </div>
                              );
                            })}
                          </div>

                          {hasVoted && (
                            <div className="text-[11px] text-emerald-300/90 font-bold flex items-center gap-1.5 pt-1">
                              <Lock size={12} />
                              <span>تم حفظ تصويتك بنجاح ولا يمكن تكرار التصويت.</span>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* CASE 3: Q&A / Suggestions */}
                  {isQaMode && ann.qa_data && (
                    <div className="space-y-4">
                      <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/10 shadow-sm flex items-start gap-3">
                        <div className="w-10 h-10 rounded-2xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center shrink-0 text-amber-300 text-lg shadow-sm">
                          💡
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-bold text-amber-300/90 mb-1 flex items-center gap-1.5">
                            <HelpCircle size={13} />
                            <span>سؤال الإدارة ومطلوب مشاركة أفكاركم واقتراحاتكم:</span>
                          </div>
                          <div className="text-sm md:text-base font-black text-white leading-relaxed select-text">
                            {ann.qa_data.question}
                          </div>
                          {annMedia.length > 0 && (
                            <div className="mt-3">
                              <AnnouncementMediaCarousel
                                media={annMedia}
                                slideIntervalSec={ann.slideIntervalSec}
                                gifLoopsPerSlide={ann.gifLoopsPerSlide}
                                accentHex={activeColor.accentHex}
                                isLightboxOpen={!!lightboxState}
                                onOpenLightbox={(m, i) => setLightboxState({ media: m, index: i })}
                              />
                            </div>
                          )}
                        </div>
                      </div>

                      <form onSubmit={(e) => handleSubmitSuggestion(e, ann.id)} className="space-y-2">
                        <div className="flex items-center justify-between text-xs text-white/80">
                          <span className="font-bold flex items-center gap-1.5">
                            <Lightbulb size={13} className="text-amber-400" />
                            <span>
                              {anonMap[ann.id]
                                ? 'اكتب إجابتك أو اقتراحك هنا (سيتم الإرسال كمجهول 🕵️ بدون إظهار اسمك):'
                                : 'اكتب إجابتك أو اقتراحك هنا (ستسجل باسمك فوراً):'}
                            </span>
                          </span>
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => handleOpenSuggestionsModal(ann.id)}
                              className="text-amber-300 hover:text-amber-200 text-[11px] font-bold hover:underline flex items-center gap-1 cursor-pointer transition-colors"
                            >
                              <MessageSquare size={12} />
                              <span>
                                عرض مقترحات الفريق (
                                {ann.qa_data.totalResponses || ann.qa_data.suggestions?.length || 0})
                              </span>
                            </button>
                          )}
                        </div>

                        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                          <input
                            type="text"
                            value={suggestionInputMap[ann.id] || ''}
                            onChange={(e) =>
                              setSuggestionInputMap(prev => ({ ...prev, [ann.id]: e.target.value }))
                            }
                            placeholder={
                              anonMap[ann.id]
                                ? 'اكتب اقتراحك بوضوح (سيُرسل كمجهول 🕵️)...'
                                : 'اكتب اقتراحك بوضوح...'
                            }
                            className="flex-1 min-w-[200px] bg-black/40 border border-white/15 focus:border-amber-400 rounded-xl px-4 py-2.5 text-sm text-white placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-amber-400/30 transition-all font-medium"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setAnonMap(prev => ({ ...prev, [ann.id]: !prev[ann.id] }))
                            }
                            className={`px-3.5 py-2.5 rounded-xl border text-xs font-black transition-all flex items-center gap-1.5 shrink-0 cursor-pointer ${
                              anonMap[ann.id]
                                ? 'bg-purple-600 text-white border-purple-400 shadow-md shadow-purple-500/25'
                                : 'bg-white/5 border-white/15 text-muted hover:text-white hover:bg-white/10'
                            }`}
                            title="تفعيل أو إلغاء الإرسال كمجهول بدون إظهار اسمك"
                          >
                            <span>🕵️</span>
                            <span>{anonMap[ann.id] ? 'كمجهول ✓' : 'إرسال كمجهول'}</span>
                          </button>
                          <button
                            type="submit"
                            disabled={
                              submittingSugId === ann.id ||
                              !(suggestionInputMap[ann.id] || '').trim()
                            }
                            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black text-xs transition-all shadow-lg shadow-amber-500/20 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 shrink-0 cursor-pointer"
                          >
                            {submittingSugId === ann.id ? (
                              <span>جاري الإرسال...</span>
                            ) : (
                              <>
                                <span>إرسال</span>
                                <Send size={13} />
                              </>
                            )}
                          </button>
                        </div>
                      </form>
                    </div>
                  )}

                  {/* Footer */}
                  <div
                    className={`${
                      !isPollMode && !isQaMode && annMedia.length > 0 ? 'mt-2.5 pt-2' : 'mt-3.5 pt-3'
                    } border-t border-white/[0.06] flex items-center justify-between text-[11px] text-muted/80 flex-wrap gap-2`}
                  >
                    <span className="flex items-center gap-1.5">
                      <span>✍️ الناشر:</span>
                      <strong className="text-white/90 font-bold">{ann.updated_by || 'المانجر'}</strong>
                    </span>

                    {isPollMode && (
                      <span className="flex items-center gap-1 font-bold text-white/70">
                        <Users size={12} className="text-purple-300" />
                        <span>إجمالي الأصوات: {ann.poll_data?.totalVotes || 0} مشارك</span>
                      </span>
                    )}

                    {isQaMode && isAdmin && (
                      <button
                        type="button"
                        onClick={() => handleOpenSuggestionsModal(ann.id)}
                        className="flex items-center gap-1 font-bold text-amber-300 hover:text-amber-200 hover:underline cursor-pointer transition-colors"
                      >
                        <MessageSquare size={12} />
                        <span>
                          إجمالي الاقتراحات: {ann.qa_data?.totalResponses || ann.qa_data?.suggestions?.length || 0} اقتراح
                        </span>
                      </button>
                    )}

                    {ann.updated_at && (
                      <span className="font-mono text-[10px] text-muted/70 flex items-center gap-1">
                        <span>⏱️ آخر تحديث:</span>
                        <span>
                          {new Date(ann.updated_at).toLocaleDateString('ar-EG', {
                            day: 'numeric',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
                        </span>
                      </span>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Collapsed 1-Line Preview */}
            {isItemCollapsed && (
              <div
                onClick={() => toggleCollapse(ann.id)}
                className="px-6 py-2.5 bg-black/20 hover:bg-black/30 cursor-pointer flex items-center justify-between gap-4 text-xs text-white/80 transition-colors"
              >
                <span className="truncate flex-1 font-medium flex items-center gap-2">
                  {annMedia.length > 0 && (
                    <span className="px-2 py-0.5 rounded-md bg-white/10 text-white/80 text-[10px] font-bold flex items-center gap-1 shrink-0">
                      <ImageIcon size={11} />
                      <span>{annMedia.length > 1 ? `${annMedia.length} صور / شرائح` : 'صورة مرفقة'}</span>
                    </span>
                  )}
                  {isQaMode ? (
                    <>
                      <span className="text-amber-400 font-black">💡 [سؤال ومقترحات]:</span>
                      <span>{ann.qa_data?.question || ann.message}</span>
                    </>
                  ) : isPollMode ? (
                    <>
                      <span className="text-purple-400 font-black">🗳️ [تصويت]:</span>
                      <span>{ann.poll_data?.question || ann.message}</span>
                    </>
                  ) : (
                    <span>{(ann.message || '').split('\n')[0]}</span>
                  )}
                </span>
                <span className="text-[11px] text-primary/80 hover:text-primary underline shrink-0 font-bold">
                  اضغط لعرض كامل التفاصيل
                </span>
              </div>
            )}
          </motion.div>
        );
      })}

      {/* Modals */}
      {isEditing && renderEditModal()}
      {votersModalAnnId && renderVotersModal()}
      {isAdmin && suggestionsModalAnnId && renderSuggestionsModal()}
      {isAdmin && viewersModalAnnId && renderViewersModal()}
      {lightboxState && renderLightboxModal()}
    </div>
  );

  // ─── Full-Screen Lightbox Modal (supports multi-slide navigation) ───────────
  function renderLightboxModal() {
    if (!lightboxState || lightboxState.media.length === 0) return null;
    const { media, index } = lightboxState;
    const item = media[index] || media[0];
    const hasMultiple = media.length > 1;

    return (
      <div
        onClick={() => setLightboxState(null)}
        className="fixed inset-0 z-[20000] flex items-center justify-center p-4 bg-black/92 backdrop-blur-md cursor-pointer animate-fadeIn"
        dir="rtl"
      >
        <div
          className="relative max-w-5xl max-h-[92vh] flex flex-col items-center"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="w-full flex items-center justify-between gap-4 mb-3 px-1">
            <div className="flex items-center gap-2 text-xs text-white/85 font-bold">
              <span>معاينة بالحجم الكامل</span>
              {hasMultiple && (
                <span className="px-2 py-0.5 rounded-full bg-white/10 font-mono text-[11px]">
                  {index + 1} / {media.length}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <a
                href={item.url}
                target="_blank"
                rel="noreferrer"
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/20 transition-all cursor-pointer flex items-center gap-1.5 text-xs font-bold"
                title="فتح في تبويب جديد"
              >
                <ExternalLink size={14} />
                <span>فتح في تبويب مستقل</span>
              </a>
              <button
                type="button"
                onClick={() => setLightboxState(null)}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/20 transition-all cursor-pointer"
                title="إغلاق"
              >
                <X size={16} />
              </button>
            </div>
          </div>

          {item.caption && item.caption.trim() && (
            <div className="w-full max-w-3xl mb-3 px-4 py-2.5 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 text-xs md:text-sm text-white font-bold text-right leading-relaxed flex items-start gap-2.5 shadow-lg">
              <span className="w-2 h-2 rounded-full bg-purple-400 mt-1.5 shrink-0" />
              <span className="flex-1 whitespace-pre-wrap select-text">{item.caption.trim()}</span>
            </div>
          )}

          <div className="relative flex items-center justify-center">
            {hasMultiple && (
              <button
                type="button"
                onClick={() =>
                  setLightboxState(prev =>
                    prev ? { ...prev, index: (prev.index - 1 + prev.media.length) % prev.media.length } : null
                  )
                }
                className="absolute right-3 z-10 w-10 h-10 rounded-full bg-black/75 hover:bg-black text-white border border-white/25 flex items-center justify-center cursor-pointer shadow-xl"
              >
                <ChevronRight size={20} />
              </button>
            )}

            <img
              src={mediaAssetResolved.get(item.url)?.blobUrl || item.url}
              alt={item.caption || 'صورة مكبرة'}
              className="max-h-[76vh] max-w-[90vw] rounded-2xl border border-white/20 shadow-2xl object-contain bg-black/40"
            />

            {hasMultiple && (
              <button
                type="button"
                onClick={() =>
                  setLightboxState(prev =>
                    prev ? { ...prev, index: (prev.index + 1) % prev.media.length } : null
                  )
                }
                className="absolute left-3 z-10 w-10 h-10 rounded-full bg-black/75 hover:bg-black text-white border border-white/25 flex items-center justify-center cursor-pointer shadow-xl"
              >
                <ChevronLeft size={20} />
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ─── Admin-Only Viewers Modal ───────────────────────────────────────────────
  function renderViewersModal() {
    if (!isAdmin || !viewersModalAnnId) return null;
    const ann = announcements.find(a => a.id === viewersModalAnnId);
    const viewers = viewsMap[viewersModalAnnId] || [];

    return (
      <div
        className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn"
        dir="rtl"
        onClick={() => setViewersModalAnnId(null)}
      >
        <motion.div
          initial={{ scale: 0.95, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.95, opacity: 0 }}
          onClick={(e) => e.stopPropagation()}
          className="bg-[#0f172a] border border-white/20 rounded-3xl p-6 max-w-lg w-full shadow-2xl relative text-white space-y-4 max-h-[85vh] flex flex-col"
        >
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-sky-500/20 text-sky-300">
                <Eye size={20} />
              </div>
              <div>
                <h3 className="text-base font-black text-white">سجل مشاهدات الإعلان</h3>
                <p className="text-xs text-muted truncate max-w-xs">
                  {ann?.title || 'إعلان شامل'} — إجمالي {viewers.length} مشاهدة فريدة
                </p>
              </div>
            </div>
            <button
              onClick={() => setViewersModalAnnId(null)}
              className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/15 text-muted hover:text-white flex items-center justify-center cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto space-y-2 pr-1">
            {viewers.length === 0 ? (
              <p className="text-center py-8 text-xs text-muted">
                لم يتم تسجيل أي مشاهدات لهذا الإعلان بعد.
              </p>
            ) : (
              viewers.map((v, idx) => (
                <div
                  key={`${v.user_id}-${idx}`}
                  className="p-3 rounded-xl bg-white/5 border border-white/10 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-6 h-6 rounded-lg bg-sky-500/20 text-sky-300 border border-sky-500/30 flex items-center justify-center text-[10px] font-black shrink-0">
                      {idx + 1}
                    </span>
                    <span className="font-bold text-white truncate">{v.user_name || v.user_id}</span>
                  </div>
                  {v.viewed_at && (
                    <span className="text-[10px] text-muted font-mono shrink-0">
                      {new Date(v.viewed_at).toLocaleDateString('ar-EG', {
                        day: 'numeric',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </span>
                  )}
                </div>
              ))
            )}
          </div>

          <div className="pt-3 border-t border-white/10 flex justify-end">
            <button
              onClick={() => setViewersModalAnnId(null)}
              className="px-5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold transition-all cursor-pointer"
            >
              إغلاق
            </button>
          </div>
        </motion.div>
      </div>
    );
  }

  // ─── Voters List Modal ──────────────────────────────────────────────────────
  function renderVotersModal() {
    const ann = announcements.find(a => a.id === votersModalAnnId);
    if (!ann?.is_poll || !ann.poll_data) return null;
    const voters = ann.poll_data.voters || {};
    const voterEntries = Object.entries(voters);

    return (
      <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn" dir="rtl">
        <motion.div
          initial={{ scale: 0.95, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.95, opacity: 0 }}
          className="bg-[#0f172a] border border-white/20 rounded-3xl p-6 max-w-lg w-full shadow-2xl relative text-white space-y-4 max-h-[85vh] flex flex-col"
        >
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-purple-500/20 text-purple-300">
                <Users size={20} />
              </div>
              <div>
                <h3 className="text-base font-black text-white">تفاصيل أصوات المشاركين</h3>
                <p className="text-xs text-muted">إجمالي {voterEntries.length} صوت مسجل</p>
              </div>
            </div>
            <button
              onClick={() => setVotersModalAnnId(null)}
              className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/15 text-muted hover:text-white flex items-center justify-center cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto space-y-2 pr-1">
            {voterEntries.length === 0 ? (
              <p className="text-center py-8 text-xs text-muted">لم يقم أحد بالتصويت حتى الآن.</p>
            ) : (
              voterEntries.map(([key, v], i) => {
                const opt = ann.poll_data?.options.find(o => o.id === v.optionId);
                return (
                  <div key={key} className="p-3 rounded-xl bg-white/5 border border-white/10 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-lg bg-white/10 text-white/70 flex items-center justify-center text-[10px] font-bold">
                        {i + 1}
                      </span>
                      <div>
                        <p className="font-bold text-white">{v.voterName || key}</p>
                        {v.votedAt && (
                          <p className="text-[10px] text-muted font-mono">
                            {new Date(v.votedAt).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}
                          </p>
                        )}
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg bg-purple-500/20 text-purple-200 border border-purple-500/30 text-[11px] font-bold">
                      {opt?.text || 'خيار محذوف'}
                    </span>
                  </div>
                );
              })
            )}
          </div>

          <div className="pt-3 border-t border-white/10 flex justify-end">
            <button
              onClick={() => setVotersModalAnnId(null)}
              className="px-5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold transition-all cursor-pointer"
            >
              إغلاق
            </button>
          </div>
        </motion.div>
      </div>
    );
  }

  // ─── Suggestions List Modal (Admin only) ────────────────────────────────────
  function renderSuggestionsModal() {
    if (!isAdmin || !suggestionsModalAnnId) return null;
    const ann = announcements.find(a => a.id === suggestionsModalAnnId);

    return (
      <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn" dir="rtl">
        <motion.div
          initial={{ scale: 0.95, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.95, opacity: 0 }}
          className="bg-[#0f172a] border border-white/20 rounded-3xl p-6 md:p-8 max-w-2xl w-full shadow-2xl relative text-white space-y-4 max-h-[85vh] flex flex-col"
        >
          <div className="flex items-center justify-between border-b border-white/10 pb-4 shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-amber-500/20 border border-amber-500/30 text-amber-300 flex items-center justify-center shadow-md">
                <Lightbulb size={20} />
              </div>
              <div>
                <h3 className="text-base font-black text-white flex items-center gap-2">
                  <span>سجل المقترحات والإجابات 💡</span>
                  <span className="text-xs px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-200 border border-amber-500/30">
                    {loadedSuggestions.length} مشاركة
                  </span>
                </h3>
                <p className="text-xs text-muted truncate max-w-md">
                  {ann?.qa_data?.question || 'إجابات وأفكار الفريق المباشرة'}
                </p>
              </div>
            </div>
            <button
              onClick={() => setSuggestionsModalAnnId(null)}
              className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/15 text-muted hover:text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 min-h-[200px]">
            {isLoadingSuggestions ? (
              <div className="flex flex-col items-center justify-center py-12 text-muted text-xs gap-2">
                <div className="w-6 h-6 border-2 border-amber-400 border-t-transparent rounded-full animate-spin" />
                <span>جاري تحميل المقترحات من Supabase...</span>
              </div>
            ) : loadedSuggestions.length === 0 ? (
              <div className="text-center py-12 text-muted text-xs space-y-2">
                <p className="text-3xl">📭</p>
                <p className="font-bold text-white/70">لا توجد اقتراحات مسجلة حتى الآن.</p>
                <p className="text-[11px] text-muted">كن أول من يشارك فكرته أو إجابته على السؤال المطروح!</p>
              </div>
            ) : (
              loadedSuggestions.map((sug) => (
                <div
                  key={sug.id}
                  className="p-3.5 rounded-2xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/10 transition-colors flex items-start justify-between gap-3 group"
                >
                  <div className="space-y-1.5 flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-black text-white/90 flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-amber-400" />
                        <span>{sug.user_name}</span>
                      </span>
                      {sug.created_at && (
                        <span className="text-[10px] text-muted font-mono">
                          {new Date(sug.created_at).toLocaleDateString('ar-EG', {
                            day: 'numeric',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
                        </span>
                      )}
                    </div>
                    <p className="text-xs md:text-sm text-white/95 leading-relaxed whitespace-pre-wrap select-text font-medium bg-black/20 p-2.5 rounded-xl border border-white/5">
                      {sug.response}
                    </p>
                  </div>

                  {canManage && (
                    <button
                      onClick={() => handleDeleteSuggestionItem(sug.id)}
                      className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/25 text-rose-400 opacity-0 group-hover:opacity-100 transition-all cursor-pointer shrink-0 mt-1"
                      title="حذف هذا الاقتراح"
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              ))
            )}
          </div>

          <div className="pt-3 border-t border-white/10 flex items-center justify-between text-xs text-muted shrink-0">
            <span>💡 مربوط بقاعدة بيانات Supabase وتحديث حي فوراً</span>
            <button
              onClick={() => setSuggestionsModalAnnId(null)}
              className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white font-bold transition-colors cursor-pointer"
            >
              إغلاق
            </button>
          </div>
        </motion.div>
      </div>
    );
  }

  // ─── Add / Edit Modal ───────────────────────────────────────────────────────
  function renderEditModal() {
    const previewConfig = COLOR_CONFIGS[formColor] || COLOR_CONFIGS.purple;

    return (
      <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-fadeIn" dir="rtl">
        <motion.div
          initial={{ scale: 0.95, opacity: 0, y: 10 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.95, opacity: 0, y: 10 }}
          className="bg-[#0f172a] border border-white/20 rounded-3xl p-6 md:p-8 max-w-2xl w-full shadow-2xl relative text-white space-y-5 max-h-[90vh] overflow-y-auto"
        >
          {/* Modal Header */}
          <div className="flex items-center justify-between border-b border-white/10 pb-4">
            <div className="flex items-center gap-3">
              <div
                className="w-11 h-11 rounded-2xl flex items-center justify-center shadow-lg border border-white/10"
                style={{ backgroundColor: `${previewConfig.accentHex}25`, color: previewConfig.accentHex }}
              >
                {announcementKind === 'qa' ? (
                  <Lightbulb size={22} />
                ) : announcementKind === 'poll' ? (
                  <Vote size={22} />
                ) : (
                  <Globe2 size={22} />
                )}
              </div>
              <div>
                <h3 className="text-lg font-black text-white flex items-center gap-2">
                  <span>
                    {editingAnnId ? 'تعديل الإعلان الشامل' : 'إنشاء إعلان شامل جديد'}
                  </span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/30">
                    Live Broadcast
                  </span>
                </h3>
                <p className="text-xs text-muted">
                  سيظهر هذا الإعلان في شريط علوي موحد لجميع الصفحات والمستخدمين
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/15 text-muted hover:text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>

          {/* Mode Switcher Tabs */}
          <div className="grid grid-cols-3 p-1.5 rounded-2xl bg-[#090d16] border border-white/15 gap-1.5">
            <button
              type="button"
              onClick={() => setAnnouncementKind('text')}
              className={`py-2 px-3 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                announcementKind === 'text'
                  ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-lg'
                  : 'text-muted hover:text-white hover:bg-white/5'
              }`}
            >
              <Megaphone size={14} />
              <span>إشعار نصي / صور</span>
            </button>
            <button
              type="button"
              onClick={() => setAnnouncementKind('poll')}
              className={`py-2 px-3 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                announcementKind === 'poll'
                  ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-lg'
                  : 'text-muted hover:text-white hover:bg-white/5'
              }`}
            >
              <Vote size={14} />
              <span>استطلاع رأي</span>
            </button>
            <button
              type="button"
              onClick={() => setAnnouncementKind('qa')}
              className={`py-2 px-3 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                announcementKind === 'qa'
                  ? 'bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-lg'
                  : 'text-muted hover:text-white hover:bg-white/5'
              }`}
            >
              <Lightbulb size={14} />
              <span>سؤال ومقترحات</span>
            </button>
          </div>

          <form onSubmit={handleSave} className="space-y-5">
            {/* Color Theme Picker */}
            <div>
              <label className="block text-xs font-bold text-white/90 mb-2">
                لون وتصميم شريط الإعلان:
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                {Object.values(COLOR_CONFIGS).map((c) => {
                  const isSelected = formColor === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setFormColor(c.id)}
                      className={`py-2 px-3 rounded-xl border text-xs font-bold transition-all flex items-center gap-2.5 cursor-pointer ${
                        isSelected
                          ? 'bg-white/10 shadow-lg scale-[1.02] text-white'
                          : 'border-white/10 bg-white/5 text-muted hover:text-white hover:bg-white/10'
                      }`}
                      style={
                        isSelected
                          ? { borderColor: c.accentHex, boxShadow: `0 0 0 2px ${c.accentHex}55` }
                          : undefined
                      }
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full shrink-0 shadow-sm"
                        style={{ backgroundColor: c.accentHex }}
                      />
                      <span className="truncate">{c.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* CASE A: TEXT ANNOUNCEMENT INPUTS */}
            {announcementKind === 'text' && (
              <>
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-xs font-bold text-white/90">عنوان الإشعار:</label>
                    <div className="flex items-center gap-1.5 text-[10px] text-muted overflow-x-auto">
                      <span>نماذج سريعة:</span>
                      {[
                        '📢 إشعار عام',
                        '🚨 تنبيه عاجل للفريق',
                        '🎉 إنجاز وخطة جديدة',
                        '⚠️ تحديث بالنظام'
                      ].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setFormTitle(preset)}
                          className="px-2 py-0.5 rounded-md bg-white/5 hover:bg-white/15 text-white/80 hover:text-white transition-colors cursor-pointer"
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                  </div>
                  <input
                    type="text"
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    placeholder="اكتب عنواناً معبراً للإشعار..."
                    className="w-full bg-[#090d16] border border-white/15 focus:border-purple-500 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-purple-500/30 transition-all font-bold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-white/90 mb-2">
                    نص الإشعار أو التحديث (يظهر للجميع):
                  </label>
                  <textarea
                    value={formMessage}
                    onChange={(e) => setFormMessage(e.target.value)}
                    placeholder="مثال: يرجى العلم أنه تم تحديث خطة عمل يوم السبت... (يدعم السطور المتعددة والإيموجي)"
                    rows={4}
                    className="w-full bg-[#090d16] border border-white/15 focus:border-purple-500 rounded-2xl p-4 text-sm text-white focus:outline-none focus:ring-2 focus:ring-purple-500/30 transition-all resize-none leading-relaxed"
                  />
                </div>
              </>
            )}

            {/* CASE B: POLL INPUTS */}
            {announcementKind === 'poll' && (
              <>
                <div>
                  <label className="block text-xs font-bold text-white/90 mb-2">عنوان استطلاع الرأي:</label>
                  <input
                    type="text"
                    value={pollTitle}
                    onChange={(e) => setPollTitle(e.target.value)}
                    placeholder="عنوان التصويت..."
                    className="w-full bg-[#090d16] border border-white/15 focus:border-purple-500 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-purple-500/30 transition-all font-bold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-white/90 mb-2">
                    سؤال التصويت أو موضوع الاستطلاع:
                  </label>
                  <textarea
                    value={pollQuestion}
                    onChange={(e) => setPollQuestion(e.target.value)}
                    placeholder="مثال: ما هو الموعد الأنسب لتسليم ملفات مرحلة Middle 3 ليوتيوب؟"
                    rows={2}
                    className="w-full bg-[#090d16] border border-white/15 focus:border-purple-500 rounded-xl p-3 text-sm text-white focus:outline-none focus:ring-2 focus:ring-purple-500/30 transition-all resize-none leading-relaxed font-medium"
                  />
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-white/90 flex items-center gap-2">
                      <span>خيارات التصويت:</span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/10 text-white/70">
                        {pollOptions.length} خيارات
                      </span>
                    </label>
                    {pollOptions.length < 8 && (
                      <button
                        type="button"
                        onClick={handleAddPollOption}
                        className="px-3 py-1 rounded-lg bg-purple-500/20 hover:bg-purple-500/30 text-purple-300 border border-purple-500/30 text-xs font-bold transition-all flex items-center gap-1 cursor-pointer"
                      >
                        <Plus size={13} />
                        <span>إضافة خيار</span>
                      </button>
                    )}
                  </div>
                  <div className="space-y-2">
                    {pollOptions.map((opt, idx) => (
                      <div key={opt.id} className="flex items-center gap-2">
                        <span className="w-7 h-7 rounded-xl bg-white/10 text-white font-black text-xs flex items-center justify-center shrink-0 border border-white/15">
                          {idx + 1}
                        </span>
                        <input
                          type="text"
                          value={opt.text}
                          onChange={(e) => handleUpdatePollOption(opt.id, e.target.value)}
                          placeholder={`نص الخيار ${idx + 1}...`}
                          className="flex-1 bg-[#090d16] border border-white/15 focus:border-purple-500 rounded-xl px-3 py-2 text-sm text-white focus:outline-none transition-all"
                        />
                        {pollOptions.length > 2 && (
                          <button
                            type="button"
                            onClick={() => handleRemovePollOption(opt.id)}
                            className="p-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 transition-all cursor-pointer shrink-0"
                            title="حذف هذا الخيار"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}

            {/* CASE C: Q&A INPUTS */}
            {announcementKind === 'qa' && (
              <>
                <div>
                  <label className="block text-xs font-bold text-white/90 mb-2">عنوان صندوق الأسئلة والمقترحات:</label>
                  <input
                    type="text"
                    value={qaTitle}
                    onChange={(e) => setQaTitle(e.target.value)}
                    placeholder="عنوان السؤال..."
                    className="w-full bg-[#090d16] border border-white/15 focus:border-amber-400 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-amber-400/30 transition-all font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-white/90 mb-2">
                    السؤال أو الموضوع المطلوب جمع اقتراحات حوله:
                  </label>
                  <textarea
                    value={qaQuestion}
                    onChange={(e) => setQaQuestion(e.target.value)}
                    placeholder="مثال: ما هي اقتراحاتكم لتحسين تسليمات الشهر؟"
                    rows={3}
                    className="w-full bg-[#090d16] border border-white/15 focus:border-amber-400 rounded-xl p-3 text-sm text-white focus:outline-none focus:ring-2 focus:ring-amber-400/30 transition-all resize-none leading-relaxed font-medium"
                  />
                </div>
              </>
            )}

            {/* Multi-Image / Animated GIF Uploader & Slideshow Manager */}
            <div className="p-4 rounded-2xl bg-[#090d16] border border-white/15 space-y-3.5">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <label className="text-xs font-bold text-white/90 flex items-center gap-2">
                  <ImageIcon size={16} className="text-purple-400" />
                  <span>صور وملفات GIF متحركة (صورة واحدة أو عرض شرائح تلقائي):</span>
                </label>

                <label
                  className={`px-3.5 py-2 rounded-xl bg-purple-500/20 hover:bg-purple-500/30 text-purple-200 border border-purple-500/35 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shrink-0 ${
                    isUploadingMedia ? 'opacity-60 pointer-events-none' : ''
                  }`}
                >
                  {isUploadingMedia ? (
                    <>
                      <Loader2 size={14} className="animate-spin" />
                      <span>جاري الرفع...</span>
                    </>
                  ) : (
                    <>
                      <Upload size={14} />
                      <span>رفع صور / GIF من الجهاز</span>
                    </>
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={handleMediaFilesUpload}
                  />
                </label>
              </div>

              {/* Paste URL + optional caption */}
              <div className="grid grid-cols-1 sm:grid-cols-[1fr_0.7fr_auto] gap-2">
                <input
                  type="url"
                  value={newMediaUrl}
                  onChange={(e) => setNewMediaUrl(e.target.value)}
                  placeholder="أو الصق رابط صورة / GIF هنا (URL)..."
                  className="bg-black/40 border border-white/15 focus:border-purple-500 rounded-xl px-3 py-2 text-xs text-white placeholder-white/40 focus:outline-none font-mono"
                  dir="ltr"
                />
                <input
                  type="text"
                  value={newMediaCaption}
                  onChange={(e) => setNewMediaCaption(e.target.value)}
                  placeholder="وصف / شرح اختياري يظهر فوق الصورة..."
                  className="bg-black/40 border border-white/15 focus:border-purple-500 rounded-xl px-3 py-2 text-xs text-white placeholder-white/40 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleAddMediaUrl}
                  className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/15 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                >
                  <Link2 size={13} />
                  <span>إضافة رابط</span>
                </button>
              </div>

              <p className="text-[11px] text-white/55 leading-relaxed">
                💡 يمكنك كتابة شرح مختصر اختياري لكل صورة / GIF ليظهر <strong className="text-purple-300">فوقها مباشرة</strong> عند العرض (بالإضافة للنص الرئيسي بالأعلى)، أو تركه فارغاً.
              </p>

              {/* Slideshow Loop Count Segmented Pill Selector (shown when 2+ media items) */}
              {formMedia.length >= 2 && (
                <div className="flex items-center justify-between flex-wrap gap-3 p-3 rounded-xl bg-purple-500/10 border border-purple-500/25 text-xs">
                  <span className="flex items-center gap-1.5 text-purple-200 font-bold">
                    <Clock size={14} className="text-purple-300 shrink-0" />
                    <span>🔁 تكرار كل شريحة متحركة قبل الانتقال ({formMedia.length} شرائح):</span>
                  </span>
                  <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-black/50 border border-purple-400/30 shrink-0">
                    {(
                      [
                        { value: 1 as const, label: '1 مرة' },
                        { value: 2 as const, label: '2 مرتين' },
                        { value: 3 as const, label: '3 مرات' }
                      ]
                    ).map((opt) => {
                      const active = formGifLoops === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setFormGifLoops(opt.value)}
                          className={`px-3 py-1.5 rounded-lg text-[11px] font-black transition-all cursor-pointer ${
                            active
                              ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-md shadow-purple-500/30'
                              : 'text-purple-200/75 hover:text-white hover:bg-white/10'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Uploaded / Added Media Thumbnails with Prominent Optional Caption & Reorder */}
              {formMedia.length > 0 && (
                <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                  {formMedia.map((item, idx) => (
                    <div
                      key={`${item.url}-${idx}`}
                      className="p-3 rounded-2xl bg-white/[0.04] border border-white/15 hover:border-purple-400/40 transition-colors flex items-start gap-3"
                    >
                      <img
                        src={item.url}
                        alt={item.caption || `شريحة ${idx + 1}`}
                        className="w-16 h-16 rounded-xl object-cover bg-black/50 border border-white/15 shrink-0 mt-0.5"
                      />
                      <div className="flex-1 min-w-0 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-black text-purple-300 flex items-center gap-1.5">
                            <span className="px-1.5 py-0.5 rounded-md bg-purple-500/20 border border-purple-500/30 text-[10px]">
                              شريحة #{idx + 1}
                            </span>
                            <span className="text-white/75 font-bold">شرح فوق الصورة (اختياري):</span>
                          </span>
                        </div>
                        <input
                          type="text"
                          value={item.caption || ''}
                          onChange={(e) => handleUpdateMediaCaption(idx, e.target.value)}
                          placeholder="وصف / شرح اختياري يظهر فوق الصورة..."
                          className="w-full bg-black/50 border border-white/15 focus:border-purple-400 focus:ring-2 focus:ring-purple-500/25 rounded-xl px-3 py-2 text-xs text-white placeholder-white/40 focus:outline-none transition-all font-medium"
                        />
                      </div>
                      <div className="flex flex-col gap-1 shrink-0 pt-0.5">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMoveMediaItem(idx, -1)}
                            className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-white/75 disabled:opacity-30 cursor-pointer"
                            title="تحريك لأعلى"
                          >
                            <ArrowUp size={12} />
                          </button>
                          <button
                            type="button"
                            disabled={idx === formMedia.length - 1}
                            onClick={() => handleMoveMediaItem(idx, 1)}
                            className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-white/75 disabled:opacity-30 cursor-pointer"
                            title="تحريك لأسفل"
                          >
                            <ArrowDown size={12} />
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveMediaItem(idx)}
                          className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/30 text-rose-400 flex items-center justify-center cursor-pointer"
                          title="إزالة"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Action Buttons */}
            <div className="flex items-center justify-between gap-3 pt-3 border-t border-white/10">
              {editingAnnId ? (
                <button
                  type="button"
                  onClick={() => handleDeleteOne(editingAnnId)}
                  className="px-4 py-2.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30 hover:border-rose-500/50 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 size={14} />
                  <span>حذف هذا الإعلان</span>
                </button>
              ) : (
                <div />
              )}

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="px-5 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-muted hover:text-white text-xs font-bold transition-all cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={isSaving || isUploadingMedia}
                  className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 via-indigo-600 to-purple-600 hover:from-purple-500 hover:to-indigo-500 text-white text-xs font-black shadow-lg shadow-purple-500/30 transition-all disabled:opacity-50 flex items-center gap-2 cursor-pointer"
                >
                  {isSaving ? (
                    <span>جاري النشر...</span>
                  ) : (
                    <span>
                      {editingAnnId
                        ? 'حفظ التعديلات 🚀'
                        : announcementKind === 'qa'
                          ? 'نشر السؤال وفتح باب الاقتراحات 💡'
                          : announcementKind === 'poll'
                            ? 'نشر استطلاع الرأي والتصويت 🗳️'
                            : 'نشر الإشعار العام لجميع المستخدمين 🚀'}
                    </span>
                  )}
                </button>
              </div>
            </div>
          </form>
        </motion.div>
      </div>
    );
  }
};
