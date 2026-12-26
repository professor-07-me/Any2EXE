# Any2EXE context
## Done
- Phase 1: Electron (sandboxed, context isolated) + React/TS/Vite/Tailwind, BuildAdapter interface.
- Phase 2: sidebar, home, settings (dark/light), about.
## Decisions
- HTML conversion must pass end to end before any framework work.
- Build in an isolated copy; the original ZIP is read-only.
- Package with bundled electron-builder; users need no Node install.
## Phase 3 (done)
ZIP picker/drop handling, safe extraction (yauzl), project detection, multi-project choice. Temp files are deleted after analysis.
## Phase 4 (implemented, NOT verified end to end)
core/build.ts (app-builder-lib, NSIS x64) + core/wrapper.ts (app://site/ protocol). UI: name, version, save folder.
## Verified (Linux, Xvfb, --no-sandbox)
- Build passes; 11 core tests pass, incl. backslash, drive, UNC traversal and reserved names.
- Backslash `..` was already rejected by yauzl; fixed a real gap: `CON .txt` was accepted.
- UI: stubbed file dialog, synthetic drop event, analyse, multi-project selection.
- Generated app code under Linux Electron: CSS, JS modules, fetch, second page, traversal blocked.
- Fixed: packaging inside Electron failed on default_app.asar.
## Not verified
No installer produced: Wine segfaults here. No Windows install/launch/uninstall. Extraction on real NTFS.
Native dialog, OS drag and drop, conversion from a packaged Any2EXE.
## Known limits
First build downloads Electron and NSIS tools (internet). Default icon. No cancel, logs or history. Media seeking untested.
## Windows test preparation
- Scheme registration was already before app readiness; regression test added (12 tests pass).
- Added `npm run e2e:windows` and .github/workflows/windows-e2e.yml. NEITHER HAS RUN.
- Any2EXE Linux folder build works; conversion from it reaches the Wine step (same environment failure).
## Windows verification attempt (actual results)
- GitHub Actions workflow: NOT RUN (no repository access). Windows tests: NOT RUN. No installer produced.
- windows-e2e.mjs now installs Any2EXE, converts through its UI, installs/checks/uninstalls the output. Syntax checked only.
- Linux cross-build produced a portable Windows ZIP of Any2EXE. It has never been launched.
- Added .gitignore. Linux: build passes, 12 tests pass.
## Packaging fix (Linux results, 2026-12-26)
- Bug: electron-builder output shared dist/ with the UI, so build output was packaged into the app. Output is now release/.
- Only en-US Electron locale is packaged. Portable Windows zip: 163 MB -> 151 MB (cross-built, never launched).
- npm ci, build, 12 tests pass. Packaged Linux app runs a conversion up to the Wine step, which fails.
## Windows results
NONE. No Windows test, install or Setup.exe.
## Next
Run .github/workflows/windows-e2e.yml or `npm ci; npm test; npm run dist; npm run e2e:windows` on Windows.
## Supported formats
None confirmed. Phase 4 open.

## Automatic app icon (v3)
- Priority: assets/logo.png, assets/icon.png, public/logo.png, public/icon.png, favicon.ico, favicon.png, HTML icon/shortcut/apple-touch links, then logo/icon/favicon-named png/jpg/webp/ico (shallowest, then alphabetical). No explicit icon setting exists yet.
- Paths are relative to the chosen project folder. Over 10 MB, corrupt or wider than 4:1 is skipped; next candidate is tried; else default Electron icon with a UI message.
- core/icon.ts: sharp resizes with transparent padding to 16-256 px PNGs in an ICO; decode-ico reads source ICO. Used for app exe, installer and uninstaller.
- Files: core/icon.ts, core/decode-ico.d.ts (new), core/build.ts, src/Import.tsx, tests/icon.test.mjs (new), package files. buildHtml now returns {file, icon}.
- Dependencies added: sharp, decode-ico.
- Tested (Linux): build, 19 tests, icon bytes found inside a cross-built Windows app exe.
- Not tested: anything on Windows, installer/uninstaller/shortcut icons, packaged size after adding sharp.
- Limits: small logos are upscaled; SVG/GIF not used; icon detection runs at build time, so it is not shown in analysis.

## Any2EXE logo (v4)
- User-supplied logo: build/icon.png, build/icon.ico (16-256), sidebar image src/assets/logo.png.
- package.json sets it for the app exe, installer and uninstaller. Generated apps still use their own project logo.
- Tested on Linux only; not seen on Windows.
