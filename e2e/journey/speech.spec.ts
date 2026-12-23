import { test, expect, CHILD } from './fixtures';
import { decodeMessage, encodeMessage } from '../../src/services/liveTranscription/eventStream';

// "Conta pra Vela" from end to end: a fake microphone, a fake Transcribe and a fake
// sorter. Nothing may be saved before the caregiver says yes.
const SHOTS = process.env.SPEECH_SHOTS;
test.use({
  permissions: ['microphone'],
  launchOptions: { args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] },
  ...(SHOTS ? { viewport: { width: 402, height: 874 }, deviceScaleFactor: 2, video: { mode: 'on' as const, size: { width: 402, height: 874 } } } : {}),
});

const TRANSCRIBE = 'wss://transcribestreaming.test.example:8443/stream-transcription-websocket';
const SPEECH = 'Dormiu mal, não quis almoço, dei dipirona às 8. A escola pediu o laudo até sexta. No fim riu muito no banho.';

test('talk, check, save: each thing said goes to its place', async ({ page, api }) => {
  const shot = async (name: string) => {
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` });
  };
  const json = (data: unknown) => ({ contentType: 'application/json', body: JSON.stringify({ success: true, data }) });
  const saved: string[] = [];
  await page.route('http://localhost:3000/api/voice-notes/live', (r) => r.fulfill(json({ url: TRANSCRIBE, sampleRate: 16000, expiresAt: 'z' })));
  await page.route('http://localhost:3000/api/voice-notes/polish', (r) => r.fulfill(json({ text: SPEECH })));
  await page.route('http://localhost:3000/api/voice-notes/sort', async (r) => {
    const { today } = r.request().postDataJSON() as { today: string };
    const friday = new Date(`${today}T12:00:00Z`);
    do friday.setUTCDate(friday.getUTCDate() + 1); while (friday.getUTCDay() !== 5);
    if (SHOTS) await new Promise((done) => setTimeout(done, 1800));
    await r.fulfill(json({
      items: [
        { kind: 'log', logType: 'sleep', quote: 'Dormiu mal', date: today, time: null, data: { quality: 1 } },
        { kind: 'log', logType: 'food', quote: 'não quis almoço', date: today, time: null, data: { meal: 'almoco', refused: ['almoço'] } },
        { kind: 'reminder', quote: 'A escola pediu o laudo até sexta', title: 'Entregar o laudo na escola', date: friday.toISOString().slice(0, 10), time: null },
        { kind: 'moment', quote: 'No fim riu muito no banho' },
      ],
      rest: ['dei dipirona às 8'],
    }));
  });
  for (const path of ['reminders', 'me/bottles']) {
    await page.route(`http://localhost:3000/api/${path}`, async (r) => {
      if (r.request().method() !== 'POST') return r.fallback();
      saved.push(path);
      await r.fulfill(json({ id: 'x' }));
    });
  }
  await page.routeWebSocket(TRANSCRIBE, (ws) => {
    let frames = 0;
    const words = SPEECH.toLowerCase().split(' ');
    const say = (text: string, partial: boolean) =>
      ws.send(Buffer.from(encodeMessage(
        { ':message-type': 'event', ':event-type': 'TranscriptEvent', ':content-type': 'application/json' },
        new TextEncoder().encode(JSON.stringify({ Transcript: { Results: [{ ResultId: 'a', IsPartial: partial, Alternatives: [{ Transcript: text }] }] } })),
      )));
    ws.onMessage((message) => {
      const frame = decodeMessage(new Uint8Array(message as Buffer));
      if (frame.headers[':event-type'] !== 'AudioEvent') return;
      if (frame.body.length === 0) {
        say(SPEECH.toLowerCase(), false);
        void ws.close({ code: 1000 });
        return;
      }
      frames += 1;
      if (frames % 2 === 0) say(words.slice(0, frames / 2).join(' '), true);
    });
  });

  // The day already has a night of sleep: the card must say so.
  const now = await page.evaluate(() => new Date().toISOString());
  api.logs.push({ id: 'old', childId: CHILD.id, logType: 'sleep', occurredAt: now, data: { quality: 3 }, notes: null, createdAt: now, updatedAt: now, attachments: [] });

  await page.goto('/dashboard');
  await page.getByRole('link', { name: 'Contar' }).first().waitFor();
  if (SHOTS) await page.waitForTimeout(1500);
  await shot('0-inicio');
  await page.getByRole('navigation', { name: 'Navegação inferior' }).getByRole('link', { name: 'Contar' }).click();
  await page.getByRole('button', { name: 'Toque e fale' }).waitFor();
  if (SHOTS) await page.waitForTimeout(700);
  await shot('1-falar');
  await page.getByRole('button', { name: 'Toque e fale' }).click();
  await expect(page.getByTestId('speech-live')).toContainText('dormiu mal', { timeout: 10_000 });
  if (SHOTS) await page.waitForTimeout(4200);
  await shot('2-ouvindo');
  await page.getByRole('button', { name: 'Toque para terminar' }).click();

  const save = page.getByRole('button', { name: 'Guardar 4 itens' });
  await expect(save).toBeVisible({ timeout: 10_000 });
  await expect(page.getByText('dei dipirona às 8')).toBeVisible();
  await expect(page.getByText(/Este dia já tem: Boa/)).toHaveCount(1);
  expect(api.createdLogs).toHaveLength(0);
  expect(saved).toEqual([]);
  if (SHOTS) await page.waitForTimeout(1200);
  await shot('3-conferir');
  if (SHOTS) {
    await save.scrollIntoViewIfNeeded();
    await page.mouse.wheel(0, 800);
    await page.waitForTimeout(1200);
    await shot('3b-conferir');
    await page.mouse.wheel(0, -2000);
    await page.getByRole('button', { name: 'Ajustar Sono' }).click();
    await page.waitForTimeout(1000);
    await shot('4-ajustar');
    await page.getByRole('button', { name: 'Pronto com Sono' }).click();
  }

  await save.click();
  await expect(page.getByRole('heading', { name: 'Guardado' })).toBeVisible();
  if (SHOTS) await page.waitForTimeout(900);
  await shot('5-guardado');
  expect(api.createdLogs.map((l) => l.logType)).toEqual(['sleep', 'food']);
  expect(api.createdLogs[0]).toMatchObject({ childId: CHILD.id, notes: 'Dormiu mal\ndei dipirona às 8' });
  expect(saved).toEqual(['reminders', 'me/bottles']);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
