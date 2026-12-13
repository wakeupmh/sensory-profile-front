import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import '../../i18n';
import MoodTide from './MoodTide';

describe('MoodTide', () => {
  it('is an image with a summary and a hidden list of days', () => {
    render(<MoodTide data={[{ day: 1, average: 4 }, { day: 5, average: 2 }]} daysInMonth={30} average={3} />);
    const img = screen.getByRole('img');
    expect(img.getAttribute('aria-label')).toMatch(/2/);
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
  });
});
