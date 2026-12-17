import { test, expect } from './fixtures';
import { decodeMessage, encodeMessage } from '../../src/services/liveTranscription/eventStream';

// A real browser, a fake microphone (Chromium's test tone) and a fake
// Transcribe: proves the worklet captures, the audio is resampled and framed
// the way AWS reads it, and the live text lands in the field.
test.use({
  permissions: ['microphone'],
  launchOptions: { args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] },
});

const TRANSCRIBE = 'wss://transcribestreaming.test.example:8443/stream-transcription-websocket';

function transcriptEvent(id: string, text: string, partial: boolean): Buffer {
  const body = new TextEncoder().encode(
    JSON.stringify({ Transcript: { Results: [{ ResultId: id, IsPartial: partial, Alternatives: [{ Transcript: text }] }] } }),
  );
  return Buffer.from(encodeMessage({ ':message-type': 'event', ':event-type': 'TranscriptEvent', ':content-type': 'application/json' }, body));
}

test('live dictation: words appear while speaking and the polished text fills the field', async ({ page, api }) => {
  void api;
  const audio = { messages: 0, bytes: 0, ended: false, badFrames: 0, peak: 0 };

  await page.route('http://localhost:3000/api/voice-notes/live', (route) =>
    route.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data: { url: TRANSCRIBE, sampleRate: 16000, expiresAt: 'z' } }) }),
  );
  let polished = '';
  await page.route('http://localhost:3000/api/voice-notes/polish', async (route) => {
    polished = (route.request().postDataJSON() as { text: string }).text;
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data: { text: 'Brincou bem no parque.' } }) });
  });
  // The file path must never be used when live works.
  let uploaded = false;
  await page.route('http://localhost:3000/api/voice-notes', (route) => {
    uploaded = true;
    return route.fulfill({ status: 500 });
  });

  await page.routeWebSocket(TRANSCRIBE, (ws) => {
    ws.onMessage((message) => {
      try {
        const frame = decodeMessage(new Uint8Array(message as Buffer));
        if (frame.headers[':event-type'] !== 'AudioEvent') return;
        audio.messages += 1;
        if (frame.body.length === 0) {
          audio.ended = true;
          ws.send(transcriptEvent('a', 'brincou bem no parque', false));
          void ws.close({ code: 1000 });
          return;
        }
        audio.bytes += frame.body.length;
        const view = new DataView(frame.body.buffer, frame.body.byteOffset, frame.body.byteLength);
        for (let i = 0; i + 1 < frame.body.length; i += 2) audio.peak = Math.max(audio.peak, Math.abs(view.getInt16(i, true)));
        if (audio.messages === 5) ws.send(transcriptEvent('a', 'brincou bem', true));
      } catch {
        audio.badFrames += 1;
      }
    });
  });

  await page.goto('/logs');
  await page.getByRole('button', { name: 'Novo registro' }).click();
  const sheet = page.getByRole('dialog', { name: 'Registro rápido' });
  await sheet.getByRole('button', { name: /Humor/ }).click();
  await sheet.getByRole('button', { name: 'Bem', exact: true }).click();
  await page.getByRole('button', { name: 'Adicionar detalhes' }).click();
  const form = page.getByRole('dialog');

  await form.getByRole('button', { name: /Ditar/i }).click();
  // The partial text shows up while still recording.
  await expect(form.getByTestId('dictate-live')).toHaveText('brincou bem', { timeout: 10_000 });
  if (process.env.DICTATION_SHOT) await page.screenshot({ path: process.env.DICTATION_SHOT });
  await page.waitForTimeout(800);
  await form.getByRole('button', { name: /Parar/i }).click();

  await expect(form.getByPlaceholder('Anotações adicionais (opcional)…')).toHaveValue(/Brincou bem no parque\./, { timeout: 10_000 });
  expect(polished).toBe('brincou bem no parque');
  expect(uploaded).toBe(false);
  expect(audio.badFrames).toBe(0);
  expect(audio.ended).toBe(true);
  // 16 kHz 16-bit: about 32 000 bytes a second, sent in 100 ms (3 200-byte) frames.
  expect(audio.bytes).toBeGreaterThan(32_000 * 0.5);
  expect(audio.bytes % 2).toBe(0);
  // The fake microphone plays a tone: real signal went through, not silence.
  expect(audio.peak).toBeGreaterThan(1000);
});

test('when the live link is refused, dictation falls back to uploading the recording', async ({ page, api }) => {
  void api;
  await page.route('http://localhost:3000/api/voice-notes/live', (route) => route.fulfill({ status: 503, body: '{}' }));
  await page.route('http://localhost:3000/api/voice-notes', (route) =>
    route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ success: true, data: { note: { id: 'v1' }, uploadUrl: 'http://localhost:3000/s3-put' } }) }),
  );
  await page.route('http://localhost:3000/s3-put', (route) => route.fulfill({ status: 200 }));
  await page.route('http://localhost:3000/api/voice-notes/v1/transcribe', (route) =>
    route.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data: { id: 'v1', status: 'transcribing' } }) }),
  );
  await page.route('http://localhost:3000/api/voice-notes/v1', (route) =>
    route.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data: { id: 'v1', status: 'ready', transcript: 'Veio do arquivo.' } }) }),
  );

  await page.goto('/logs');
  await page.getByRole('button', { name: 'Novo registro' }).click();
  const sheet = page.getByRole('dialog', { name: 'Registro rápido' });
  await sheet.getByRole('button', { name: /Humor/ }).click();
  await sheet.getByRole('button', { name: 'Bem', exact: true }).click();
  await page.getByRole('button', { name: 'Adicionar detalhes' }).click();
  const form = page.getByRole('dialog');

  await form.getByRole('button', { name: /Ditar/i }).click();
  await page.waitForTimeout(1500);
  await form.getByRole('button', { name: /Parar/i }).click();
  await expect(form.getByPlaceholder('Anotações adicionais (opcional)…')).toHaveValue(/Veio do arquivo\./, { timeout: 15_000 });
});
