import type { Track } from './types.ts';

// Titles only: employers often pick the wrong category on the job boards.
const NOT_TECH =
  /\b(sales?|marketing|retailer?|teacher|trainer|instructor|lecturer|tutor|recruit\w*|accountant|cashier|property|real estate|training & development|business develop\w*|data entry)\b/i;

// Consultancy tenders, whose long titles mention databases and "programming" in passing.
const TENDER = /\b(consulting firm|consultancy|request for (quotation|proposals?))\b/i;

const SOFTWARE = [
  /\bsoftware\b/i,
  /\bdevelopers?\b/i,
  /\bprogramm(er|ers|ing)\b/i,
  /\bfull[\s-]?stack\b/i,
  /\b(front|back)[\s-]?end\b/i,
  /\b(web|app|mobile|frontend|backend)\s+(development|engineer)/i,
  /\b(systems?|applications?)\s+development\b/i,
  /\b(ios|android|flutter|react|laravel|php|java|python|golang|node\.?js)\b/i,
  /(^|\s)\.net\b/i,
  /\b(devops|devsecops|sre|site reliability)\b/i,
  /\b(qa|test|quality assurance)\s+(automation|engineer|tester)/i,
  /\b(data|machine learning|ml|ai|blockchain)\s+(engineer|scientist)/i,
  /\b(solutions?|technical|cloud)\s+architect/i,
  /\bui\s*[/&-]?\s*ux\b/i,
  /\bscrum master\b/i,
  /អ្នកសរសេរកម្មវិធី/,
];

const IT = [
  /\bIT\b/, // case-sensitive, so the word "it" never matches
  /\bI\.T\b/,
  /\bICT\b/,
  /\binformation technology\b/i,
  /\b(chief (information|technology) officer|CIO|CTO)\b/i,
  /\bnetwork\s+(\w+\s+)?(engineer|admin\w*|officer|supervisor|specialist|technician)/i,
  /\b(system|systems|linux|server)\s+(\w+\s+)?(admin\w*|engineer)/i,
  /\b(cyber\s?security|cyber|information security|penetration tester)\b/i,
  /\bcloud\b/i,
  /\b(data|business intelligence|bi)\s+analyst/i,
  /\b(database|dba)\b/i,
  /\bhelp\s?desk\b/i,
];

/** Bongthom packs several positions into one title ("Admin, and Software Developer"). */
const positions = (title: string) => title.split(/,|;|\s+and\s+|\s*និង\s*/i);

export function classify(rawTitle: string): Track | null {
  const title = rawTitle.replace(/training\s+and\s+development/gi, 'training & development'); // one phrase, not two jobs
  if (TENDER.test(title)) return null;
  let track: Track | null = null;
  // The whole title is checked only when nothing in it looks non-technical,
  // since splitting can break up phrases such as "Development and Engineering".
  const parts = NOT_TECH.test(title) ? positions(title) : [title, ...positions(title)];
  for (const part of parts) {
    if (NOT_TECH.test(part)) continue;
    if (SOFTWARE.some((re) => re.test(part))) return 'software';
    if (IT.some((re) => re.test(part))) track = 'it';
  }
  return track;
}

const SKILLS: [string, RegExp][] = [
  ['JavaScript', /\bjavascript\b/i],
  ['TypeScript', /\btypescript\b/i],
  ['React', /\breact(\.?js)?\b(?!\s*native)/i],
  ['React Native', /\breact[\s-]native\b/i],
  ['Vue', /\bvue(\.?js)?\b/i],
  ['Angular', /\bangular(js)?\b/i],
  ['Next.js', /\bnext\.?js\b/i],
  ['Node.js', /\bnode(\.?js)\b/i],
  ['PHP', /\bphp\b/i],
  ['Laravel', /\blaravel\b/i],
  ['Java', /\bjava\b(?!\s*script)/i],
  ['Spring', /\bspring\s?(boot|framework|mvc)\b/i],
  ['Kotlin', /\bkotlin\b/i],
  ['Swift', /\bswift(ui)?\b(?!\s*(code|payment|transfer|message))/i],
  ['Flutter', /\bflutter\b/i],
  ['Android', /\bandroid\b/i],
  ['iOS', /\bios\b/i],
  ['Python', /\bpython\b/i],
  ['Django', /\bdjango\b/i],
  ['Go', /\bgolang\b/i],
  ['C#', /(^|[^\w])c#/i],
  ['.NET', /(^|[^\w])(asp)?\.net\b/i],
  ['C++', /(^|[^\w])c\+\+/i],
  ['SQL', /\b(sql|mysql|postgres(ql)?|mssql|pl\/sql)\b/i],
  ['PostgreSQL', /\bpostgres(ql)?\b/i],
  ['MySQL', /\bmysql\b/i],
  ['Oracle', /\boracle\b/i],
  ['MongoDB', /\bmongo\s?db\b/i],
  ['Redis', /\bredis\b/i],
  ['Docker', /\bdocker\b/i],
  ['Kubernetes', /\b(kubernetes|k8s)\b/i],
  ['AWS', /\b(aws|amazon web services)\b/i],
  ['Azure', /\bazure\b/i],
  ['Linux', /\blinux\b/i],
  ['Git', /\bgit(hub|lab)?\b/i],
  ['CI/CD', /\bci\s*\/\s*cd\b/i],
  ['Odoo', /\bodoo\b/i],
  ['Figma', /\bfigma\b/i],
];

export const extractSkills = (text: string): string[] =>
  SKILLS.filter(([, re]) => re.test(text)).map(([name]) => name);
