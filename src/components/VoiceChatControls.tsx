import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Pause, Play } from 'lucide-react';
import { formatVoiceDuration } from '../services/chatFirebase';

// Module-level coordinator so only one voice message plays at a time
let currentPlayingAudio: HTMLAudioElement | null = null;
const pauseListeners = new Set<() => void>();

function registerActiveAudio(audio: HTMLAudioElement, onPauseSelf: () => void) {
  if (currentPlayingAudio && currentPlayingAudio !== audio) {
    try {
      currentPlayingAudio.pause();
    } catch {
      // Ignore pause errors
    }
    pauseListeners.forEach((fn) => fn());
  }
  currentPlayingAudio = audio;
  pauseListeners.add(onPauseSelf);
}

function unregisterActiveAudio(audio: HTMLAudioElement, onPauseSelf: () => void) {
  pauseListeners.delete(onPauseSelf);
  if (currentPlayingAudio === audio) {
    currentPlayingAudio = null;
  }
}

interface VoiceBubblePlayerProps {
  audioDataUrl: string;
  durationSec?: number;
  isMine?: boolean;
  isUstaz?: boolean;
  frameColorHex?: string;
}

const WAVE_PATTERN = [
  28, 52, 40, 76, 94, 60, 44, 86, 68, 36, 64, 96, 54, 42, 74, 50, 34, 62, 46, 78,
];

