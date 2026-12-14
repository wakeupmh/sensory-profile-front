import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n, { loadAppStrings } from '../i18n';
import {
  COMFORT_EVENT,
  COMFORT_KEY,
  applyComfort,
  applyComfortAttributes,
  isComfortSilent,
  writeComfort,
} from './comfort';
import { confirmTap } from './haptics';

const ORIGINAL_SKY_HINT = 'Arraste a vela ou toque no mar';
const LITERAL_SKY_HINT = 'Arraste o controle ou toque numa opção';

describe('Conforto: atributos no <html>', () => {
  afterEach(() => {
    document.documentElement.removeAttribute('data-comfort-calm-colors');
    document.documentElement.removeAttribute('data-comfort-silent');
    document.documentElement.removeAttribute('data-comfort-literal');
  });

  it('põe e tira cada atributo conforme a preferência', () => {
    const root = document.documentElement;
    applyComfortAttributes({ calmColors: true, silent: true, literal: true }, root);
    expect(root).toHaveAttribute('data-comfort-calm-colors');
    expect(root).toHaveAttribute('data-comfort-silent');
    expect(root).toHaveAttribute('data-comfort-literal');

    applyComfortAttributes({ calmColors: false, silent: false, literal: false }, root);
    expect(root).not.toHaveAttribute('data-comfort-calm-colors');
    expect(root).not.toHaveAttribute('data-comfort-silent');
    expect(root).not.toHaveAttribute('data-comfort-literal');
  });
});

describe('Conforto: preferências salvas', () => {
  beforeEach(() => {
    localStorage.clear();
    applyComfort({ calmColors: false, silent: false, literal: false });
  });

  it('writeComfort grava em vela.comfort, aplica e avisa', () => {
    const listener = vi.fn();
    window.addEventListener(COMFORT_EVENT, listener);

    writeComfort({ silent: true });

    expect(JSON.parse(localStorage.getItem(COMFORT_KEY) ?? '{}')).toEqual({ calmColors: false, silent: true, literal: false });
    expect(isComfortSilent()).toBe(true);
    expect(document.documentElement).toHaveAttribute('data-comfort-silent');
    expect(listener).toHaveBeenCalled();
    window.removeEventListener(COMFORT_EVENT, listener);
  });

  it('"Sem som e sem vibração" faz o toque de confirmação não vibrar', () => {
    const vibrate = vi.fn();
    Object.defineProperty(navigator, 'vibrate', { configurable: true, writable: true, value: vibrate });

    writeComfort({ silent: true });
    confirmTap();
    expect(vibrate).not.toHaveBeenCalled();

    writeComfort({ silent: false });
    confirmTap();
    expect(vibrate).toHaveBeenCalledTimes(1);
    Object.defineProperty(navigator, 'vibrate', { configurable: true, writable: true, value: undefined });
  });
});

describe('Conforto: linguagem literal', () => {
  beforeAll(async () => {
    await i18n.changeLanguage('pt-BR');
  });
  beforeEach(() => {
    localStorage.clear();
    applyComfort({ calmColors: false, silent: false, literal: false });
  });
  afterEach(() => {
    applyComfort({ calmColors: false, silent: false, literal: false });
  });

  it('liga e desliga sem recarregar a página', () => {
    expect(i18n.t('sky.hint')).toBe(ORIGINAL_SKY_HINT);

    writeComfort({ literal: true });
    expect(i18n.t('sky.hint')).toBe(LITERAL_SKY_HINT);
    // A marca não muda.
    expect(i18n.t('brand.name')).toBe('Vela');

    writeComfort({ literal: false });
    expect(i18n.t('sky.hint')).toBe(ORIGINAL_SKY_HINT);
  });

  it('um extra carregado depois não apaga o texto literal', async () => {
    writeComfort({ literal: true });
    await loadAppStrings(['pt-BR']);
    expect(i18n.t('carer.hint')).toBe('Arraste o controle ou toque numa opção');
    expect(i18n.t('carer.levels.l1')).toBe('Dia muito difícil');
  });

  it('desligar devolve os textos do extra também', async () => {
    await loadAppStrings(['pt-BR']);
    expect(i18n.t('carer.hint')).toBe('Arraste a vela ou toque no mar');
    writeComfort({ literal: true });
    writeComfort({ literal: false });
    expect(i18n.t('carer.hint')).toBe('Arraste a vela ou toque no mar');
  });

  it('vale para o inglês quando o idioma troca', async () => {
    writeComfort({ literal: true });
    await i18n.changeLanguage('en-US');
    await loadAppStrings(['en-US']);
    expect(i18n.t('sky.hint')).toBe('Drag the control or tap an option');
    writeComfort({ literal: false });
    expect(i18n.t('sky.hint')).toBe('Drag the sail or tap the sea');
    await i18n.changeLanguage('pt-BR');
  });
});
