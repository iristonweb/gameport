# GAMEPORT Quality Gates After I2 Data Quality Patch

Generated: 2026-12-16 17:58:23 +03:00

## typecheck
Exit: 2
```text

> @gameport/web@0.1.0 typecheck C:\projects\GAMEPORT
> tsc --noEmit

app/api/v1.1/server/catalog/route.ts(3,45): error TS2307: Cannot find module '@/lib/catalog-sanitize' or its corresponding type declarations.
scripts/mass-max.ts(8,49): error TS2307: Cannot find module '../src/lib/data/server-quality' or its corresponding type declarations.
вЂ‰ELIFECYCLEвЂ‰ Command failed with exit code 2.
```

## lint
Exit: 0
```text

> @gameport/web@0.1.0 lint C:\projects\GAMEPORT
> eslint . --config eslint.config.gameport-temp.cjs

```

## test
Exit: 1
```text

> @gameport/web@0.1.0 test C:\projects\GAMEPORT
> vitest run

node.exe : [33m(!) Your Vite config uses features that are unsupported by `configLoader: 'native'`, which is planned t
o become the default in a future major version of Vite:
C:\Users\irist\AppData\Roaming\npm\pnpm.ps1:24 Р·РЅР°Рє:5
+     & "node$exe"  "$basedir/node_modules/pnpm/bin/pnpm.cjs" $args
+     ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
    + CategoryInfo          : NotSpecified: ([33m(!) Your V...ersion of Vite::String) [], RemoteException
    + FullyQualifiedErrorId : NativeCommandError
 
  - ESM syntax in a file loaded as CommonJS (vitest.config.ts:1:1). Use a `.mjs` extension or set `"type": "module"` in
 the closest package.json
Set `VITE_CONFIG_NATIVE_IGNORE_WARNING=true` to suppress this warning.[39m

[1m[30m[46m RUN [49m[39m[22m [36mv5.1.2 [39m[90mC:/projects/GAMEPORT[39m

 [32mвњ“[39m tests/unit/db/dedupe.test.ts [2m([22m[2m2 tests[22m[2m)[22m[32m 5[2mms[22m[39m
 [31mвќЇ[39m tests/unit/text/encoding.test.ts [2m([22m[2m6 tests[22m[2m | [22m[31m2 failed[39m[2m)[22m[32m 25[2mms[22m[39m
   [31mвќЇ[39m text normalization [2m(6)[22m
[31m     [31mГ—[31m removes control characters and collapses whitespace[39m[32m 20[2mms[22m[39m
[31m     [31mГ—[31m repairs UTF-8 bytes incorrectly represented as Latin-1[39m[32m 1[2mms[22m[39m
     [32mвњ“[39m keeps readable ASCII server names[32m 0[2mms[22m[39m
     [32mвњ“[39m repairs box-drawing mojibake heuristically[32m 0[2mms[22m[39m
     [32mвњ“[39m normalizeNullable converts placeholders and numeric IP-like modes to null[32m 1[2mms[22m[39m
     [32mвњ“[39m normalizeTags deduplicates and limits tags[32m 1[2mms[22m[39m
 [32mвњ“[39m tests/premium.test.ts [2m([22m[2m4 tests[22m[2m)[22m[32m 5[2mms[22m[39m

[31mвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇ[39m[1m[41m Failed Tests 2 [49m[22m[31mвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇ[39m

[41m[1m FAIL [22m[49m tests/unit/text/encoding.test.ts[2m > [22mtext normalization[2m > [22mremoves control cha
racters and collapses whitespace
[31m[1mAssertionError[22m: expected 'ab c' to be 'a b c' // Object.is equality[39m

Expected: [32m"a[7m [27mb c"[39m
Received: [31m"ab c"[39m

[36m [2mвќЇ[22m tests/unit/text/encoding.test.ts:[2m10:42[22m[39m
    [90m  8|[39m [34mdescribe[39m([32m'text normalization'[39m[33m,[39m () [33m=>[39m {
    [90m  9|[39m   [34mit[39m([32m'removes control characters and collapses whitespace'[39m[33m,[39m () [33m=>
[39m {
    [90m 10|[39m     [34mexpect[39m([34mnormalizeText[39m([32m'a\u0000b  c'[39m))[33m.[39m[34mtoBe[39m([32
m'a b c'[39m)[33m;[39m
    [90m   |[39m                                          [31m^[39m
    [90m 11|[39m   })[33m;[39m
    [90m 12|[39m   [34mit[39m([32m'repairs UTF-8 bytes incorrectly represented as Latin-1'[39m[33m,[39m () [33
m=>[39m {

[31m[2mвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇ[1/2]вЋЇ[22m[39m

[41m[1m FAIL [22m[49m tests/unit/text/encoding.test.ts[2m > [22mtext normalization[2m > [22mrepairs UTF-8 bytes
 incorrectly represented as Latin-1
[31m[1mAssertionError[22m: expected 'РўС‚РµСЃС‚' to contain 'РўРµСЃС‚'[39m

Expected: [32m"РўРµСЃС‚"[39m
Received: [31m"Рў[7mС‚[27mРµСЃС‚"[39m

[36m [2mвќЇ[22m tests/unit/text/encoding.test.ts:[2m16:22[22m[39m
    [90m 14|[39m     const broken = '\u00D0\u00A2\u00D1\u0082\u00D0\u00B5\u00D1\u0081\uвЂ¦
    [90m 15|[39m     [35mconst[39m repaired [33m=[39m [34mnormalizeText[39m(broken)[33m;[39m
    [90m 16|[39m     [34mexpect[39m(repaired)[33m.[39m[34mtoContain[39m([32m'РўРµСЃС‚'[39m)[33m;[39m
    [90m   |[39m                      [31m^[39m
    [90m 17|[39m     [34mexpect[39m(repaired)[33m.[39mnot[33m.[39m[34mtoContain[39m([32m'\u00D0'[39m)[33m;
[39m
    [90m 18|[39m     [34mexpect[39m(repaired)[33m.[39mnot[33m.[39m[34mtoContain[39m([32m'\uFFFD'[39m)[33m;
[39m

[31m[2mвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇ[2/2]вЋЇ[22m[39m


[2m Test Files [22m [1m[31m1 failed[39m[22m[2m | [22m[1m[32m2 passed[39m[22m[90m (3)[39m
[2m      Tests [22m [1m[31m2 failed[39m[22m[2m | [22m[1m[32m10 passed[39m[22m[90m (12)[39m
[2m   Start at [22m 17:58:16
[2m   Duration [22m 889ms[2m (import 85%, transform 8%, tests 5%, worker 3%)[22m

вЂ‰ELIFECYCLEвЂ‰ Test failed. See above for more details.
```