export const VoiceBubblePlayer: React.FC<VoiceBubblePlayerProps> = ({
  audioDataUrl,
  durationSec = 1,
  isMine = false,
  isUstaz = false,
  frameColorHex = '#FFE135',
}) => {
  const prefersReduced = useReducedMotion();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [totalDuration, setTotalDuration] = useState(
    Math.max(1, durationSec || 1)
  );
  const [playbackRate, setPlaybackRate] = useState<1 | 1.5 | 2>(1);
  const [audioError, setAudioError] = useState(false);

  const onForcedPause = useCallback(() => {
    setIsPlaying(false);
  }, []);

  useEffect(() => {
    setTotalDuration(Math.max(1, durationSec || 1));
  }, [durationSec]);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        try {
          audioRef.current.pause();
        } catch {
          // Ignore cleanup errors
        }
        unregisterActiveAudio(audioRef.current, onForcedPause);
        audioRef.current = null;
      }
    };
  }, [onForcedPause]);

  const ensureAudioElement = useCallback((): HTMLAudioElement => {
    if (audioRef.current) return audioRef.current;
    const audio = new Audio(audioDataUrl);
    audio.preload = 'metadata';
    audio.playbackRate = playbackRate;
    audio.onloadedmetadata = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setTotalDuration(audio.duration);
      }
    };
    audio.ontimeupdate = () => {
      setCurrentTime(audio.currentTime || 0);
    };
    audio.onended = () => {
      setIsPlaying(false);
      setCurrentTime(0);
      unregisterActiveAudio(audio, onForcedPause);
    };
    audio.onerror = () => {
      setIsPlaying(false);
      setAudioError(true);
      unregisterActiveAudio(audio, onForcedPause);
    };
    audioRef.current = audio;
    return audio;
  }, [audioDataUrl, onForcedPause, playbackRate]);

  const togglePlay = async () => {
    if (audioError) return;
    const audio = ensureAudioElement();
    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
      unregisterActiveAudio(audio, onForcedPause);
      return;
    }
    try {
      registerActiveAudio(audio, onForcedPause);
      audio.playbackRate = playbackRate;
      await audio.play();
      setIsPlaying(true);
    } catch {
      setIsPlaying(false);
      setAudioError(true);
    }
  };

  const handleSeek = (ratio: number) => {
    const audio = ensureAudioElement();
    const targetDur =
      Number.isFinite(audio.duration) && audio.duration > 0
        ? audio.duration
        : totalDuration;
    const nextTime = Math.max(0, Math.min(targetDur, ratio * targetDur));
    audio.currentTime = nextTime;
    setCurrentTime(nextTime);
  };

  const cycleRate = () => {
    const next: 1 | 1.5 | 2 =
      playbackRate === 1 ? 1.5 : playbackRate === 1.5 ? 2 : 1;
    setPlaybackRate(next);
    if (audioRef.current) {
      audioRef.current.playbackRate = next;
    }
  };

  const progress = useMemo(() => {
    if (!totalDuration || totalDuration <= 0) return 0;
    return Math.max(0, Math.min(1, currentTime / totalDuration));
  }, [currentTime, totalDuration]);

  const activeBars = Math.round(progress * WAVE_PATTERN.length);

  if (audioError) {
    return (
      <div className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 py-1">
        Не удалось воспроизвести голосовое сообщение
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2.5 py-1 min-w-[210px] sm:min-w-[245px] max-w-full">
      <motion.button
        type="button"
        whileHover={prefersReduced ? undefined : { scale: 1.07 }}
        whileTap={prefersReduced ? undefined : { scale: 0.9 }}
        transition={{ type: 'spring', stiffness: 500, damping: 24 }}
        onClick={togglePlay}
        aria-label={isPlaying ? 'Пауза' : 'Воспроизвести голосовое'}
        style={
          isMine
            ? { backgroundColor: frameColorHex }
            : undefined
        }
        className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 cursor-pointer border-2 transition-shadow shadow-2xs ${
          isMine
            ? 'border-[#0E2954] text-[#0E2954] dark:border-amber-300'
            : isUstaz
              ? 'bg-[#1D4ED8] border-[#0E2954] text-white dark:bg-sky-400 dark:border-sky-300 dark:text-slate-950'
              : 'bg-[#E5F6FE] border-[#0E2954]/80 text-[#0E2954] dark:bg-slate-700 dark:border-slate-500 dark:text-sky-200'
        }`}
      >
        <AnimatePresence mode="wait" initial={false}>
          {isPlaying ? (
            <motion.span
              key="pause"
              initial={prefersReduced ? false : { scale: 0.5, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={prefersReduced ? undefined : { scale: 0.5, opacity: 0 }}
              transition={{ duration: 0.14 }}
              className="flex items-center justify-center"
            >
              <Pause className="w-4 h-4 fill-current" />
            </motion.span>
          ) : (
            <motion.span
              key="play"
              initial={prefersReduced ? false : { scale: 0.5, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={prefersReduced ? undefined : { scale: 0.5, opacity: 0 }}
              transition={{ duration: 0.14 }}
              className="flex items-center justify-center ml-0.5"
            >
              <Play className="w-4 h-4 fill-current" />
            </motion.span>
          )}
        </AnimatePresence>
      </motion.button>

      <div className="flex-1 min-w-0 space-y-1">
        <div
          role="slider"
          aria-label="Перемотка голосового сообщения"
          aria-valuemin={0}
          aria-valuemax={Math.round(totalDuration)}
          aria-valuenow={Math.round(currentTime)}
          tabIndex={0}
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const ratio = (e.clientX - rect.left) / Math.max(1, rect.width);
            handleSeek(ratio);
          }}
          className="flex items-center gap-[2.5px] h-6 cursor-pointer select-none"
        >
          {WAVE_PATTERN.map((h, i) => {
            const filled = i < activeBars || (isPlaying && i === activeBars);
            return (
              <motion.span
                key={i}
                animate={
                  isPlaying && !prefersReduced
                    ? {
                        scaleY: [1, 0.7 + ((i % 4) * 0.14), 1],
                      }
                    : { scaleY: 1 }
                }
                transition={
                  isPlaying && !prefersReduced
                    ? {
                        duration: 0.42 + (i % 3) * 0.12,
                        repeat: Infinity,
                        repeatType: 'reverse',
                        delay: i * 0.025,
                      }
                    : { duration: 0.15 }
                }
                style={{ height: `${Math.max(24, h)}%`, originY: 0.5 }}
                className={`flex-1 rounded-full transition-colors ${
                  filled
                    ? isMine
                      ? 'bg-[#1D4ED8] dark:bg-amber-300'
                      : 'bg-[#0E2954] dark:bg-sky-400'
                    : isMine
                      ? 'bg-[#1D4ED8]/30 dark:bg-slate-600'
                      : 'bg-[#0E2954]/20 dark:bg-slate-600'
                }`}
              />
            );
          })}
        </div>

        <div className="flex items-center justify-between text-[11px] font-bold font-mono-tabular text-[#475569] dark:text-slate-300">
          <span>
            {isPlaying || currentTime > 0
              ? `${formatVoiceDuration(currentTime)} / ${formatVoiceDuration(
                  totalDuration
                )}`
              : formatVoiceDuration(totalDuration)}
          </span>
          <motion.button
            type="button"
            whileTap={prefersReduced ? undefined : { scale: 0.9 }}
            onClick={cycleRate}
            title="Скорость воспроизведения"
            className="px-1.5 py-0.5 rounded-md border border-[#0E2954]/20 dark:border-slate-600 bg-[#FFFDF5] dark:bg-slate-800 text-[10px] font-extrabold text-[#0E2954] dark:text-slate-200 cursor-pointer hover:bg-[#FFE135]/40 dark:hover:bg-slate-700 transition-colors"
          >
            {playbackRate}x
          </motion.button>
        </div>
      </div>
    </div>
  );
};

interface LiveVoiceMeterProps {
  stream: MediaStream | null;
}

export const LiveVoiceMeter: React.FC<LiveVoiceMeterProps> = ({ stream }) => {
  const prefersReduced = useReducedMotion();
  const [levels, setLevels] = useState<number[]>(() =>
    Array.from({ length: 14 }, () => 0.25)
  );

  useEffect(() => {
    if (!stream || prefersReduced) return;
    let rafId = 0;
    let ctx: AudioContext | null = null;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;
      ctx = new AudioCtx();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 32;
      source.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);

      const tick = () => {
        analyser.getByteFrequencyData(data);
        const next: number[] = [];
        for (let i = 0; i < 14; i++) {
          const val = data[i % data.length] || 0;
          next.push(Math.max(0.2, Math.min(1, val / 165)));
        }
        setLevels(next);
        rafId = window.requestAnimationFrame(tick);
      };
      tick();
    } catch {
      // Fallback gracefully when AudioContext is restricted
    }
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      if (ctx) {
        ctx.close().catch(() => {});
      }
    };
  }, [stream, prefersReduced]);

  return (
    <div className="flex items-center gap-[3px] h-5 px-1" aria-hidden="true">
      {levels.map((lvl, idx) => (
        <motion.span
          key={idx}
          animate={{ scaleY: lvl }}
          transition={{ duration: 0.08 }}
          className="w-[3px] h-full rounded-full bg-rose-500 dark:bg-rose-400 origin-center"
        />
      ))}
    </div>
  );
};

export function pickSupportedAudioMimeType(): string | undefined {
  if (typeof MediaRecorder === 'undefined') return undefined;
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  for (const mime of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(mime)) return mime;
    } catch {
      // Ignore probe error
    }
  }
  return undefined;
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Не удалось прочитать аудиозапись.'));
      }
    };
    reader.onerror = () => reject(new Error('Ошибка чтения аудиозаписи.'));
    reader.readAsDataURL(blob);
  });
}
