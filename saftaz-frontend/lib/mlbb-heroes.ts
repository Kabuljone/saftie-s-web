import type { Hero, HeroRole } from "@/types";

/**
 * Built-in MLBB counter dataset. Each edge `[a, b]` means "hero a counters hero b".
 * `counters` / `counteredBy` are derived from the same edge list so they always agree.
 * Edit this file (or serve `GET /games/mlbb/heroes` from the backend) to tune the meta.
 */

type Base = { slug: string; name: string; role: HeroRole; tips: string };

const base: Base[] = [
  // Tank
  { slug: "tigreal", name: "Tigreal", role: "Tank", tips: "Implosion-оо backline руу ашиглаж, carry-г team fight-аас тасла." },
  { slug: "franco", name: "Franco", role: "Tank", tips: "Bush-д нуугдаж hook хий. Immobile marksman, mage-д хамгийн аюултай." },
  { slug: "khufra", name: "Khufra", role: "Tank", tips: "Bouncing Ball нь dash хийдэг hero-г зогсооно — Ling, Fanny, Lancelot-ийн эсрэг хамгийн сайн сонголт." },
  { slug: "atlas", name: "Atlas", role: "Tank", tips: "Ult-аа бүлэг дайсан дээр хадгал. Flicker + Fatal Links combo." },
  { slug: "johnson", name: "Johnson", role: "Tank", tips: "Mage-тэйгээ хамт машинаар роам хийж, carry-г тусгаарла." },
  { slug: "grock", name: "Grock", role: "Tank", tips: "Хана (Guardian's Barrier)-аар зугтах замыг хаа. Wall-climb хийдэг hero-д хүнд." },
  { slug: "akai", name: "Akai", role: "Tank", tips: "Ult-аараа дайсныг хана руу түлхэж, team-дээ хамтдаа барина." },
  { slug: "hylos", name: "Hylos", role: "Tank", tips: "Glorious Pathway-ээр team-ээ хурдасгаж, assassin-уудыг slow-д оруул." },
  { slug: "belerick", name: "Belerick", role: "Tank", tips: "Burst damage хийдэг hero-ийн эсрэг Wrath of Dryad-ийн taunt маш сайн." },
  // Fighter
  { slug: "chou", name: "Chou", role: "Fighter", tips: "The Way of Dragon-оор гол carry-г team-аасаа холдуул. Dash хийх hero-г kick хий." },
  { slug: "paquito", name: "Paquito", role: "Fighter", tips: "Passive stack-аа бэлдээд эхний damage-ээ marksman руу чиглүүл." },
  { slug: "yu-zhong", name: "Yu Zhong", role: "Fighter", tips: "Ult-аар дайсны backline руу орж, lifesteal-ээрээ удаан тэсвэрлэ." },
  { slug: "esmeralda", name: "Esmeralda", role: "Fighter", tips: "Mage-ийн shield-ийг шингээж авна. Shield-тэй hero-ийн эсрэг хүчтэй." },
  { slug: "x-borg", name: "X.Borg", role: "Fighter", tips: "Firaga Armor-оо ашиглаж удаан тулалдаанд true damage-ээ гарга." },
  { slug: "thamuz", name: "Thamuz", role: "Fighter", tips: "Tank, fighter-уудын эсрэг sustain damage. Early game-д түрэмгий тогло." },
  { slug: "badang", name: "Badang", role: "Fighter", tips: "Fist Crack-аар marksman-ыг хана руу түлхээд combo хий." },
  // Assassin
  { slug: "ling", name: "Ling", role: "Assassin", tips: "Хана дээгүүр flank хийж immobile carry-г ал. Khufra, Chou-аас болгоомжил." },
  { slug: "fanny", name: "Fanny", role: "Assassin", tips: "Энерги менежмент хамгийн чухал. Хана ихтэй газарт тулалд." },
  { slug: "lancelot", name: "Lancelot", role: "Assassin", tips: "Phantom Execution-ийн invulnerability-гаар CC-г зайлсхий." },
  { slug: "hayabusa", name: "Hayabusa", role: "Assassin", tips: "Split push хийж, газрын зургаа ажиглаад ганцаараа явсан carry-г ал." },
  { slug: "gusion", name: "Gusion", role: "Assassin", tips: "Dagger combo-гоо дадлагажуул. Mage, marksman-ийг нэг combo-оор устга." },
  { slug: "saber", name: "Saber", role: "Assassin", tips: "Triple Sweep ult нь squishy hero-г нэг дор устгана — immobile carry-ийн эсрэг." },
  { slug: "karina", name: "Karina", role: "Assassin", tips: "Kill бүрээр ult cooldown шинэчлэгддэг — team fight-ын төгсгөлд оролц." },
  { slug: "natalia", name: "Natalia", role: "Assassin", tips: "Bush-д нуугдаж silence хий. Support, marksman-ийг ганцаараа барь." },
  // Mage
  { slug: "kagura", name: "Kagura", role: "Mage", tips: "Шүхрээрээ dash хийдэг assassin-уудыг түлхэж, зайгаа хадгал." },
  { slug: "valentina", name: "Valentina", role: "Mage", tips: "Дайсны ult-ыг хуулж ав — тухайн тоглолтын хамгийн аюултай ult-ыг сонго." },
  { slug: "pharsa", name: "Pharsa", role: "Mage", tips: "Хол зайнаас poke хий. Assassin ойртвол ult-аа шууд бүү ашигла." },
  { slug: "eudora", name: "Eudora", role: "Mage", tips: "Нэг stun + ult combo нь ямар ч assassin-ыг устгана. Bush-д хүлээ." },
  { slug: "aurora", name: "Aurora", role: "Mage", tips: "Freeze нь dash hero-г зогсооно. Ult-аа бүлэг дайсан дээр хадгал." },
  { slug: "lunox", name: "Lunox", role: "Mage", tips: "Chaos горимд tank-уудын shield, HP-г penetrate хийнэ." },
  { slug: "xavier", name: "Xavier", role: "Mage", tips: "Маш хол зайтай ult — tank-ууд ойртохоос өмнө poke хий." },
  // Marksman
  { slug: "layla", name: "Layla", role: "Marksman", tips: "Хол range-тай ч mobility байхгүй. Tank-ийнхаа ард байрлал." },
  { slug: "miya", name: "Miya", role: "Marksman", tips: "Attack speed-ээр HP өндөртэй tank-уудыг хайлуулна. Ult-аар CC-ээс гар." },
  { slug: "beatrix", name: "Beatrix", role: "Marksman", tips: "Буугаа нөхцөл байдалд тааруулж соль. Tank-ийн эсрэг Bennett/Wesker." },
  { slug: "wanwan", name: "Wanwan", role: "Marksman", tips: "Weakness цэгүүдийг нээгээд ult — tank-уудын эсрэг маш хүчтэй." },
  { slug: "karrie", name: "Karrie", role: "Marksman", tips: "True damage нь tank, fighter-ийн HP-ийн хувиар явна — tank-heavy team-ийн эсрэг сонго." },
  { slug: "claude", name: "Claude", role: "Marksman", tips: "Dexter-тэйгээ хамт teleport хийж support-уудыг тасла." },
  { slug: "brody", name: "Brody", role: "Marksman", tips: "Early game-д хүчтэй poke. Fighter-уудыг кайт хий." },
  { slug: "granger", name: "Granger", role: "Marksman", tips: "Burst damage-тэй marksman — tank-уудыг хол зайнаас ал." },
  // Support
  { slug: "angela", name: "Angela", role: "Support", tips: "Ult-аар carry дээрээ наалдаж shield өг. Assassin-уудын burst-ийг эсэргүүцнэ." },
  { slug: "estes", name: "Estes", role: "Support", tips: "Poke damage-ийг heal-ээрээ нөхнө. Antiheal-ээс болгоомжил." },
  { slug: "rafaela", name: "Rafaela", role: "Support", tips: "Holy Baptism stun, team-ийн хурд. Invisible hero-г хялбар олно." },
  { slug: "mathilda", name: "Mathilda", role: "Support", tips: "Ult-аар carry-гаа хамгаалж, mobility-гаар assassin-уудыг хөөнө." },
  { slug: "diggie", name: "Diggie", role: "Support", tips: "Time Journey ult нь бүх CC-г цэвэрлэнэ — CC-heavy tank-уудын эсрэг заавал." },
  { slug: "floryn", name: "Floryn", role: "Support", tips: "Global heal ult. Burst-ийн дараа team-ээ амьд үлдээнэ." },
];

