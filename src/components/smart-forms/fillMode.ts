export type FillMode = 'simple' | 'chat' | 'classic';
export const FILL_MODE_KEY = 'vela.smartForms.fillMode';
export const FILL_MODES: FillMode[] = ['simple', 'chat', 'classic'];

export function readSavedFillMode(): FillMode | null {
  try {
    const saved = localStorage.getItem(FILL_MODE_KEY);
    return FILL_MODES.includes(saved as FillMode) ? (saved as FillMode) : null;
  } catch {
    return null;
  }
}
