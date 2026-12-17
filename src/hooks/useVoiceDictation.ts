import { useCallback, useEffect, useRef, useState } from 'react';
import i18n from '../i18n';
import { voiceNoteApi } from '../services/api';
import { useAuthContext } from '../context/AuthContext';
import { isAudioRecordingSupported, useAudioRecorder, type AudioRecording } from './useAudioRecorder';
import { createWorkletTap, isLiveCaptureSupported } from '../services/liveTranscription/audioTap';
import { startLiveSession, type LiveSession } from '../services/liveTranscription/liveSession';

export type DictationState = 'idle' | 'recording' | 'sending' | 'transcribing';

const POLL_INTERVAL_MS = 2000;
/**
 * Um ditado é uma frase, não um relato: passado disso algo travou, e é melhor
 * dizer isso do que deixar o botão girando para sempre.
 */
const POLL_TIMEOUT_MS = 90_000;
/** Uma oscilação de rede no meio do polling (comum no 4G) não deve perder o ditado. */
const MAX_POLL_ERRORS = 3;
/** The punctuation pass is a nicety: past this, the live text goes in as heard. */
const POLISH_TIMEOUT_MS = 10_000;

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
  /** O que já foi ouvido, ao vivo, enquanto a pessoa fala (vazio no envio por arquivo). */
  liveText: string;
  /** Há uma gravação que falhou no envio/transcrição e pode ser reenviada sem regravar. */
  canRetry: boolean;
  retry: () => Promise<void>;
  start: () => Promise<void>;
  stop: () => Promise<void>;
  cancel: () => void;
}

/**
 * "Falar em vez de digitar" para qualquer campo de texto.
 *
 * Caminho rápido (ao vivo): enquanto a pessoa fala, o áudio vai direto do
 * aparelho para o AWS Transcribe por um link assinado pelo servidor, e o
 * texto aparece conforme é ouvido. Ao parar, só falta a pontuação (alguns
 * segundos), e nenhum áudio fica guardado em lugar nenhum.
 *
 * Caminho de reserva (arquivo): a gravação completa é feita em paralelo o
 * tempo todo. Se o ao vivo falhar por qualquer motivo — sem suporte no
 * navegador, rede, permissão na AWS, conexão caindo no meio — essa gravação
 * é enviada e transcrita como antes. Nenhuma palavra depende só do ao vivo.
 *
 * Nunca pela Web Speech API do navegador: no Chrome ela manda o áudio para o
 * Google, um terceiro fora da nossa política de privacidade. O texto é
 * acrescentado ao campo, que continua editável o tempo todo.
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
  const [liveText, setLiveText] = useState('');
  const liveRef = useRef<{ session: LiveSession; context: AudioContext } | null>(null);

  const dropLive = useCallback(() => {
    const live = liveRef.current;
    liveRef.current = null;
    if (!live) return;
    live.session.abort();
    void live.context.close().catch(() => {});
  }, []);

  // Um ditado abandonado (folha fechada, componente desmontado) não deve
  // despejar texto num campo que já não existe nem manter o polling vivo.
  useEffect(() => {
    abandoned.current = false;
    return () => {
      abandoned.current = true;
      dropLive();
    };
  }, [dropLive]);

  const start = useCallback(async () => {
    abandoned.current = false;
    setError(null);
    lastRecording.current = null;
    setCanRetry(false);
    setLiveText('');
    dropLive();

    // Criado ainda dentro do toque, antes de qualquer await: o iOS só deixa
    // o áudio começar a partir de um gesto da pessoa.
    let context: AudioContext | null = null;
    if (isLiveCaptureSupported()) {
      try {
        context = new AudioContext();
        void context.resume().catch(() => {});
      } catch {
        context = null;
      }
    }

    const started = await recorder.start();
    const stream = started ? recorder.getStream() : null;
    if (!started || !context || !stream) {
      void context?.close().catch(() => {});
      if (started) setState('recording');
      return;
    }
    setState('recording');
    // O pedido de permissão do microfone pode ter suspendido o áudio (Safari).
    void context.resume().catch(() => {});

    try {
      const tap = await createWorkletTap(context, stream);
      const session = startLiveSession({
        tap,
        getUrl: async () => (await voiceNoteApi.startLive(await getTokenRef.current())).url,
        onText: (text) => {
          if (!abandoned.current) setLiveText(text);
        },
      });
      liveRef.current = { session, context };
    } catch {
      // Sem captura ao vivo neste aparelho: a gravação completa segue valendo.
      void context.close().catch(() => {});
    }
  }, [recorder, dropLive]);

  const cancel = useCallback(() => {
    abandoned.current = true;
    dropLive();
    recorder.cancel();
    setLiveText('');
    setState('idle');
  }, [recorder, dropLive]);

  const polish = useCallback(async (raw: string): Promise<string> => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), POLISH_TIMEOUT_MS);
    try {
      const { text } = await voiceNoteApi.polish(await getTokenRef.current(), raw, controller.signal);
      return text.trim() || raw;
    } catch {
      return raw;
    } finally {
      window.clearTimeout(timer);
    }
  }, []);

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
    const live = liveRef.current;
    liveRef.current = null;
    // O ao vivo termina primeiro: o resto do áudio sai antes de o microfone fechar.
    if (live) await live.session.endAudio();
    const recording = await recorder.stop();

    if (!live) {
      if (!recording) {
        setState('idle');
        setError(i18n.t('dictation.nothingRecorded'));
        return;
      }
      await send(recording);
      return;
    }

    setState('transcribing');
    const result = await live.session.result();
    void live.context.close().catch(() => {});
    if (abandoned.current) return;

    if (!result.ok) {
      // O ao vivo falhou em algum ponto: a gravação completa garante o texto.
      setLiveText('');
      if (!recording) {
        setState('idle');
        setError(i18n.t('dictation.nothingRecorded'));
        return;
      }
      await send(recording);
      return;
    }

    const heard = result.text.trim();
    if (!heard) {
      setLiveText('');
      lastRecording.current = recording;
      setCanRetry(recording !== null);
      setState('idle');
      setError(i18n.t('dictation.nothingHeard'));
      return;
    }

    const text = await polish(heard);
    if (abandoned.current) return;
    setLiveText('');
    onTextRef.current(text);
    setState('idle');
  }, [recorder, send, polish]);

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
    liveText,
    canRetry,
    retry,
    start,
    stop,
    cancel,
  };
}
