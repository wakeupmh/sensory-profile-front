import { useCallback, useEffect, useRef, useState } from 'react';
import i18n from '../i18n';
import { voiceNoteApi } from '../services/api';
import { useAuthContext } from '../context/AuthContext';
import { isAudioRecordingSupported, useAudioRecorder, type AudioRecording } from './useAudioRecorder';

export type DictationState = 'idle' | 'recording' | 'sending' | 'transcribing';

const POLL_INTERVAL_MS = 2000;
/**
 * Um ditado é uma frase, não um relato: passado disso algo travou, e é melhor
 * dizer isso do que deixar o botão girando para sempre.
 */
const POLL_TIMEOUT_MS = 90_000;
/** Uma oscilação de rede no meio do polling (comum no 4G) não deve perder o ditado. */
const MAX_POLL_ERRORS = 3;

/**
 * O Safari do iOS às vezes rotula um áudio AAC como `video/mp4` ou `audio/x-m4a`;
 * o servidor só aceita tipos de áudio, e o conteúdo é o mesmo.
 */
export function normalizeAudioMime(mime: string): string {
  const base = mime.split(';')[0].trim().toLowerCase();
  if (base === 'video/mp4' || base === 'audio/x-m4a' || base === 'audio/m4a') return 'audio/mp4';
  return base || 'audio/webm';
}

export interface UseVoiceDictation {
  isSupported: boolean;
  state: DictationState;
  /** Segundos gravados; só significativo enquanto `state === 'recording'`. */
  seconds: number;
  error: string | null;
  /** Há uma gravação que falhou no envio/transcrição e pode ser reenviada sem regravar. */
  canRetry: boolean;
  retry: () => Promise<void>;
  start: () => Promise<void>;
  stop: () => Promise<void>;
  cancel: () => void;
}

/**
 * "Falar em vez de digitar" para qualquer campo de texto: grava, envia,
 * transcreve no servidor e entrega o texto em `onText`.
 *
 * Transcreve no backend (AWS Transcribe) e não pela Web Speech API do
 * navegador — que no Chrome envia o áudio para servidores do Google, um
 * terceiro que não está na nossa política de privacidade. O custo é não haver
 * texto parcial ao vivo: o texto chega de uma vez, alguns segundos depois de
 * parar. Por isso o campo continua editável o tempo todo, e o texto é
 * acrescentado ao que já estava lá em vez de substituí-lo.
 */
export function useVoiceDictation(onText: (text: string) => void): UseVoiceDictation {
  const { getToken } = useAuthContext();
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;

  const onTextRef = useRef(onText);
  onTextRef.current = onText;

  const recorder = useAudioRecorder();
  const [state, setState] = useState<DictationState>('idle');
  const [error, setError] = useState<string | null>(null);
  const abandoned = useRef(false);
  const lastRecording = useRef<AudioRecording | null>(null);
  const [canRetry, setCanRetry] = useState(false);

  // Um ditado abandonado (folha fechada, componente desmontado) não deve
  // despejar texto num campo que já não existe nem manter o polling vivo.
  useEffect(() => {
    abandoned.current = false;
    return () => {
      abandoned.current = true;
    };
  }, []);

  const start = useCallback(async () => {
    abandoned.current = false;
    setError(null);
    lastRecording.current = null;
    setCanRetry(false);
    const started = await recorder.start();
    if (started) setState('recording');
  }, [recorder]);

  const cancel = useCallback(() => {
    abandoned.current = true;
    recorder.cancel();
    setState('idle');
  }, [recorder]);

  const send = useCallback(async (recording: AudioRecording) => {
    const fail = (message: string) => {
      lastRecording.current = recording;
      setCanRetry(true);
      setState('idle');
      setError(message);
    };

    setError(null);
    setCanRetry(false);
    setState('sending');
    let note: { id: string };
    try {
      const mimeType = normalizeAudioMime(recording.mimeType);
      const token = await getTokenRef.current();
      const created = await voiceNoteApi.create(token, mimeType, recording.blob.size);
      note = created.note;
      await voiceNoteApi.uploadAudio(created.uploadUrl, recording.blob, mimeType);
      await voiceNoteApi.startTranscription(token, note.id);
    } catch {
      fail(i18n.t('dictation.transcriptionNetworkError'));
      return;
    }

    setState('transcribing');
    const deadline = Date.now() + POLL_TIMEOUT_MS;
    let pollErrors = 0;
    for (;;) {
      if (abandoned.current) return;
      await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
      if (abandoned.current) return;

      let current;
      try {
        current = await voiceNoteApi.get(await getTokenRef.current(), note.id);
        pollErrors = 0;
      } catch {
        pollErrors += 1;
        if (pollErrors >= MAX_POLL_ERRORS) {
          fail(i18n.t('dictation.transcriptionNetworkError'));
          return;
        }
        continue;
      }
      if (current.status === 'ready' && current.transcript) {
        lastRecording.current = null;
        onTextRef.current(current.transcript);
        setState('idle');
        return;
      }
      if (current.status === 'failed') {
        fail(current.error ?? i18n.t('dictation.transcriptionFailed'));
        return;
      }
      if (Date.now() > deadline) {
        fail(i18n.t('dictation.transcriptionTimeout'));
        return;
      }
    }
  }, []);

  const stop = useCallback(async () => {
    const recording = await recorder.stop();
    if (!recording) {
      setState('idle');
      setError(i18n.t('dictation.nothingRecorded'));
      return;
    }
    await send(recording);
  }, [recorder, send]);

  const retry = useCallback(async () => {
    const recording = lastRecording.current;
    if (!recording) return;
    abandoned.current = false;
    await send(recording);
  }, [send]);

  return {
    isSupported: isAudioRecordingSupported(),
    state,
    seconds: recorder.seconds,
    error: error ?? recorder.error,
    canRetry,
    retry,
    start,
    stop,
    cancel,
  };
}