## build
Exit: 1
```text

> @gameport/web@0.1.0 build C:\projects\GAMEPORT
> next build

в–І Next.js 16.4.6 (Turbopack)
- Environments: .env.local
вњ“ Running next.config.ts took 44ms

  Creating an optimized production build ...
node.exe : 
C:\Users\irist\AppData\Roaming\npm\pnpm.ps1:24 Р·РЅР°Рє:5
+     & "node$exe"  "$basedir/node_modules/pnpm/bin/pnpm.cjs" $args
+     ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
    + CategoryInfo          : NotSpecified: (:String) [], RemoteException
    + FullyQualifiedErrorId : NativeCommandError
 
> Build error occurred
Error: Turbopack build failed with 1 error:
./app/api/v1.1/server/catalog/route.ts:3:1
Error: Module not found: Can't resolve '@/lib/catalog-sanitize'
  [90m1 |[0m [36mimport[0m { [33mNextResponse[0m } [36mfrom[0m [32m"next/server"[0m;
  [90m2 |[0m [36mimport[0m { loadCatalog } [36mfrom[0m [32m"@/lib/catalog"[0m;
[31m[1m>[0m [90m3 |[0m [36mimport[0m { sanitizeCatalogResponseRows } [36mfrom[0m [32m"@/lib/catalog-sanitize"
[0m;
  [90m  |[0m [31m[1m^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^[0m
  [90m4 |[0m [36mexport[0m [36mconst[0m runtime = [32m"nodejs"[0m;
  [90m5 |[0m [36mexport[0m [36mconst[0m dynamic = [32m"force-dynamic"[0m;
  [90m6 |[0m [36mexport[0m [36masync[0m [36mfunction[0m [33mGET[0m() {

Import map: aliased to relative './src/lib/catalog-sanitize' inside of [project]/


https://nextjs.org/docs/messages/module-not-found


    at <unknown> (https://nextjs.org/docs/messages/module-not-found)
вЂ‰ELIFECYCLEвЂ‰ Command failed with exit code 1.
```

