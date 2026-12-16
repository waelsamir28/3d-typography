# ALGAMMAL 3D DESIGN STUDIO
Professional 3D Typography & Graphic Design Engine — يعمل دون إنترنت (Offline) · Windows 10/11 x64 (via the Electron shell in `desktop/`).

> تطوير وبرمجة: م / وائل الجمال · 01222355769 — جميع الحقوق محفوظة | 2026 - 2027

## Structure
| Path | Purpose |
|---|---|
| `src/` | The application (React + Three.js/WebGL2 + HarfBuzz). `npm run build` → single offline file `dist/index.html` |
| `desktop/` | Windows shell (Electron): NSIS **installer** + **Portable EXE** configuration, machine-GUID binding |
| `developer/ALGAMMAL-License-Manager.html` | **Standalone developer/support page.** Not referenced by the app, never copied to `dist/` or the installer |

## Main engine facts
* **True 3D**: glyph outlines (HarfBuzz → Bezier → `THREE.Shape`) are extruded with real bevels (1–10 segments), smooth/creased normals, inflate (balloon), 3 material groups (inner face / side face / outer rim) + optional glass casing shell.
* **Arabic & English — 50 bundled fonts** (25 Arabic: Cairo, Tajawal, Almarai, Changa, Lalezar, Marhey, Aref Ruqaa, Reem Kufi, Noto Kufi, Amiri, Noto Naskh, Noto Sans Arabic, Alexandria, El Messiri, Lemonada, Kufam, Mada, Readex Pro, Baloo Bhaijaan 2, Mirza, Lateef, Scheherazade, Jomhuria, Katibeh, Rakkas · 25 English: Anton, Bebas Neue, Righteous, Cinzel, Outfit, Oswald, Playfair Display, Poppins, Montserrat, Raleway, Roboto, Pacifico, Lobster, Bungee, Orbitron, Press Start 2D, Russo One, Black Ops One, Aclonica, Luckiest Guy, Fredoka, Titan One, Bowlby One, Bangers, Alfa Slab One — bundled, no internet) + import TTF/OTF/WOFF. Real HarfBuzz shaping: joining, RTL, ligatures, tashkeel. New **Fonts** library tab with live font cards.
* **Deformations** (real vertex warps): Arc bend, italic skew, wave, twist, flag, bulge, perspective taper, inflate, + 3D rotation/perspective camera.
* **PBR**: metalness, roughness, clearcoat (+roughness), reflection, opacity, transmission/IOR/thickness, specular, iridescence, emissive; procedural normal/roughness maps (22 maps: Brushed, Carbon Hex, Glitter, Diamond, Water Drops, Islamic Geometric, Foil, Rough Gold, Hammered, Leather, Wood, Dragon Scales, Knurled Steel, Sand, Crackle, Ripple, Weave, Marble, Circuit, Honeycomb, Camo, Topographic) + custom normal map upload + **add material from any image** (photo/pattern → surface colour map, saved to *My materials*).
* **Pro shaping controls**: vanishing taper, extrusion lean X/Y (long-shadow / retro), real-geometry surface relief (rock/ice/lava), word spacing, letter jitter, letter case.
* **Pro surface controls**: shine boost, sheen (satin/velvet), anisotropy (stretched highlights), specular tint, glass dispersion + absorption tint.
* **Lighting studio**: Key / Fill / Rim / Back / Top / Bounce (colour, intensity, XYZ, softbox size), environment rotation & blur, tone mapping (Neutral / ACES / AgX / Cineon / Linear), shadow colour, vignette / film grain / chromatic aberration (skipped in transparent exports), IBL reflections built from the rig, shadows (soft + contact), Bloom, Neon bloom, Ambient occlusion (GTAO), Lens glow, Shine sweep.
* **Library — 50 / 50 / 50 / 50 / 50**: **50 templates**, **50 styles** in 4 groups + user styles, **50 built-in materials**, **50 scenes** + favourite scenes, **50 backgrounds** (Studio / Gradient / Luxury / Neon / Pattern / Minimal — gradients up to 4 colour stops, 11 overlay patterns, image backgrounds, transparent PNG), **50 fonts** (25 Arabic + 25 English). Real 3D-rendered thumbnails (rendered progressively by the 3D engine itself) + search in every tab. Presets are *settings only* — they are applied to the live text/logo; the words, font and layers stay editable.
* **Logo → 3D**: *Add Logo (transparent → 3D)* imports a transparent PNG / WebP / SVG logo, auto-traces its silhouette and extrudes it — then treats it exactly like 3D text (bevel, inflate, deformation, PBR material, lighting, export). Modes: **3D solid** (extruded silhouette, artwork on the front faces or solid colour) and **Flat** (textured plane). Background key: auto / alpha / white / dark.
* **Quick bar**: floating one-click bar — **Lighting** (7 rigs + toggles), **3D Relief** (depth/thin/inflate/chamfer/faceted gem/rock relief/glass casing/3D taper/long shadow + Arc/Italic/Wave/Twist/Flag/Bulge/Perspective), **Material** (quick materials, My materials, save + add from image), **Background** (8 gradients, patterns, upload, remove BG), **Add Logo**, **Surprise** (random template + scene).
* **App icon & 3D splash**: the ALGAMMAL logo is the installed app icon (favicon, Electron window/installer icon) and is rendered as a real floating 3D object on the start screen.
* **Layers**: text, **logo**, 3D object, shape, decoration, light + system layers (lighting / shadow / background); add, delete, duplicate, hide, lock, reorder, move, scale, opacity; undo/redo.
* **Export**: PNG (true alpha, no white fringes), JPG, WebP, SVG (flat front outline), PDF (raster page), PSD (independent layers), OBJ, turntable sprite sheet; 1080 / 1920 / 2K / 4K / custom.
* **Projects**: `.algproj` (editable JSON, optional AES-256-GCM password), local library + 12 rolling auto-backups encrypted at rest with a device-bound key.
* **6 themes** (Magic Theme button cycles; list menu; persisted) — UI only, never changes design colours.

