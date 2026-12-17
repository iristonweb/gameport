import { normalizeServerName, repairMojibake } from "../../src/lib/text/normalize";
type Case = [string, string, boolean];
const CASES: Case[] = [
  ["french-acute-real", "[FR] ADRP | RP M\u00C3\u00A9di\u00C3\u00A9val Francophone | DEV", true],
  ["bullet-real", "\u00E2\u20AC\u00A2Happy\u00C2\u00B7Hour\u00C2\u00B7Gaming\u00E2\u20AC\u00A2 Club", true],
  ["german-umlaut-real", "Jaa jaa... damit k\u251C\u00C2nnte man tolle Sachen machen", true],
  ["spanish-legit", "BAROTRAUMA ESPA\u00D1A - Libre - Votaci\u00F3n", false],
  ["decor-legit", "\u2770Eclipse Gaming\u2771 \u2503 DWURP\u2503 Open Beta", false],
  ["cyrillic-legit", "[RU] RUSTCOLA #2 SOLO |X2,KITS| \u0413\u041B\u041E\u0411\u0410\u041B \u0412\u0410\u0419\u041F 11.12", false],
  ["emoji-legit", "Test \uD83D\uDE80 server", false],
  ["cjk-legit", "\u4E2D\u6587\u670D\u52A1\u5668", false],
];
for (const [name, input, expectCorrupt] of CASES) {
  const out = normalizeServerName(input, 160);
  const changed = out !== input;
  const verdict = changed === expectCorrupt ? "OK" : "MISMATCH";
  console.log(verdict + " | " + name + " | expected_corrupt=" + String(expectCorrupt) + " changed=" + String(changed));
  console.log("   in : " + input);
  console.log("   out: " + out);
  console.log("   rep: " + repairMojibake(input));
}