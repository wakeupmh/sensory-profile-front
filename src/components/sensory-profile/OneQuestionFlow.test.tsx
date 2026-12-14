import { describe, expect, it, beforeEach, vi } from 'vitest';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import '../../i18n';
import SensoryAnswerModes, { ANSWER_MODE_KEY, readAnswerMode } from './OneQuestionFlow';
import useFormData from './useFormData';
import type { FormData } from './types';

// Dictation needs the auth session; not what this test is about.
vi.mock('../design-system/DictateButton', () => ({ default: () => null }));

const setup = () => {
  const { result } = renderHook(() => useFormData());
  const first = Object.keys(result.current.formData.sections)[0];
  const ui = () => (
    <SensoryAnswerModes
      formData={result.current.formData as FormData}
      updateItemResponse={result.current.updateItemResponse}
      updateFormData={result.current.updateFormData}
    />
  );
  const view = render(ui());
  const rerender = () => view.rerender(ui());
  return { result, first, rerender };
};

describe('SensoryAnswerModes', { timeout: 30000 }, () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.dataset.reducedMotion = 'true';
  });

  it('defaults to list mode on wide screens and one-question on narrow ones', () => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1024 });
    expect(readAnswerMode()).toBe('list');
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 400 });
    expect(readAnswerMode()).toBe('one');
    localStorage.setItem(ANSWER_MODE_KEY, 'list');
    expect(readAnswerMode()).toBe('list');
  });

  it('persists the toggle', () => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1024 });
    setup();
    fireEvent.click(screen.getByRole('button', { name: /uma pergunta por vez|one question at a time/i }));
    expect(localStorage.getItem(ANSWER_MODE_KEY)).toBe('one');
    expect(screen.getByTestId('one-question-flow')).toBeTruthy();
  });

  it('answering by click and by number key writes to the shared form state', () => {
    localStorage.setItem(ANSWER_MODE_KEY, 'one');
    const { result, first, rerender } = setup();
    const radios = screen.getAllByRole('radio');
    act(() => {
      fireEvent.click(radios[radios.length - 1]);
    });
    rerender();
    const firstItem = result.current.formData.sections[first].items[0];
    expect(firstItem.response).toBeTruthy();

    // Move to the next question and answer with the keyboard.
    const flow = screen.getByTestId('one-question-flow');
    act(() => {
      fireEvent.keyDown(flow, { key: 'ArrowRight' });
    });
    act(() => {
      fireEvent.keyDown(flow, { key: '2' });
    });
    rerender();
    const second = result.current.formData.sections[first].items[1];
    expect(screen.getAllByRole('radio')[1].getAttribute('aria-checked')).toBe('true');
    expect(second.response).toBeTruthy();
    expect(result.current.formData.sections[first].rawScore).toBeGreaterThan(0);
  });
});