## Licensing (offline, hardware-bound, digitally signed)
1. User opens **تفعيل البرنامج – Activate**, copies the **Hardware ID** (`ALG-XXXX-XXXX-XXXX-XXXX`).
2. Developer opens `developer/ALGAMMAL-License-Manager.html`, logs in, pastes the ID, chooses type/duration → **Generate Activation Code**.
3. User pastes the code → signature (ECDSA P-256 / SHA-256) + hardware binding + expiry are verified **locally, offline**.
* The app contains only the **public key** (`src/lib/publicKey.ts`). The private key exists only inside an AES-256-GCM vault (PBKDF2-SHA256, 250k iterations) in the developer page — never in `dist/` or the installer.
* **Default developer login (change it immediately via “Change my password”)**: user `admin` · password `ALG-Dev@2026-Wael`.
* Operators: admin (full) / support (generate only). Revoke / move device produce a **signed revocation code** the customer pastes into the Activate window (works offline).
* Unlicensed copies still work; exports are limited to 1920 px.
* Hardware ID: Windows **MachineGuid** inside the Electron build; browser fingerprint + local seed in a plain browser.

## Build the Windows installer & portable EXE
Requires Windows (or Wine) with Node 20+:
```
npm install && npm run build
cd desktop && npm install && npm run dist
```
Output in `desktop/release/`: `ALGAMMAL-3D-DESIGN-STUDIO-1.0.0-nsis.exe` (installer) and `…-portable.exe`.
Requirements: Windows 10/11 64-bit, Intel Core i3 or equivalent, 4 GB RAM (8 GB recommended), WebGL 2.0 / DirectX 11 GPU.

## QA report (executed in headless Chromium with software WebGL, offline `file://`)
| Test | Result |
|---|---|
| Default preview “ALG 3D DESIGN” + “ALGAMMAL PRINT” as real extruded gold meshes | PASS (visually verified) |
| 10 templates applied to live text; text/fonts/layers untouched; thumbnails = real 3D renders | PASS |
| Change words (Latin / Arabic) keeps style; quick text edit | PASS |
| Arabic joining + RTL + tashkeel (Amiri / Cairo) | PASS (visually verified) |
| Deformations (bend + wave + twist, flag, bulge) | PASS |
| Scenes (neon, tunnel, podium …), floor reflections, decor | PASS |
| AO + lens glow + shine sweep enabled (no errors) | PASS |
| 6 themes cycle & loop, UI only | PASS |
| Fullscreen toggle | PASS |
| Splash: real progress 0→100 %, auto-hides, no extra wait | PASS |
| Activation: tampered code, other-device code, valid code, success message, persistence | PASS |
| Developer page: wrong/right password, invalid HWID rejected, code generation | PASS |
| Export: PNG alpha (corner α=0, opaque letters, soft glow), JPG, WebP, SVG, PDF, PSD (8BPS), OBJ, sprite sheet | PASS |
| 2K and 4K (3840×2160) transparent export | PASS |
| Project save/open (password-encrypted), wrong password rejected, local library | PASS |
| AI assistant (local Smart Presets: Arabic/English, quoted text) + undo | PASS |
| Browser console errors during all runs | 0 |

### Honest limitations
* The `.exe` files **could not be produced in this Linux sandbox** — the Electron shell + electron-builder config are provided and must be run on Windows (command above). EXE / Portable testing therefore remains to be done on a Windows machine.
* FPS (60 FPS target) cannot be measured on the software renderer used for testing; the engine renders on demand and uses GPU acceleration on real hardware. 4K export uses a reduced-MSAA, GPU-safe pixel budget (≈9.5 MP).
* SVG is a flat outline (extrusion/lighting can’t be vectorised); PDF embeds the rendered image; OBJ has no materials; PSD layers are rendered pixel layers.
* Gemini cloud assistant needs internet + a valid API key (not testable here); the offline Smart Presets engine is always available.
* Operator roles in the developer page are enforced client-side (the vault is the real secret); keep the developer file private.
