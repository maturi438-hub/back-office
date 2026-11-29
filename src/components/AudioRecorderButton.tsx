import React, { useEffect, useRef, useState } from 'react';
import { Loader2, Mic, Square } from 'lucide-react';
import { transcribeAudioApi } from '../services/api';

interface AudioRecorderButtonProps {
  authToken: string | null;
  onTranscript: (text: string) => void;
  onError?: (message: string) => void;
  compact?: boolean;
  label?: string;
}

export const AudioRecorderButton: React.FC<AudioRecorderButtonProps> = ({
  authToken,
  onTranscript,
  onError,
  compact = false,
  label = 'Dictate',
}) => {
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [elapsed, setElapsed] = useState(0);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const stopTracks = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  const handleToggle = async () => {
    if (transcribing) return;

    if (recording && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setRecording(false);
      return;
    }

    if (!authToken) {
      onError?.('Please sign in to transcribe audio.');
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      onError?.('Microphone recording is not supported in this browser.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];

      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : 'audio/mp4';

      const recorder = new MediaRecorder(stream, { mimeType });
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        stopTracks();
        const recordedBlob = new Blob(chunksRef.current, { type: mimeType.split(';')[0] });
        chunksRef.current = [];
        if (recordedBlob.size === 0) {
          onError?.('No audio was captured. Please try speaking closer to the microphone.');
          return;
        }

        setTranscribing(true);
        try {
          const base64Audio = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => {
              const res = String(reader.result || '');
              const encoded = res.includes(',') ? res.split(',')[1] : res;
              resolve(encoded);
            };
            reader.onerror = () => reject(new Error('Failed to read recorded audio.'));
            reader.readAsDataURL(recordedBlob);
          });

          const { transcript } = await transcribeAudioApi(authToken, {
            base64Audio,
            mimeType: mimeType.split(';')[0],
          });

          if (!transcript) {
            onError?.('No speech detected in the recording.');
          } else {
            onTranscript(transcript);
          }
        } catch (err: unknown) {
          onError?.(err instanceof Error ? err.message : 'Audio transcription failed.');
        } finally {
          setTranscribing(false);
          setElapsed(0);
        }
      };

      recorder.start();
      setElapsed(0);
      setRecording(true);
      timerRef.current = window.setInterval(() => {
        setElapsed((prev) => prev + 1);
      }, 1000);
    } catch (err: unknown) {
      stopTracks();
      setRecording(false);
      onError?.(
        err instanceof Error && err.name === 'NotAllowedError'
          ? 'Microphone permission denied. Allow microphone access to transcribe speech.'
          : 'Unable to access microphone.',
      );
    }
  };

  const formattedTime = `0:${String(elapsed).padStart(2, '0')}`;

  return (
    <button
      type="button"
      onClick={handleToggle}
      disabled={transcribing}
      title={recording ? 'Stop recording and transcribe' : 'Record audio via microphone (gemini-3.5-transcribe)'}
      aria-label={recording ? 'Stop audio recording' : 'Record audio to transcribe'}
      className={`inline-flex items-center justify-center gap-1.5 rounded border transition-colors text-xs font-medium cursor-pointer disabled:opacity-60 ${
        recording
          ? 'bg-error-container border-error/50 text-on-error-container'
          : 'bg-surface-container-low border-outline-variant text-on-surface-variant hover:text-on-surface hover:border-primary'
      } ${compact ? 'px-2.5 py-1.5' : 'px-3 py-2'}`}
    >
      {transcribing ? (
        <>
          <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
          <span>Transcribing...</span>
        </>
      ) : recording ? (
        <>
          <Square className="w-3 h-3 fill-current" />
          <span className="font-mono tabular-nums">Stop {formattedTime}</span>
        </>
      ) : (
        <>
          <Mic className="w-3.5 h-3.5" />
          <span>{label}</span>
        </>
      )}
    </button>
  );
};
