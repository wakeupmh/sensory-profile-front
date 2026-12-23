import { describe, it, expect } from 'vitest';
import { PRIMARY_ITEMS, MORE_GROUPS, isNavItemActive } from './navConfig';

const tabFor = (pathname: string) => PRIMARY_ITEMS.filter((i) => isNavItemActive(pathname, i)).map((i) => i.path);
const activeFor = (pathname: string) => MORE_GROUPS.flatMap((g) => g.items).filter((i) => isNavItemActive(pathname, i)).map((i) => i.path);
const moreItems = () => MORE_GROUPS.flatMap((g) => g.items);

describe('navConfig', () => {
  it('marca apenas um item do menu por rota', () => {
    for (const p of [
      '/shared', '/shared/children', '/shared/children/1', '/assessments', '/assessment/new',
      '/assessment/1/report', '/anamneses', '/anamnese/new', '/papeis', '/papeis/pacote', '/evolucao',
    ]) {
      expect(activeFor(p)).toHaveLength(1);
    }
  });
  it('não confunde /shared com /shared/children', () => {
    expect(activeFor('/shared')).toEqual(['/shared']);
    expect(activeFor('/shared/anamnese/1')).toEqual(['/shared']);
    expect(activeFor('/shared/children/9')).toEqual(['/shared/children']);
  });
  it('avaliações fica no menu Mais (Saúde) e cobre lista, nova e detalhe', () => {
    const health = MORE_GROUPS.find((g) => g.id === 'health');
    expect(health?.items.map((i) => i.path)).toContain('/assessments');
    expect(activeFor('/assessments')).toEqual(['/assessments']);
    expect(activeFor('/assessment/new')).toEqual(['/assessments']);
  });
  it('início só na rota exata', () => {
    expect(tabFor('/dashboard')).toEqual(['/dashboard']);
    expect(tabFor('/dashboardx')).toEqual([]);
  });
  it('três abas: Início, Contar e a criança', () => {
    expect(PRIMARY_ITEMS.map((i) => i.path)).toEqual(['/dashboard', '/falar', '/children']);
  });
  it('tudo que é da criança acende a aba dela, e só ela', () => {
    for (const p of ['/children', '/children/1', '/children/1/turno', '/consolidated/1', '/medical', '/therapy', '/education', '/evolucao', '/goals/3', '/assessments', '/assessment/new', '/anamneses', '/papeis/pacote', '/documents', '/forms/new', '/direitos']) {
      expect(tabFor(p)).toEqual(['/children']);
    }
    for (const p of ['/settings', '/shared/children', '/professionals', '/monthly-recap']) expect(tabFor(p)).toEqual([]);
  });
  it('Contar cobre a fala, o diário, registros e relato do dia', () => {
    expect(tabFor('/falar')).toEqual(['/falar']);
    expect(tabFor('/diario')).toEqual(['/falar']);
    expect(tabFor('/logs')).toEqual(['/falar']);
    expect(tabFor('/logs/12')).toEqual(['/falar']);
    expect(tabFor('/relato-do-dia')).toEqual(['/falar']);
    expect(tabFor('/diarios')).toEqual([]);
  });
  it('Papéis cobre documentos, formulários, mensagens e direitos', () => {
    expect(activeFor('/papeis')).toEqual(['/papeis']);
    expect(activeFor('/papeis/papelada')).toEqual(['/papeis']);
    expect(activeFor('/documents')).toEqual(['/papeis']);
    expect(activeFor('/forms/new')).toEqual(['/papeis']);
    expect(activeFor('/mensagens/x')).toEqual(['/papeis']);
    expect(activeFor('/direitos')).toEqual(['/papeis']);
    expect(activeFor('/direitosx')).toEqual([]);
  });
  it('documentos, formulários, mensagens e direitos ficam dentro de Papéis', () => {
    const paths = moreItems().map((i) => i.path);
    for (const p of ['/documents', '/forms', '/mensagens', '/direitos', '/relato-do-dia']) {
      expect(paths).not.toContain(p);
    }
  });
  it('Evolução substitui Metas, Aprendizados e Desenvolvimento', () => {
    const paths = moreItems().map((i) => i.path);
    for (const p of ['/goals', '/learnings', '/development']) expect(paths).not.toContain(p);
    expect(paths).toContain('/evolucao');
    expect(activeFor('/evolucao')).toEqual(['/evolucao']);
    expect(activeFor('/goals')).toEqual(['/evolucao']);
    expect(activeFor('/goals/3')).toEqual(['/evolucao']);
    expect(activeFor('/learnings')).toEqual(['/evolucao']);
    expect(activeFor('/development')).toEqual(['/evolucao']);
    expect(activeFor('/evolucaox')).toEqual([]);
  });
  it('mantém os demais itens do menu Mais', () => {
    const paths = moreItems().map((i) => i.path);
    for (const p of ['/monthly-recap', '/anamneses', '/medical', '/therapy', '/education', '/professionals', '/settings']) {
      expect(paths).toContain(p);
    }
  });
  it('tem no máximo 3 abas primárias', () => {
    expect(PRIMARY_ITEMS.length).toBeLessThanOrEqual(3);
  });
});
