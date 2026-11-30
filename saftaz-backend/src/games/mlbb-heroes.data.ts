/**
 * Built-in Mobile Legends: Bang Bang counter dataset used by the MLBB Counter Tool.
 * `counters` = heroes this hero is strong against. `counteredBy` is derived
 * automatically (inverse relation) so the two lists can never disagree.
 * Tips are in Mongolian for the saftaz.mn audience.
 */
export type HeroRole = 'Tank' | 'Fighter' | 'Assassin' | 'Mage' | 'Marksman' | 'Support';

export interface Hero {
  slug: string;
  name: string;
  role: HeroRole;
  counters: string[];
  counteredBy: string[];
  tips: string;
}

type HeroSeed = Omit<Hero, 'counteredBy'>;

const SEED: HeroSeed[] = [
  // Tanks
  { slug: 'tigreal', name: 'Tigreal', role: 'Tank', counters: ['miya', 'layla', 'eudora', 'granger'], tips: 'Implosion-оор бөөгнөрсөн, хөдөлгөөн багатай багийг барьж ав.' },
  { slug: 'franco', name: 'Franco', role: 'Tank', counters: ['pharsa', 'cecilion', 'layla', 'kagura'], tips: 'Бутны ард нуугдаж, хамгаалалт сул carry-г дэгээдээрэй.' },
  { slug: 'johnson', name: 'Johnson', role: 'Tank', counters: ['layla', 'cecilion', 'pharsa'], tips: 'Газрын зургийн хаана ч хурдан очиж backline руу дайрна.' },
  { slug: 'khufra', name: 'Khufra', role: 'Tank', counters: ['fanny', 'lancelot', 'ling', 'wanwan'], tips: 'Bouncing Ball-ийг dash ашигладаг баатрын эсрэг хадгалж байгаад хэрэглэ.' },
  { slug: 'atlas', name: 'Atlas', role: 'Tank', counters: ['miya', 'karina', 'brody'], tips: 'Fatal Links-ийг багийн тулаан эхлэхэд олон дайсанд онох нь чухал.' },
  { slug: 'grock', name: 'Grock', role: 'Tank', counters: ['fanny', 'ling', 'saber'], tips: 'Ханан дээр зогсож Wall of Power-оор зугтах замыг хаа.' },
  { slug: 'hylos', name: 'Hylos', role: 'Tank', counters: ['saber', 'karina', 'helcurt'], tips: 'Ring of Punishment-оор дайсны хурдыг сааруулж удаан тулаанд оруул.' },
  { slug: 'belerick', name: 'Belerick', role: 'Tank', counters: ['lancelot', 'hayabusa', 'karina'], tips: 'Burst хийдэг assassin-ууд Belerick-ийг цохих тусам өөрсдөө хохирно.' },
  // Fighters
  { slug: 'chou', name: 'Chou', role: 'Fighter', counters: ['fanny', 'lancelot', 'pharsa', 'kagura'], tips: 'Ultimate-аар гол carry-г өөрийн баг руу өшиглөж оруул.' },
  { slug: 'ruby', name: 'Ruby', role: 'Fighter', counters: ['ling', 'saber', 'hayabusa', 'dyrroth'], tips: 'Spell vamp-аар амьд үлдэж, богино зайн баатруудыг удаан тулаанд оруул.' },
  { slug: 'yu-zhong', name: 'Yu Zhong', role: 'Fighter', counters: ['layla', 'miya', 'cecilion'], tips: 'Dragon хэлбэрээр дайсны backline руу шууд нисэж ор.' },
  { slug: 'paquito', name: 'Paquito', role: 'Fighter', counters: ['claude', 'layla', 'diggie'], tips: 'Passive-аа цуглуулаад нэг combo-оор хамгаалалт сул marksman-ыг устга.' },
  { slug: 'x-borg', name: 'X.Borg', role: 'Fighter', counters: ['hylos', 'tigreal', 'rafaela'], tips: 'Firaga Armor-ын true damage tank-уудын эсрэг маш үр дүнтэй.' },
  { slug: 'esmeralda', name: 'Esmeralda', role: 'Fighter', counters: ['x-borg', 'yu-zhong', 'belerick'], tips: 'Дайсны shield-ийг шингээдэг тул shield-тэй баатруудыг онилоорой.' },
  { slug: 'martis', name: 'Martis', role: 'Fighter', counters: ['aldous', 'esmeralda', 'estes'], tips: 'Passive нь CC-ээс хамгаалдаг тул тулааны дунд зоригтой ор.' },
  { slug: 'aldous', name: 'Aldous', role: 'Fighter', counters: ['layla', 'pharsa', 'cecilion', 'granger'], tips: 'Late game-д stack цуглуулж, ultimate-аар газрын зургийн хаанаас ч дайр.' },
  { slug: 'dyrroth', name: 'Dyrroth', role: 'Fighter', counters: ['x-borg', 'esmeralda', 'hylos', 'mathilda'], tips: 'Armor бууруулах чадвараараа fighter, tank-уудыг богино хугацаанд унага.' },
  // Assassins
  { slug: 'lancelot', name: 'Lancelot', role: 'Assassin', counters: ['layla', 'miya', 'cecilion', 'eudora', 'pharsa'], tips: 'Skill бүрийн invulnerable frame-ийг ашиглаж дайсны skill-ээс зайлсхий.' },
  { slug: 'fanny', name: 'Fanny', role: 'Assassin', counters: ['layla', 'miya', 'pharsa', 'granger', 'eudora'], tips: 'Energy-гээ хянаж, кабелаа ханан дээр зөв онож сурах нь хамгийн чухал.' },
  { slug: 'ling', name: 'Ling', role: 'Assassin', counters: ['layla', 'pharsa', 'cecilion', 'beatrix'], tips: 'Ханан дээгүүр хөдөлж, ганцаараа яваа дайсныг гэнэт дайр.' },
  { slug: 'saber', name: 'Saber', role: 'Assassin', counters: ['pharsa', 'beatrix', 'layla', 'angela', 'valir'], tips: 'Triple Sweep-ийг гол дамаж хийгч рүү ашиглаад шууд гар.' },
  { slug: 'karina', name: 'Karina', role: 'Assassin', counters: ['eudora', 'kagura', 'rafaela'], tips: 'Kill бүрийн дараа ultimate cooldown буурдаг тул тулааны дунд цувуулан kill ав.' },
  { slug: 'hayabusa', name: 'Hayabusa', role: 'Assassin', counters: ['brody', 'beatrix', 'layla', 'bruno'], tips: 'Shadow-уудаа ашиглан дайсны jungle руу орж buff хулгайл.' },
  { slug: 'helcurt', name: 'Helcurt', role: 'Assassin', counters: ['estes', 'angela', 'layla', 'kagura', 'diggie', 'floryn'], tips: 'Silence-ээ support, mage руу ашиглаж тэдний skill-ийг тасал.' },
  // Mages
  { slug: 'kagura', name: 'Kagura', role: 'Mage', counters: ['aldous', 'ruby'], tips: 'Шүхрээ зөв байрлуулж, хоёр хэлбэрийн combo-г дадлагажуул.' },
  { slug: 'eudora', name: 'Eudora', role: 'Mage', counters: ['fanny', 'ling', 'lancelot'], tips: 'Stun + ultimate combo нь squishy assassin-уудыг нэг дор устгана.' },
  { slug: 'pharsa', name: 'Pharsa', role: 'Mage', counters: ['grock', 'franco', 'tigreal'], tips: 'Ultimate-ыг холын зайнаас бөөгнөрсөн дайсан руу буулга.' },
  { slug: 'lylia', name: 'Lylia', role: 'Mage', counters: ['martis', 'paquito'], tips: 'Ultimate-аар буруу байрлалаас буцаж, poke-оо үргэлжлүүл.' },
  { slug: 'valir', name: 'Valir', role: 'Mage', counters: ['chou', 'x-borg', 'yu-zhong', 'ruby'], tips: 'Knockback болон slow-оор fighter-уудыг ойртуулахгүй байлга.' },
  { slug: 'vale', name: 'Vale', role: 'Mage', counters: ['hayabusa', 'karina'], tips: 'Wind of Nature-ийн CC-г бутны ард бэлтгэж байгаад ашигла.' },
  { slug: 'cecilion', name: 'Cecilion', role: 'Mage', counters: ['tigreal', 'johnson', 'hylos'], tips: 'Mana stack цуглуулах тусам хүчтэй болно — early game-д болгоомжтой тогло.' },
  { slug: 'nana', name: 'Nana', role: 'Mage', counters: ['ling', 'lancelot', 'fanny'], tips: 'Molina-г assassin-уудын замд тавьж, polymorph-оор зогсоо.' },
  { slug: 'yve', name: 'Yve', role: 'Mage', counters: ['tigreal', 'atlas', 'grock'], tips: 'Ultimate-ын талбайд tank-ууд удааширч, багийн тулаанд хүчгүй болно.' },
  // Marksmen
  { slug: 'layla', name: 'Layla', role: 'Marksman', counters: ['grock', 'hylos', 'belerick'], tips: 'Хол зайн давуу талаа ашиглаж, үргэлж багийнхаа ард байрлал аваарай.' },
  { slug: 'miya', name: 'Miya', role: 'Marksman', counters: ['hylos', 'belerick', 'esmeralda'], tips: 'Attack speed-ээ өсгөж, tank-уудыг удаан тулаанд хайлуул.' },
  { slug: 'bruno', name: 'Bruno', role: 'Marksman', counters: ['grock', 'aldous'], tips: 'Critical build-ээр нэг combo-оор том дамаж хий.' },
  { slug: 'granger', name: 'Granger', role: 'Marksman', counters: ['vale', 'lylia', 'nana'], tips: 'Сум бүрээ зөв онох тусам burst дамаж өндөр гарна.' },
  { slug: 'claude', name: 'Claude', role: 'Marksman', counters: ['hylos', 'ruby', 'esmeralda'], tips: 'Dexter-тэйгээ байрлалаа сольж, ultimate-ыг олон дайсанд хэрэглэ.' },
  { slug: 'beatrix', name: 'Beatrix', role: 'Marksman', counters: ['vale', 'cecilion', 'yve'], tips: 'Нөхцөл байдлаас хамаарч буугаа сольж, зайгаа зөв хадгал.' },
  { slug: 'wanwan', name: 'Wanwan', role: 'Marksman', counters: ['atlas', 'tigreal', 'johnson'], tips: 'Passive нь CC-г арилгадаг тул tank-уудын lockdown-оос амархан гарна.' },
  { slug: 'brody', name: 'Brody', role: 'Marksman', counters: ['martis', 'paquito', 'x-borg'], tips: 'Early game-д хүчтэй тул lane-ээ түрэмгий тоглож давуу тал ав.' },
  // Supports
  { slug: 'angela', name: 'Angela', role: 'Support', counters: ['aldous', 'saber'], tips: 'Ultimate-аар assassin-д онилогдсон багийн гишүүн рүүгээ шууд нэгд.' },
  { slug: 'estes', name: 'Estes', role: 'Support', counters: ['cecilion', 'eudora', 'pharsa'], tips: 'Удаан тулаанд heal-ээр багаа амьд байлгаж poke-ыг үгүй болго.' },
  { slug: 'rafaela', name: 'Rafaela', role: 'Support', counters: ['lylia', 'karina', 'ling'], tips: 'Slow болон stun-аар зугтаж буй дайсныг багтаа барьж өг.' },
  { slug: 'mathilda', name: 'Mathilda', role: 'Support', counters: ['franco', 'khufra', 'johnson'], tips: 'Shield болон хурдаар хамгаалагдсан багийн гишүүнээ engage-ээс гарга.' },
  { slug: 'floryn', name: 'Floryn', role: 'Support', counters: ['helcurt', 'eudora', 'nana'], tips: 'Lantern-аа carry-д өгч, ultimate-ыг газрын зургийн хаанаас ч хэрэглэ.' },
  { slug: 'diggie', name: 'Diggie', role: 'Support', counters: ['chou', 'tigreal', 'khufra', 'atlas'], tips: 'Time Journey-г дайсны том CC-ийн дараа шууд ашиглаж багаа чөлөөл.' },
];

function build(seed: HeroSeed[]): Hero[] {
  const slugs = new Set(seed.map((h) => h.slug));
  for (const h of seed) {
    for (const c of h.counters) {
      if (!slugs.has(c)) throw new Error(`MLBB dataset: ${h.slug} counters unknown hero "${c}"`);
    }
  }
  return seed.map((h) => ({
    ...h,
    counteredBy: seed.filter((o) => o.counters.includes(h.slug)).map((o) => o.slug),
  }));
}

export const MLBB_HEROES: readonly Hero[] = Object.freeze(build(SEED));
