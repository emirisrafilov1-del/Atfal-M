import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Mic, Pause, Play } from 'lucide-react';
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
  24, 42, 34, 68, 86, 54, 38, 92, 74, 46,
  30, 58, 82, 96, 62, 44, 70, 88, 52, 36,
  64, 78, 48, 32, 60, 84, 56, 40, 66, 38,
];

export const AUDIO_RECORDING_CONSTRAINTS: MediaTrackConstraints = {
  echoCancellation: true,
  noiseSuppression: true,
  autoGainControl: true,
  channelCount: 1,
  sampleRate: 48000,
};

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
    setAudioError(false);
    setCurrentTime(0);
    setIsPlaying(false);
    if (audioRef.current) {
      try {
        audioRef.current.pause();
      } catch {
        // Ignore cleanup errors
      }
      unregisterActiveAudio(audioRef.current, onForcedPause);
      audioRef.current = null;
    }
  }, [audioDataUrl, onForcedPause]);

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
    audio.preload = 'auto';
    audio.preservesPitch = true;
    audio.playbackRate = playbackRate;
    audio.onloadedmetadata = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0.2) {
        setTotalDuration(audio.duration);
      }
    };
    audio.ontimeupdate = () => {
      setCurrentTime(audio.currentTime || 0);
      if (Number.isFinite(audio.duration) && audio.duration > 0.2) {
        setTotalDuration(audio.duration);
      }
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
      audio.preservesPitch = true;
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
    const clampedRatio = Math.max(0, Math.min(1, ratio));
    const targetDur =
      Number.isFinite(audio.duration) && audio.duration > 0.2
        ? audio.duration
        : totalDuration;
    const nextTime = Math.max(0, Math.min(targetDur, clampedRatio * targetDur));
    try {
      audio.currentTime = nextTime;
    } catch {
      // Some browsers reject seeks before metadata finishes
    }
    setCurrentTime(nextTime);
  };

  const cycleRate = () => {
    const next: 1 | 1.5 | 2 =
      playbackRate === 1 ? 1.5 : playbackRate === 1.5 ? 2 : 1;
    setPlaybackRate(next);
    if (audioRef.current) {
      audioRef.current.preservesPitch = true;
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
      <div className="text-xs font-semibold text-rose-600 dark:text-rose-400 py-2 px-1">
        Не удалось воспроизвести голосовое сообщение
      </div>
    );
  }

  return (
    <div className="flex items-center gap-3 py-1.5 px-0.5 min-w-[248px] sm:min-w-[292px] w-full max-w-[340px]">
      <motion.button
        type="button"
        whileHover={prefersReduced ? undefined : { scale: 1.07 }}
        whileTap={prefersReduced ? undefined : { scale: 0.9 }}
        transition={{ type: 'spring', stiffness: 500, damping: 24 }}
        onClick={togglePlay}
        aria-label={isPlaying ? 'Пауза' : 'Воспроизвести голосовое'}
        style={isMine ? { backgroundColor: frameColorHex } : undefined}
        className={`w-12 h-12 rounded-full flex items-center justify-center shrink-0 cursor-pointer border-2 transition-shadow shadow-sm ${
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
              <Pause className="w-5 h-5 fill-current" />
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
              <Play className="w-5 h-5 fill-current" />
            </motion.span>
          )}
        </AnimatePresence>
      </motion.button>

      <div className="flex-1 min-w-0 space-y-1.5">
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
          className="flex items-center gap-[2px] h-9 cursor-pointer select-none touch-manipulation"
        >
          {WAVE_PATTERN.map((h, i) => {
            const filled = i < activeBars || (isPlaying && i === activeBars);
            return (
              <motion.span
                key={i}
                animate={
                  isPlaying && !prefersReduced
                    ? {
                        scaleY: [1, 0.72 + (i % 4) * 0.12, 1],
                      }
                    : { scaleY: 1 }
                }
                transition={
                  isPlaying && !prefersReduced
                    ? {
                        duration: 0.44 + (i % 3) * 0.12,
                        repeat: Infinity,
                        repeatType: 'reverse',
                        delay: i * 0.02,
                      }
                    : { duration: 0.15 }
                }
                style={{ height: `${Math.max(22, h)}%`, originY: 0.5 }}
                className={`flex-1 min-w-[2.5px] rounded-full transition-colors ${
                  filled
                    ? isMine
                      ? 'bg-[#1D4ED8] dark:bg-amber-300'
                      : 'bg-[#0E2954] dark:bg-sky-400'
                    : isMine
                      ? 'bg-[#1D4ED8]/28 dark:bg-slate-600'
                      : 'bg-[#0E2954]/22 dark:bg-slate-600'
                }`}
              />
            );
          })}
        </div>

        <div className="flex items-center justify-between gap-2 text-[11px] font-bold font-mono-tabular text-[#475569] dark:text-slate-300">
          <div className="flex items-center gap-1.5 min-w-0">
            <Mic className="w-3 h-3 shrink-0 opacity-75" />
            <span className="truncate">
              {isPlaying || currentTime > 0
                ? `${formatVoiceDuration(currentTime)} / ${formatVoiceDuration(
                    totalDuration
                  )}`
                : formatVoiceDuration(totalDuration)}
            </span>
          </div>
          <motion.button
            type="button"
            whileTap={prefersReduced ? undefined : { scale: 0.9 }}
            onClick={cycleRate}
            title="Скорость воспроизведения"
            className="px-2 py-0.5 rounded-full border border-[#0E2954]/25 dark:border-slate-600 bg-[#FFFDF5] dark:bg-slate-800 text-[10.5px] font-extrabold text-[#0E2954] dark:text-slate-200 cursor-pointer hover:bg-[#FFE135]/50 dark:hover:bg-slate-700 transition-colors shrink-0"
          >
            {playbackRate}×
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
    Array.from({ length: 16 }, () => 0.22)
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
      analyser.fftSize = 64;
      source.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);

      const tick = () => {
        analyser.getByteFrequencyData(data);
        const next: number[] = [];
        for (let i = 0; i < 16; i++) {
          const val = data[i % data.length] || 0;
          next.push(Math.max(0.18, Math.min(1, val / 160)));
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
    <div className="flex items-center gap-[3px] h-6 px-1" aria-hidden="true">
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
    'audio/ogg;codecs=opus',
    'audio/mp4',
    'audio/webm',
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