const edges: [string, string[]][] = [
  ["khufra", ["fanny", "ling", "lancelot", "wanwan", "gusion", "hayabusa"]],
  ["franco", ["layla", "miya", "eudora", "pharsa"]],
  ["chou", ["fanny", "ling", "lancelot", "gusion", "karrie", "kagura"]],
  ["saber", ["fanny", "layla", "miya", "eudora", "pharsa"]],
  ["eudora", ["ling", "lancelot", "gusion", "hayabusa", "fanny", "natalia"]],
  ["kagura", ["fanny", "ling", "karina"]],
  ["natalia", ["layla", "miya", "pharsa", "estes", "angela"]],
  ["karrie", ["johnson", "grock", "tigreal", "khufra", "esmeralda", "thamuz", "hylos", "belerick"]],
  ["diggie", ["atlas", "tigreal", "franco", "johnson", "khufra"]],
  ["esmeralda", ["valentina", "eudora", "aurora", "kagura"]],
  ["thamuz", ["akai", "grock", "hylos"]],
  ["valentina", ["lunox", "kagura", "atlas"]],
  ["lunox", ["esmeralda", "tigreal", "hylos", "johnson"]],
  ["atlas", ["wanwan", "layla", "miya", "beatrix", "pharsa", "eudora"]],
  ["tigreal", ["layla", "miya", "eudora", "pharsa", "aurora"]],
  ["akai", ["lancelot", "gusion", "wanwan"]],
  ["johnson", ["layla", "miya", "pharsa"]],
  ["grock", ["fanny", "ling", "hayabusa"]],
  ["hylos", ["saber", "karina", "gusion"]],
  ["belerick", ["saber", "karina", "gusion", "chou"]],
  ["paquito", ["claude", "karrie", "beatrix"]],
  ["yu-zhong", ["chou", "paquito", "badang"]],
  ["x-borg", ["hylos", "estes", "belerick"]],
  ["badang", ["karrie", "claude", "granger"]],
  ["ling", ["pharsa", "layla", "miya", "beatrix", "granger", "brody"]],
  ["fanny", ["layla", "miya", "pharsa", "granger", "beatrix", "xavier"]],
  ["lancelot", ["layla", "miya", "karrie", "granger", "pharsa", "xavier"]],
  ["hayabusa", ["layla", "miya", "pharsa", "xavier", "beatrix", "estes"]],
  ["gusion", ["layla", "miya", "pharsa", "xavier", "aurora", "estes"]],
  ["karina", ["brody", "layla", "miya", "karrie", "mathilda"]],
  ["pharsa", ["tigreal", "khufra", "atlas", "franco"]],
  ["xavier", ["franco", "johnson", "tigreal"]],
  ["aurora", ["ling", "lancelot", "hayabusa"]],
  ["brody", ["chou", "yu-zhong", "paquito", "esmeralda"]],
  ["claude", ["angela", "estes", "mathilda"]],
  ["granger", ["khufra", "atlas", "franco"]],
  ["wanwan", ["johnson", "grock", "akai", "x-borg"]],
  ["beatrix", ["tigreal", "hylos", "akai"]],
  ["miya", ["hylos", "grock", "belerick", "tigreal"]],
  ["layla", ["estes", "rafaela"]],
  ["angela", ["saber", "natalia"]],
  ["estes", ["pharsa", "xavier"]],
  ["rafaela", ["natalia", "saber"]],
  ["mathilda", ["gusion", "ling", "paquito"]],
  ["floryn", ["saber", "karina"]],
];

