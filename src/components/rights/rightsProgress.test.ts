import { beforeEach, describe, expect, it } from 'vitest';
import { readRightsProgress, rightsProgressKey, toggleId, writeRightsProgress } from './rightsProgress';
import { RIGHTS_SECTIONS, sectionItemIds } from './rightsContent';

class MemoryStorage {
  private data = new Map<string, string>();
  getItem(k: string) { return this.data.has(k) ? (this.data.get(k) as string) : null; }
  setItem(k: string, v: string) { this.data.set(k, v); }
}

describe('rights progress persistence', () => {
  let storage: MemoryStorage;
  beforeEach(() => {
    storage = new MemoryStorage();
  });

  it('salva e lê de volta, por criança', () => {
    writeRightsProgress('child-1', ['ciptea.steps.find'], storage);
    writeRightsProgress('child-2', ['bpc.steps.inss'], storage);
    expect(readRightsProgress('child-1', storage)).toEqual(['ciptea.steps.find']);
    expect(readRightsProgress('child-2', storage)).toEqual(['bpc.steps.inss']);
    expect(storage.getItem(rightsProgressKey('child-1'))).toBe('["ciptea.steps.find"]');
  });

  it('começa vazio sem registro, com JSON inválido ou com formato errado', () => {
    expect(readRightsProgress('child-9', storage)).toEqual([]);
    storage.setItem(rightsProgressKey('c'), '{não é json');
    expect(readRightsProgress('c', storage)).toEqual([]);
    storage.setItem(rightsProgressKey('c'), '{"a":1}');
    expect(readRightsProgress('c', storage)).toEqual([]);
    storage.setItem(rightsProgressKey('c'), '["ok", 3, null]');
    expect(readRightsProgress('c', storage)).toEqual(['ok']);
  });

  it('não quebra quando o armazenamento falha', () => {
    const broken = {
      getItem: () => { throw new Error('denied'); },
      setItem: () => { throw new Error('quota'); },
    };
    expect(readRightsProgress('c', broken)).toEqual([]);
    expect(() => writeRightsProgress('c', ['x'], broken)).not.toThrow();
  });

  it('não grava duplicados e ignora criança sem id', () => {
    writeRightsProgress('c', ['a', 'a', 'b'], storage);
    expect(readRightsProgress('c', storage)).toEqual(['a', 'b']);
    writeRightsProgress('', ['z'], storage);
    expect(readRightsProgress('', storage)).toEqual([]);
  });

  it('alterna um item sem mexer nos outros', () => {
    expect(toggleId(['a'], 'b')).toEqual(['a', 'b']);
    expect(toggleId(['a', 'b'], 'a')).toEqual(['b']);
  });

  it('cada seção tem itens com identificadores únicos', () => {
    const ids = RIGHTS_SECTIONS.flatMap(sectionItemIds);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
