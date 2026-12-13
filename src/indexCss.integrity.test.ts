import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import postcss, { type AtRule, type Comment } from 'postcss';

/**
 * index.css grows by appended blocks, one per feature. A merge once dropped a
 * closing brace, so every later block sat inside `@media print` and the
 * monthly recap lost its styles on screen while every other check passed.
 */
const css = readFileSync(resolve(__dirname, 'index.css'), 'utf8');

describe('index.css', () => {
  it('parses with every block closed', () => {
    expect(() => postcss.parse(css)).not.toThrow();
  });

  it('keeps each section heading at the top level, never swallowed by an at-rule', () => {
    const root = postcss.parse(css);
    const swallowed: string[] = [];
    root.walkComments((c: Comment) => {
      const parent = c.parent as AtRule | undefined;
      if (parent && parent.type === 'atrule' && /^swarm|^---/.test(c.text.trim())) {
        swallowed.push(`${c.text.trim()} inside @${parent.name} ${parent.params}`);
      }
    });
    expect(swallowed).toEqual([]);
  });
});
