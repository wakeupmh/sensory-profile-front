import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import ptBR from './locales/pt-BR.json';
import enUS from './locales/en-US.json';

function collectKeys(obj: unknown, prefix = ''): string[] {
  if (typeof obj !== 'object' || obj === null) return [prefix];
  return Object.entries(obj as Record<string, unknown>).flatMap(([key, value]) =>
    collectKeys(value, prefix ? `${prefix}.${key}` : key),
  );
}

function getByPath(obj: Record<string, unknown>, dottedKey: string): unknown {
  return dottedKey.split('.').reduce<unknown>((acc, part) => (acc as Record<string, unknown>)?.[part], obj);
}

function collectInterpolationVars(value: unknown): Set<string> {
  const vars = new Set<string>();
  const walk = (v: unknown) => {
    if (typeof v === 'string') {
      for (const match of v.matchAll(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g)) vars.add(match[1]);
    } else if (v !== null && typeof v === 'object') {
      Object.values(v as Record<string, unknown>).forEach(walk);
    }
  };
  walk(value);
  return vars;
}

function walkTsFiles(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === 'dist') continue;
      walkTsFiles(full, out);
    } else if (/\.(ts|tsx)$/.test(entry.name) && !entry.name.includes('.test.')) {
      out.push(full);
    }
  }
  return out;
}

function loadMergedLocale(lang: 'pt-BR' | 'en-US'): Set<string> {
  const base = lang === 'pt-BR' ? ptBR : enUS;
  const keys = new Set<string>(collectKeys(base));
  const extraDir = path.resolve(__dirname, 'locales/extra');
  for (const file of fs.readdirSync(extraDir)) {
    if (!file.endsWith(`.${lang}.json`)) continue;
    const dict = JSON.parse(fs.readFileSync(path.join(extraDir, file), 'utf8')) as Record<string, unknown>;
    for (const k of collectKeys(dict)) keys.add(k);
  }
  return keys;
}

describe('locale resource parity (pt-BR vs en-US)', () => {
  it('has exactly the same set of keys in both locales', () => {
    const ptKeys = collectKeys(ptBR).sort();
    const enKeys = collectKeys(enUS).sort();

    const missingFromEn = ptKeys.filter((k) => !enKeys.includes(k));
    const missingFromPt = enKeys.filter((k) => !ptKeys.includes(k));

    expect(missingFromEn, 'keys present in pt-BR.json but missing from en-US.json').toEqual([]);
    expect(missingFromPt, 'keys present in en-US.json but missing from pt-BR.json').toEqual([]);
  });

  it('has no empty string values in either locale', () => {
    const emptyIn = (resource: Record<string, unknown>, name: string) => {
      const empties = collectKeys(resource).filter((key) => getByPath(resource, key) === '');
      expect(empties, `empty string values in ${name}`).toEqual([]);
    };
    emptyIn(ptBR, 'pt-BR.json');
    emptyIn(enUS, 'en-US.json');
  });

  it('uses the same {{interpolation}} variables on both sides of every key', () => {
    const mismatches: string[] = [];
    for (const key of collectKeys(ptBR)) {
      const ptVars = collectInterpolationVars(getByPath(ptBR, key));
      const enVars = collectInterpolationVars(getByPath(enUS, key));
      const same = ptVars.size === enVars.size && [...ptVars].every((v) => enVars.has(v));
      if (!same) mismatches.push(`${key}: pt-BR=[${[...ptVars]}] en-US=[${[...enVars]}]`);
    }
    expect(mismatches).toEqual([]);
  });

  it('maintains parity across every extra locale pair (pt-BR vs en-US)', () => {
    const extraDir = path.resolve(__dirname, 'locales/extra');
    const files = fs.readdirSync(extraDir);
    const ptAreas = files.filter((f) => f.endsWith('.pt-BR.json')).map((f) => f.replace('.pt-BR.json', '')).sort();
    const enAreas = files.filter((f) => f.endsWith('.en-US.json')).map((f) => f.replace('.en-US.json', '')).sort();
    expect(ptAreas).toEqual(enAreas);

    const issues: string[] = [];
    for (const area of ptAreas) {
      const pt = JSON.parse(fs.readFileSync(path.join(extraDir, `${area}.pt-BR.json`), 'utf8')) as Record<string, unknown>;
      const en = JSON.parse(fs.readFileSync(path.join(extraDir, `${area}.en-US.json`), 'utf8')) as Record<string, unknown>;
      const ptKeys = collectKeys(pt).sort();
      const enKeys = collectKeys(en).sort();
      const missingEn = ptKeys.filter((k) => !enKeys.includes(k));
      const missingPt = enKeys.filter((k) => !ptKeys.includes(k));
      if (missingEn.length) issues.push(`${area}: missing in en-US: ${missingEn.join(', ')}`);
      if (missingPt.length) issues.push(`${area}: missing in pt-BR: ${missingPt.join(', ')}`);

      for (const k of ptKeys) {
        const ptVal = getByPath(pt, k);
        const enVal = getByPath(en, k);
        if (ptVal === '') issues.push(`${area}.pt-BR: empty value at ${k}`);
        if (enVal === '') issues.push(`${area}.en-US: empty value at ${k}`);
        const ptVars = collectInterpolationVars(ptVal);
        const enVars = collectInterpolationVars(enVal);
        const same = ptVars.size === enVars.size && [...ptVars].every((v) => enVars.has(v));
        if (!same) issues.push(`${area}.${k}: vars pt-BR=[${[...ptVars]}] en-US=[${[...enVars]}]`);
      }
    }
    expect(issues).toEqual([]);
  });

  it('resolves every static t(...) key used in src/ in both locales', () => {
    const ptAll = loadMergedLocale('pt-BR');
    const enAll = loadMergedLocale('en-US');
    const srcDir = path.resolve(__dirname, '..');
    const files = walkTsFiles(srcDir);
    const keyPatterns = [
      /\bt\(\s*['"]([a-zA-Z0-9_.-]+)['"]/g,
      /\bi18nKey\s*=\s*['"]([a-zA-Z0-9_.-]+)['"]/g,
    ];

    const hasKey = (set: Set<string>, key: string) => {
      if (set.has(key) || set.has(`${key}_one`) || set.has(`${key}_other`)) return true;
      const prefix = `${key}.`;
      for (const existing of set) {
        if (existing.startsWith(prefix)) return true;
      }
      return false;
    };

    const missing: string[] = [];
    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      const rel = path.relative(srcDir, file);
      for (const re of keyPatterns) {
        re.lastIndex = 0;
        let match: RegExpExecArray | null;
        while ((match = re.exec(content)) !== null) {
          const key = match[1];
          if (!key.includes('.')) continue;
          if (!hasKey(ptAll, key) || !hasKey(enAll, key)) {
            missing.push(`${key} (${rel})`);
          }
        }
      }
    }
    expect(missing).toEqual([]);
  });
});
