import { readdirSync, readFileSync } from 'node:fs';
import ts from 'typescript';
import { afterEach, describe, expect, it, vi } from 'vitest';
import translations from '../../src/ui/translations.json';

const DICTIONARY = translations as unknown as Record<string, string[]>;
const SLOVAK = /[áäčďéíĺľňóôŕšťúýž]/i;

/** Kľúče všetkých t`…` a slovenské texty, ktoré ostali mimo nich. */
function scan() {
  const keys = new Set<string>();
  const bare: string[] = [];
  for (const file of readdirSync('src/ui').filter((one) => /\.tsx?$/.test(one))) {
    const source = ts.createSourceFile(
      file,
      readFileSync(`src/ui/${file}`, 'utf8'),
      ts.ScriptTarget.Latest,
      true,
    );
    const visit = (node: ts.Node) => {
      if (ts.isTaggedTemplateExpression(node) && node.tag.getText() === 't') {
        const { template } = node;
        if (ts.isTemplateExpression(template)) {
          keys.add(
            template.templateSpans.reduce(
              (text, span, i) => `${text}{${i}}${span.literal.text}`,
              template.head.text,
            ),
          );
          template.templateSpans.forEach((span) => visit(span.expression));
        } else keys.add(template.text);
        return;
      }
      const text =
        ts.isStringLiteral(node) ||
        ts.isNoSubstitutionTemplateLiteral(node) ||
        ts.isTemplateHead(node) ||
        ts.isTemplateMiddleOrTemplateTail(node) ||
        ts.isJsxText(node)
          ? node.text
          : '';
      if (SLOVAK.test(text) && file !== 'lang.ts' && text !== '(príbeh) ')
        bare.push(`${file}: ${text.trim()}`);
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
  return { keys, bare };
}

const holes = (text: string): string[] => text.match(/\{\d+\}/g) ?? [];

describe('jazyky', () => {
  const { keys, bare } = scan();

  it('každý text má český aj anglický preklad a žiadny preklad nie je navyše', () => {
    expect(keys.size).toBeGreaterThan(800);
    expect([...keys].filter((key) => DICTIONARY[key]?.length !== 2)).toEqual([]);
    expect(Object.keys(DICTIONARY).filter((key) => !keys.has(key))).toEqual([]);
    expect(bare).toEqual([]);
  });

  it('preklad si hodnoty nevymýšľa a drží medzery na krajoch', () => {
    const wrong = Object.entries(DICTIONARY).filter(([key, both]) =>
      both.some(
        (one) =>
          holes(one).some((hole) => !holes(key).includes(hole)) ||
          (one !== '' &&
            (/^\s/.test(one) !== /^\s/.test(key) || /\s$/.test(one) !== /\s$/.test(key))),
      ),
    );
    expect(wrong).toEqual([]);
  });

  it('čísla v následkoch sedia so slovenčinou', () => {
    const numbers = (text: string) =>
      [...(text.replace(/\{\d+\}/g, '').match(/\d+/g) ?? [])].sort().join();
    // Zlomky a počty slovom sa v angličtine píšu číslom, preto sa kontroluje len to, čo má číslo aj slovensky.
    const wrong = Object.entries(DICTIONARY).filter(
      ([key, both]) =>
        numbers(key) &&
        both.some((one) =>
          numbers(key)
            .split(',')
            .some((n) => !numbers(one).split(',').includes(n)),
        ),
    );
    expect(wrong).toEqual([]);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });
  it.each([
    ['cs', 'Velitelství', 'zachráníme 0 z 11'],
    ['en', 'Headquarters', 'we can save 0 of 11'],
  ])('uložený jazyk %s platí pre celú hru', async (code, name, now) => {
    vi.stubGlobal('localStorage', { getItem: () => code });
    vi.resetModules();
    const { BUILDINGS, trustNow } = await import('@/ui/texts');
    const { newStation } = await import('@/game/station');
    expect(BUILDINGS.hq.name).toBe(name);
    expect(trustNow(newStation(1))).toBe(now);
  });
});
