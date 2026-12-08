import { CATEGORIES, DIFFICULTIES, type Category, type CreatePuzzleInput, type Difficulty } from '../../shared/types';
import { LIMITS } from '../../shared/limits';
import { RULES } from '../../shared/rules';
import { compact } from './answers';

type Result = { ok: true; value: CreatePuzzleInput } | { ok: false; error: string };
const MAX_HINTS = Math.max(...DIFFICULTIES.map((d) => RULES[d].maxHints));
const fail = (error: string): Result => ({ ok: false, error });
const isStr = (v: unknown): v is string => typeof v === 'string';

// Collapse control characters, newlines and repeated spaces into single spaces.
const clean = (s: string) => s.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();

function strList(v: unknown, maxItems: number, maxLen: number): string[] | null {
  if (!Array.isArray(v) || v.length > maxItems) return null;
  const out: string[] = [];
  for (const x of v) {
    if (!isStr(x)) return null;
    const t = clean(x);
    if (t.length > maxLen) return null;
    if (t) out.push(t);
  }
  return out;
}

export function isRedditMediaUrl(u: unknown): boolean {
  if (!isStr(u) || u.length > 500) return false;
  try {
    const url = new URL(u);
    const h = url.hostname;
    return url.protocol === 'https:' && (h.endsWith('.redd.it') || h === 'redd.it' || h.endsWith('redditmedia.com'));
  } catch {
    return false;
  }
}

export function validateCreateInput(raw: unknown): Result {
  if (typeof raw !== 'object' || raw === null) return fail('Invalid request.');
  const r = raw as Record<string, unknown>;

  const answer = isStr(r.answer) ? clean(r.answer) : '';
  if (!answer || answer.length > LIMITS.answer) return fail(`Answer must be 1-${LIMITS.answer} characters.`);
  const cAnswer = compact(answer);
  if (cAnswer.length < 2) return fail('Answer is too short.');

  const alternates = strList(r.alternates, LIMITS.alternates, LIMITS.answer);
  if (!alternates) return fail(`Up to ${LIMITS.alternates} alternate answers, each under ${LIMITS.answer} characters.`);

  if (!(DIFFICULTIES as readonly unknown[]).includes(r.difficulty)) return fail('Pick a difficulty.');
  const difficulty = r.difficulty as Difficulty;

  if (!(CATEGORIES as readonly unknown[]).includes(r.category)) return fail('Pick a category.');
  const category = r.category as Category;

  const allHints = strList(r.hints, MAX_HINTS, LIMITS.hintLen);
  if (!allHints) return fail(`Hints can be at most ${LIMITS.hintLen} characters each.`);
  const hints = allHints.slice(0, RULES[difficulty].maxHints);

  const fact = isStr(r.fact) ? clean(r.fact) : '';
  if (fact.length > LIMITS.factLen) return fail(`The fact can be at most ${LIMITS.factLen} characters.`);

  const customCategory = category === 'Others' && isStr(r.customCategory) ? clean(r.customCategory) : '';
  if (customCategory.length > LIMITS.customCategory) {
    return fail(`The custom category can be at most ${LIMITS.customCategory} characters.`);
  }

  if (!Array.isArray(r.levelImages) || r.levelImages.length !== 5 || !r.levelImages.every(isRedditMediaUrl)) {
    return fail('Image upload incomplete. Please try again.');
  }

  // Anything players see before the game ends must not contain the answer.
  if (cAnswer.length >= 3) {
    if (hints.some((h) => compact(h).includes(cAnswer))) {
      return fail('A hint contains the answer. Make hints less direct.');
    }
    if (customCategory && compact(customCategory).includes(cAnswer)) {
      return fail('The category contains the answer.');
    }
  }

  return {
    ok: true,
    value: { answer, alternates, category, customCategory, difficulty, hints, fact, levelImages: r.levelImages as string[] },
  };
}