# GAMEPORT Quality Gates

Generated: 2026-12-16 17:31:32 +03:00

## typecheck
Exit: 0
```text

> @gameport/web@0.1.0 typecheck C:\projects\GAMEPORT
> tsc --noEmit

```

## lint
Exit: 2
```text

> @gameport/web@0.1.0 lint C:\projects\GAMEPORT
> eslint .

node.exe : 
C:\Users\irist\AppData\Roaming\npm\pnpm.ps1:24 Р·РЅР°Рє:5
+     & "node$exe"  "$basedir/node_modules/pnpm/bin/pnpm.cjs" $args
+     ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
    + CategoryInfo          : NotSpecified: (:String) [], RemoteException
    + FullyQualifiedErrorId : NativeCommandError
 
Oops! Something went wrong! :(

ESLint: 9.39.5

TypeError: Converting circular structure to JSON
    --> starting at object with constructor 'Object'
    |     property 'configs' -> object with constructor 'Object'
    |     property 'flat' -> object with constructor 'Object'
    |     ...
    |     property 'plugins' -> object with constructor 'Object'
    --- property 'react' closes the circle
Referenced from: 
    at JSON.stringify (<anonymous>)
    at file:///C:/projects/GAMEPORT/node_modules/.pnpm/@eslint+eslintrc@3.3.7/node_modules/@eslint/eslintrc/lib/shared/
config-validator.js:308:45
    at Array.map (<anonymous>)
    at ConfigValidator.formatErrors (file:///C:/projects/GAMEPORT/node_modules/.pnpm/@eslint+eslintrc@3.3.7/node_module
s/@eslint/eslintrc/lib/shared/config-validator.js:299:23)
    at ConfigValidator.validateConfigSchema (file:///C:/projects/GAMEPORT/node_modules/.pnpm/@eslint+eslintrc@3.3.7/nod
e_modules/@eslint/eslintrc/lib/shared/config-validator.js:330:84)
    at ConfigArrayFactory._normalizeConfigData (file:///C:/projects/GAMEPORT/node_modules/.pnpm/@eslint+eslintrc@3.3.7/
node_modules/@eslint/eslintrc/lib/config-array-factory.js:676:19)
    at ConfigArrayFactory._loadConfigData (file:///C:/projects/GAMEPORT/node_modules/.pnpm/@eslint+eslintrc@3.3.7/node_
modules/@eslint/eslintrc/lib/config-array-factory.js:641:21)
    at ConfigArrayFactory._loadExtendedShareableConfig (file:///C:/projects/GAMEPORT/node_modules/.pnpm/@eslint+eslintr
c@3.3.7/node_modules/@eslint/eslintrc/lib/config-array-factory.js:946:21)
    at ConfigArrayFactory._loadExtends (file:///C:/projects/GAMEPORT/node_modules/.pnpm/@eslint+eslintrc@3.3.7/node_mod
ules/@eslint/eslintrc/lib/config-array-factory.js:814:25)
    at ConfigArrayFactory._normalizeObjectConfigDataBody (file:///C:/projects/GAMEPORT/node_modules/.pnpm/@eslint+eslin
trc@3.3.7/node_modules/@eslint/eslintrc/lib/config-array-factory.js:752:25)
С‚РђР™ELIFECYCLEС‚РђР™ Command failed with exit code 2.
```

## build
Exit: 1
```text

> @gameport/web@0.1.0 build C:\projects\GAMEPORT
> next build

С‚Р¦в–“ Next.js 16.4.6 (Turbopack)
- Environments: .env.local
С‚Р¬РЈ Running next.config.ts took 76ms

node.exe : 
C:\Users\irist\AppData\Roaming\npm\pnpm.ps1:24 Р·РЅР°Рє:5
+     & "node$exe"  "$basedir/node_modules/pnpm/bin/pnpm.cjs" $args
+     ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
    + CategoryInfo          : NotSpecified: (:String) [], RemoteException
    + FullyQualifiedErrorId : NativeCommandError
 
> Build error occurred
Error: Both middleware file "./middleware.ts" and proxy file "./proxy.ts" are detected. Please use "./proxy.ts" only. L
earn more: https://nextjs.org/docs/messages/middleware-to-proxy
    at ignore-listed frames
С‚РђР™ELIFECYCLEС‚РђР™ Command failed with exit code 1.
```

