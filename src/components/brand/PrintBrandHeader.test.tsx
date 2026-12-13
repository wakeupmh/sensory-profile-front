import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import PrintBrandHeader, { buildPrintFooterCss } from './PrintBrandHeader';

describe('PrintBrandHeader', () => {
  it('mostra marca, criança, período e data de geração', () => {
    render(<PrintBrandHeader title="Relatório" childName="Leo" period="01/11/2026 – 30/11/2026" generatedAt={new Date(2026, 11, 13, 10, 0)} />);
    const header = screen.getByTestId('print-brand-header');
    expect(header.querySelector('svg')).not.toBeNull();
    expect(header.textContent).toContain('Vela');
    expect(header.textContent).toContain('Leo');
    expect(header.textContent).toContain('01/11/2026 – 30/11/2026');
    expect(header.textContent).toMatch(/13\/12\/2026|12\/13\/26|13\/12\/26/);
  });

  it('rodapé usa contadores de página e escapa aspas', () => {
    const css = buildPrintFooterCss('Gerado "x"\nem', 'Página', 'de');
    expect(css).toContain('counter(page)');
    expect(css).toContain('counter(pages)');
    expect(css).toContain('"Gerado \\"x\\" em"');
  });
});