function build(): Hero[] {
  const counters = new Map<string, Set<string>>();
  const counteredBy = new Map<string, Set<string>>();
  for (const h of base) {
    counters.set(h.slug, new Set());
    counteredBy.set(h.slug, new Set());
  }
  for (const [a, targets] of edges) {
    for (const b of targets) {
      counters.get(a)?.add(b);
      counteredBy.get(b)?.add(a);
    }
  }
  return base.map((h) => ({
    ...h,
    counters: [...(counters.get(h.slug) ?? [])],
    counteredBy: [...(counteredBy.get(h.slug) ?? [])],
  }));
}

export const mlbbHeroes: Hero[] = build();

export const heroRoles: HeroRole[] = ["Tank", "Fighter", "Assassin", "Mage", "Marksman", "Support"];

export const heroRoleLabels: Record<HeroRole, string> = {
  Tank: "Tank",
  Fighter: "Fighter",
  Assassin: "Assassin",
  Mage: "Mage",
  Marksman: "Marksman",
  Support: "Support",
};

export interface CounterSuggestion {
  hero: Hero;
  score: number;
  beats: Hero[];
  weakTo: Hero[];
}

/**
 * Score every non-picked hero against the selected enemy line-up:
 * +2 for each enemy it counters, -1.5 for each enemy that counters it.
 */
export function suggestCounters(heroes: Hero[], enemySlugs: string[]): CounterSuggestion[] {
  if (enemySlugs.length === 0) return [];
  const bySlug = new Map(heroes.map((h) => [h.slug, h]));
  const enemies = new Set(enemySlugs);
  return heroes
    .filter((h) => !enemies.has(h.slug))
    .map((hero) => {
      const beats = hero.counters.filter((s) => enemies.has(s)).map((s) => bySlug.get(s)!).filter(Boolean);
      const weakTo = hero.counteredBy.filter((s) => enemies.has(s)).map((s) => bySlug.get(s)!).filter(Boolean);
      return { hero, beats, weakTo, score: beats.length * 2 - weakTo.length * 1.5 };
    })
    .filter((s) => s.beats.length > 0)
    .sort((a, b) => b.score - a.score || b.beats.length - a.beats.length || a.hero.name.localeCompare(b.hero.name));
}
