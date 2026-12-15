import type { Instrument } from './types';
import { atec } from './atec';

/**
 * Questionários suportados pelo app. Instrumentos removidos (Perfil Sensorial 2,
 * M-CHAT) não aparecem mais: avaliações antigas deles são ocultadas, não apagadas.
 */
export const instruments: Record<string, Instrument> = {
  [atec.id]: atec,
};

export type InstrumentId = string;

export const DEFAULT_INSTRUMENT_ID: InstrumentId = atec.id;

/** true só para instrumentos ainda suportados; id ausente conta como não suportado. */
export const isInstrumentSupported = (id?: string | null): boolean =>
  !!id && Object.prototype.hasOwnProperty.call(instruments, id);

export const getInstrument = (id?: string | null): Instrument => {
  if (id && instruments[id]) return instruments[id];
  return instruments[DEFAULT_INSTRUMENT_ID];
};

export const listInstruments = (): Instrument[] => Object.values(instruments);

export const findSectionByItemId = (
  instrument: Instrument,
  itemId: number,
): string | null => {
  for (const section of instrument.sections) {
    if (section.items.some((i) => i.id === itemId)) return section.key;
  }
  return null;
};

export * from './types';
