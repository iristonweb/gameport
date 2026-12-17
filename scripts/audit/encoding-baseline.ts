import { normalizeServerName } from '../../src/lib/text/normalize';

interface Case {
  name: string;
  input: string;
  expectedOut?: string;
  requireSame?: boolean;
  requireFixed?: boolean;
}

const CASES: Case[] = [
  {
    name: 'french-acute-real',
    input: '[FR] ADRP | RP M\u00C3\u00A9di\u00C3\u00A9val Francophone | DEV',
    expectedOut: '[FR] ADRP | RP M\u00E9di\u00E9val Francophone | DEV',
    requireFixed: true,
  },
  {
    name: 'bullet-real',
    input: '\u00E2\u20AC\u00A2Happy\u00C2\u00B7Hour\u00C2\u00B7Gaming\u00E2\u20AC\u00A2 Club',
    expectedOut: '\u2022Happy\u00B7Hour\u00B7Gaming\u2022 Club',
    requireFixed: true,
  },
  {
    name: 'german-umlaut-real',
    input: 'Jaa jaa... damit k\u251C\u00C2nnte man tolle Sachen machen',
    expectedOut: 'Jaa jaa... damit k\u00F6nnte man tolle Sachen machen',
    requireFixed: false,
  },
  {
    name: 'spanish-legit',
    input: 'BAROTRAUMA ESPA\u00D1A - Libre - Votaci\u00F3n',
    requireSame: true,
  },
  {
    name: 'decor-legit',
    input: '\u2770Eclipse Gaming\u2771 \u2503 DWURP\u2503 Open Beta',
    requireSame: true,
  },
  {
    name: 'cyrillic-legit',
    input: '[RU] RUSTCOLA #2 SOLO |X2,KITS| \u0413\u041B\u041E\u0411\u0410\u041B \u0412\u0410\u0419\u041F 11.12',
    requireSame: true,
  },
  {
    name: 'emoji-legit',
    input: 'Test \uD83D\uDE80 server',
    requireSame: true,
  },
  {
    name: 'cjk-legit',
    input: '\u4E2D\u6587\u670D\u52A1\u5668',
    requireSame: true,
  },
];

let hardFail = false;

for (const c of CASES) {
  const out = normalizeServerName(c.input, 160);
  const inputHasQ = c.input.includes('?');
  const outHasQ = out.includes('?');

  let status = 'OK';

  if (c.requireSame && out !== c.input) {
    status = 'VALID_DEGRADED';
    hardFail = true;
  }

  if (!inputHasQ && outHasQ) {
    status = 'QUESTION_INTRODUCED';
    hardFail = true;
  }

  if (c.requireFixed && c.expectedOut && out !== c.expectedOut) {
    status = 'CORRUPT_NOT_REPAIRED';
    hardFail = true;
  }

  if (!hardFail && !c.requireSame && !c.requireFixed && c.expectedOut && out !== c.expectedOut) {
    status = 'PARTIAL';
  }

  console.log(status + ' | ' + c.name);
  console.log('  in : ' + c.input);
  console.log('  out: ' + out);
  if (c.expectedOut) console.log('  exp: ' + c.expectedOut);
  console.log('');
}

console.log('HARD_FAIL=' + String(hardFail));
process.exitCode = hardFail ? 1 : 0;