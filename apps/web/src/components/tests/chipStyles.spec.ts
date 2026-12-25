import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

interface CssDeclaration {
  property: string;
  value: string;
}

interface MatchedRule {
  specificity: [number, number, number];
  order: number;
  declarations: CssDeclaration[];
}

function getSelectorSpecificity(selector: string): [number, number, number] {
  let ids = 0;
  let classes = 0;
  let elements = 0;

  // :where() always contributes zero specificity
  const withoutWhere = selector.replace(/:where\([^)]*\)/g, '');

  // :not() / :is() contribute the specificity of their argument
  const flattened = withoutWhere.replace(/:(?:not|is)\(([^)]*)\)/g, '$1');

  ids += (flattened.match(/#[a-zA-Z_-][\w-]*/g) || []).length;
  classes += (flattened.match(/\.[a-zA-Z_-][\w-]*/g) || []).length;
  classes += (flattened.match(/:[a-zA-Z-]+/g) || []).length;
  classes += (flattened.match(/\[[^\]]*\]/g) || []).length;

  const withoutTokens = flattened
    .replace(/#[a-zA-Z_-][\w-]*/g, '')
    .replace(/\.[a-zA-Z_-][\w-]*/g, '')
    .replace(/:[a-zA-Z-]+/g, '')
    .replace(/\[[^\]]*\]/g, '');
  elements += (withoutTokens.match(/\b[a-zA-Z][\w-]*/g) || []).length;

  return [ids, classes, elements];
}

function matchesSelectedHoveredEnabledChip(selector: string): boolean {
  const s = selector.trim();
  if (!/\.chip(?![\w-])/.test(s)) return false;
  if (s.includes('.tag-chip')) return false;
  if (/:not\([^)]*\.selected[^)]*\)/.test(s)) return false;
  if (/:disabled/.test(s.replace(/:not\([^)]*\)/g, ''))) return false;
  return true;
}

function compareSpecificity(
  a: [number, number, number],
  b: [number, number, number]
): number {
  return a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
}

function getWinningChipStyle(vueSource: string, property: string): string | undefined {
  const styleMatch = vueSource.match(/<style[^>]*>([\s\S]*?)<\/style>/);
  if (!styleMatch) return undefined;

  const css = styleMatch[1].replace(/\/\*[\s\S]*?\*\//g, '');
  const matched: MatchedRule[] = [];
  const ruleRegex = /([^{}]+)\{([^{}]*)\}/g;
  let match: RegExpExecArray | null;
  let order = 0;

  while ((match = ruleRegex.exec(css)) !== null) {
    const selectors = match[1].split(',').map((s) => s.trim());
    const declarations = match[2]
      .split(';')
      .map((d) => d.trim())
      .filter(Boolean)
      .map((d) => {
        const colonIndex = d.indexOf(':');
        return {
          property: d.slice(0, colonIndex).trim().toLowerCase(),
          value: d.slice(colonIndex + 1).trim(),
        };
      });

    for (const selector of selectors) {
      if (matchesSelectedHoveredEnabledChip(selector)) {
        matched.push({
          specificity: getSelectorSpecificity(selector),
          order: order++,
          declarations,
        });
      }
    }
  }

  matched.sort(
    (a, b) => compareSpecificity(a.specificity, b.specificity) || a.order - b.order
  );

  let winner: string | undefined;
  for (const rule of matched) {
    for (const decl of rule.declarations) {
      if (decl.property === property) {
        winner = decl.value;
      }
    }
  }
  return winner;
}

describe('Selected chip hover styles', () => {
  it.each(['SongEdit.vue', 'SongForm.vue', 'BulkSongEditModal.vue'])(
    '%s keeps selected chip background and border styles while hovered',
    (componentFile) => {
      const vueSource = readFileSync(
        resolve(__dirname, `../${componentFile}`),
        'utf-8'
      );

      expect(getWinningChipStyle(vueSource, 'background-color')).toBe(
        'var(--color-primary-solid)'
      );
      expect(getWinningChipStyle(vueSource, 'border-color')).toBe(
        'var(--color-primary-solid)'
      );
    }
  );
});
