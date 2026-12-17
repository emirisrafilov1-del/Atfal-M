import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
}

const WAVE_PATTERN = [
  32, 56, 44, 78, 92, 62, 48, 84, 70, 38, 66, 95, 58, 42, 74, 52, 36, 60,
];

export const VoiceBubblePlayer: React.FC<VoiceBubblePlayerProps> = ({
  audioDataUrl,
  durationSec = 1,
  isMine = false,
  isUstaz = false,
}) => {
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
    <div
      className={`flex items-center gap-2.5 py-1.5 px-2.5 rounded-xl border ${
        isMine
          ? 'bg-[#FFFDF2] dark:bg-amber-950/50 border-[#FDE047] dark:border-amber-700/70'
          : isUstaz
            ? 'bg-[#EFF6FF] dark:bg-slate-900/70 border-[#BFDBFE] dark:border-sky-800/70'
            : 'bg-[#F8FAFC] dark:bg-slate-900/70 border-[#E2E8F0] dark:border-slate-700'
      } min-w-[215px] max-w-full`}
    >
      <button
        type="button"
        onClick={togglePlay}
        aria-label={isPlaying ? 'Пауза' : 'Воспроизвести голосовое'}
        className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 border-2 cursor-pointer transition-transform active:scale-95 ${
          isMine
            ? 'bg-[#FFE135] border-[#0E2954] text-[#0E2954]'
            : 'bg-[#1D4ED8] border-[#0E2954]/80 text-white dark:bg-sky-500 dark:text-slate-950'
        }`}
      >
        {isPlaying ? (
          <Pause className="w-4 h-4 fill-current" />
        ) : (
          <Play className="w-4 h-4 fill-current ml-0.5" />
        )}
      </button>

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
          className="flex items-center gap-[3px] h-6 cursor-pointer select-none"
        >
          {WAVE_PATTERN.map((h, i) => {
            const filled = i < activeBars || (isPlaying && i === activeBars);
            return (
              <span
                key={i}
                style={{ height: `${Math.max(22, h)}%` }}
                className={`flex-1 rounded-full transition-colors ${
                  filled
                    ? isMine
                      ? 'bg-[#0E2954] dark:bg-amber-300'
                      : 'bg-[#1D4ED8] dark:bg-sky-400'
                    : 'bg-[#CBD5E1] dark:bg-slate-600'
                }`}
              />
            );
          })}
        </div>

        <div className="flex items-center justify-between text-[10.5px] font-bold text-[#475569] dark:text-slate-300">
          <span>
            {isPlaying || currentTime > 0
              ? `${formatVoiceDuration(currentTime)} / ${formatVoiceDuration(
                  totalDuration
                )}`
              : formatVoiceDuration(totalDuration)}
          </span>
          <button
            type="button"
            onClick={cycleRate}
            title="Скорость воспроизведения"
            className="px-1.5 py-0.5 rounded-md bg-white/80 dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-600 text-[10px] font-extrabold text-[#0E2954] dark:text-slate-200 cursor-pointer hover:bg-white"
          >
            {playbackRate}x
          </button>
        </div>
      </div>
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
