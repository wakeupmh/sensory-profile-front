import { describe, it, expect } from 'vitest';
import { PRIMARY_ITEMS, MORE_GROUPS, isNavItemActive } from './navConfig';

const all = [...PRIMARY_ITEMS, ...MORE_GROUPS.flatMap((g) => g.items)];
const activeFor = (pathname: string) => all.filter((i) => isNavItemActive(pathname, i)).map((i) => i.path);
const moreItems = () => MORE_GROUPS.flatMap((g) => g.items);

describe('navConfig', () => {
  it('marca apenas um item por rota', () => {
    for (const p of [
      '/dashboard', '/shared', '/shared/children', '/shared/children/1', '/assessments', '/assessment/new',
      '/assessment/1/report', '/anamneses', '/anamnese/new', '/diario', '/papeis', '/papeis/pacote', '/evolucao',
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
    expect(activeFor('/dashboard')).toEqual(['/dashboard']);
    expect(activeFor('/dashboardx')).toEqual([]);
  });
  it('abas primárias: Início, Crianças, Contar, Papéis', () => {
    expect(PRIMARY_ITEMS.map((i) => i.path)).toEqual(['/dashboard', '/children', '/falar', '/papeis']);
  });
  it('Contar cobre a fala, o diário, registros e relato do dia', () => {
    expect(activeFor('/falar')).toEqual(['/falar']);
    expect(activeFor('/diario')).toEqual(['/falar']);
    expect(activeFor('/logs')).toEqual(['/falar']);
    expect(activeFor('/logs/12')).toEqual(['/falar']);
    expect(activeFor('/relato-do-dia')).toEqual(['/falar']);
    expect(activeFor('/diarios')).toEqual([]);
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
  it('documentos, formulários, mensagens e direitos saem do menu Mais', () => {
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
  it('tem no máximo 4 abas primárias', () => {
    expect(PRIMARY_ITEMS.length).toBeLessThanOrEqual(4);
  });
});
