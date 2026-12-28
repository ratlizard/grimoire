# grimoire reference

What `CLAUDE.md` does not need every change to carry: the account behind each
rule, the file-by-file and check-by-check tables, the measurements, and the
history. Moved out of `CLAUDE.md` verbatim on 28 September 2026, when that
guide was cut to the rules every change needs, so that a session reads the
rules whole and this by section. `../tools/find.sh <words>` (from the
workspace) searches it with every other guide, handoff and log; `CLAUDE.md`
ends with this file's contents and what each section answers.

### What this is, in full


**Grimoire** is a GitHub Pages static site of tools for reading, and in a
narrow way editing, the data of *Cythera* (Ambrosia Software, 1999) and of
classic Mac OS files generally. Published at
<https://ratlizard.github.io/grimoire/>. The whole of it is `index.html`,
`canvas.html`, `js/` and `utilities/`.

#### The repositories

The work is split across seven, checked out flat beside each other. A session
that clones one gets none of the rest, so paths across them are never assumed.
**You are in `grimoire`.** Every other repository is read from here, never
written to:

| | |
|---|---|
| **`ratlizard/grimoire`** | **public, GitHub Pages. This one.** |
| `ratlizard/alchemy` | public. Dormant, not archived: nothing in it deploys and neither attempt is being worked on, but both may be resumed. `port/` is the native PowerPC port and still builds and passes its smoke invariants; `mobile/` is the emulator shell that used to be `mobile.html` here. Where this file says the port decodes a format differently, the detail is there. |
| `ratlizard/cythera-workbench` | private. The Python tools that analyse the executable, and the notes and handoffs of the systemless work. Nothing here depends on it. |
| `ratlizard/wolflizard` | public fork of benletchford/systemless, where running the game happens. Its HFS reader is what the disk-image writer here is round-tripped through, and its WebAssembly build is what `ratlizard.github.io` runs. |
| `ratlizard/ratlizard.github.io` | public, GitHub Pages. The browser player — the game running on the fork's WebAssembly build, at the bare `https://ratlizard.github.io/`. It was `alchemy/web/` until 8 September 2026, and it is where "play" lives now rather than here. |
| `ratlizard/delvmod` | public fork of Bryce Schroeder's reference implementation of the Delver formats — the correctness oracle for Cythera's own (see **delvmod is the correctness oracle**). It is the submodule. |

The game clock, the healing, the talk balloon, what a command spends and the
enemy table are read out of the application's PowerPC code by the page itself
(`js/mac-ppc.js`, `pefLoad`, the Mechanics sheet's `exe*` readers), each
linked to the instruction that holds it. Other findings quoted here as read
"out of the executable" — the cheat-key table, the save format — were traced
from Cythera's own binary with disassembly tooling kept outside this
repository. What those traces established is written down here, at the point
it is used; the tooling is not needed to read, run or check anything in this
tree.

`reference/` is the directory you put your own copy of the game into. It is
gitignored and supplied by you; the snapshot and oracle checks read it, and
fall back to fetching the installer when it is absent.

**There is no build step.** The site is without a `package.json`, a
lockfile or a `requirements.txt`. `.nojekyll` at the root disables Jekyll processing, so
every file is served exactly as committed. The one workflow,
`.github/workflows/checks.yml`, runs the checks and builds nothing (*The
checks on GitHub*, under *The checks*).

**The viewer is `index.html`**, so the site is reached at `/grimoire`. It
was `explorer.html` until September 2026, and a redirect under the old name
carried deep links over until 9 September, when it was removed: the site
had been measured to have no readers, and nothing but the retired
`alchemy/mobile/` pages linked to the old name. Every other page is reached
by its own filename.

**Pushing to `main` deploys the site.** Whatever lands in `main` is live within
a minute or two. There is no staging environment and nothing catches a broken
page for you — run the checks below before pushing.

**`cythera-workbench/doc/GRIMOIRE-NEXT.md` is this repository's handoff** —
decisions, open questions and what was learned, read in full by a session
working here and edited only by one. It never carries a tip, a version or a
count: the suite prints its own figures and the workspace's `tools/status.sh`
derives the rest. Every item in it has a name that does not change,
`grimoire/<word>-<six characters>`; cite the name rather than a position in the
list, and grep the six characters to find every mention of it. It sat here as
an ignored `NEXT.md` until 14 September 2026; see the workbench's `CLAUDE.md`
for why it moved.

**GitHub Pages gives no logs and no analytics, and the site carries no
tracking.** Measured 8 September 2026 rather than assumed, and the numbers
are re-checkable at any time:

| signal | how to read it | 8 Sep 2026 |
|---|---|---|
| archive.org item `cythera-installers` | somebody got past the gate and pressed *Download and open* — the page tries this item first | **17 downloads, ever** (public since Mar 2024) |
| archive.org item `tucows_205568_Cythera` | the fallback item, mostly pre-dating us | 354 since 2004 |
| `gh api repos/ratlizard/grimoire/traffic/views` | views of the **repository page on github.com**, not of the site; 14-day window, needs push access | 13 views, **1 unique** |
| stars / forks / watchers | — | 0 / 0 / 0 |

The archive.org count is the usable one, and it is a floor: a remembered copy
in IndexedDB, `?src=`, and a dropped file all bypass the download, our own
`utilities/fetch_game.mjs` inflates it, and a third-party
uploader posted the item, so there is no per-day page to reach. The repo's *clones* figure
(433, 114 unique in the same fortnight) is mirrors and crawlers, not readers —
one human viewed the page in that window.

**Two conclusions were drawn from that and both are standing decisions.**
Nobody is using the site yet, which is the footing the maintainer's
*push without asking* rule rests on; re-check the installer count before
assuming it still holds. And the site stays on GitHub Pages: Netlify's
analytics is paid, Cloudflare's free tier is a beacon script you could add
here without moving, and moving would change the URL, which the deep-link
design (`#c=135&r=8801`) exists to protect. If page views are ever wanted, a cookieless script tag is the whole
of the change and it does not cross the no-build-step line.

The maintainer asked on 5 September 2026 to be credited under the handle
**EgadZoundsGadzooks**; it is a handle, not a name, and it appears in the
page's footer credits and nowhere else (it was on the Tools tab until
8 September, when the two credit lists became one).

**The site has a version**, `GRIMOIRE_VERSION` in `index.html`, shown at the
top of the page as "Grimoire v1.0.0". It began at 1.0.0 on 5 September 2026,
two days after the site went public. Bump it by hand in the commit that
changes what a visitor sees: the middle number for a feature, the last for a
fix. It was checked by nothing until 14 September 2026 — no utility in
`utilities/` so much as mentioned `GRIMOIRE_VERSION` — so it was easy to
forget, and it was forgotten: the five section moves of 13 September shipped
while the page still said 1.66.0. **`utilities/version_check.mjs` is what
reads it now**: it compares this tree against `origin/main` and fails if any
of `index.html`, `canvas.html`, `js/` or `res/` differs while the number does
not, or if the number goes backwards. It judges nothing else — feature against
fix is still the author's call — and it skips, saying so, outside a git
checkout or without a baseline ref, which is what a session handed the files
without their history has. Its own first run reported a skip when it should
have failed, because `git show <ref>:index.html` returns 1.4 MB and Node's
default pipe buffer is 1 MB; the `maxBuffer` and the failure-rather-than-skip
in that file are both from that hour.

**Fronts landing together do not stop on the number.** Two fronts that start
from one version both bump the line, so the second conflicts on it, or merges
cleanly to a number that two commits share, and `version_check.mjs` fails the
second because the number has to exceed the deployed one. On 28 October 2026
sessions landing together changed the number by hand and landed again.
`.gitattributes` sends `index.html` to the merge driver
`utilities/version_merge.mjs`, which applies the bump a commit made to the
number already on main. When the commit moved the middle number, main's middle
number goes up by one and the last number goes to zero. When it moved the last
number, main's last number goes up by one. A commit that did not move the number
leaves main's, and a conflict that is more than the version line stays a
conflict. `.merge-drivers` is the file `tools/front.sh` reads to register the
driver in the repository's git configuration, in `new` and again in `land`.
`utilities/version_merge_check.mjs` rebases real commits with the driver on
scratch repositories and fails when the number is wrong. Its control, without
the driver, has to end on main's number.

### Working beside the forks, in full


Two other repositories are read while working here and neither is ever
written to. **delvmod** is the correctness oracle for Cythera's own formats;
**wolflizard** — the fork of benletchford/systemless, and the checkout is
`wolflizard/` since 8 September 2026 — is where running the game moved, and
its HFS reader is what the disk-image writer is round-tripped through. Both are forks under `ratlizard/`. They are inputs: a fix to
one of them goes in that repository, on a branch there, and never as an
edit made from inside this tree — a decoder that has been edited to agree with
this one has stopped being an oracle, which is the whole of what
**delvmod is the correctness oracle** below is protecting.

They are found by looking for a file *inside* a candidate rather than for the
directory (`firstHolding` in `utilities/check_all.mjs`), so two layouts work
with no configuration at all:

| where | how it gets there |
|---|---|
| `delvmod/` | the submodule, for a checkout that ran `git submodule update --init` |
| `../delvmod`, `../wolflizard` | plain sibling clones — what a Claude Code web session has, since those clone each repository flat into one directory |

`$DELVMOD` and `$SYSTEMLESS` override for a copy kept
anywhere else. Every candidate is resolved against the repository root, so the
suite gives the same answer from `grimoire/` and from the directory above it —
which it did not before August 2026, and a session whose working directory is
the parent of all seven checkouts is the ordinary case now.

Three things about that arrangement are worth knowing before reading a skip as
a failure:

- **wolflizard's `examples/hfs_dump` is on the `cythera-detailed` branch**,
  not on `master`. `hfs_check.mjs` needs it for the round trip through that
  project's HFS reader, so a checkout sitting on the default branch has the
  reader (`src/systems/macintosh/disk_image/hfs.rs`, which was
  `src/disk_image/hfs.rs` until upstream's refactor of 27 September 2026) and
  no way to call it. The structural half, which is most of it, is the row
  *disk image* and needs no fork; the round trip is the row *disk image in
  the fork*, which is skipped by name without the example.
- **The game is in none of them, and the suite now feeds itself anyway.**
  `reference/` is gitignored, so a session that was handed only the
  repositories has no Cythera in it. `utilities/fetch_game.mjs` pulls the
  28 MB installer from archive.org's `/cors/` path into `$TMPDIR` and builds
  the four fork files out of it, so a checkout with no `reference/` runs
  everything but two checks (measured 4 September as **16 ok, 0 failed,
  2 skipped**, with the delvmod and wolflizard siblings beside it and 18
  checks in the suite; the suite has grown since, and the clean-run figure it
  prints at the end is the one to subtract two from) — both snapshots among
  the ones that run,
  which is the whole point: a skip reads like a clean result, so before this a
  cloud or web session could not see a decoder regression at all. The two that
  still skip want files rather than bytes: `archive loading` wants the `.hqx`
  pair and `installer` wants the `.sit`. Without the network the fetch is
  reported and is not fatal, and the archive-backed checks skip as they did
  before.
- **Nothing in the three is on this repository's branch.** They are checked
  out at whatever their own work needs; do not push to them from here, and do
  not read a divergence between them and this tree as something to reconcile
  by editing them.

`.claude/settings.json` says the same thing to Claude Code in the one form it
reads: the three siblings are `additionalDirectories`, so reading them needs
no permission prompt, and each is denied to `Edit`, so the read-only half is
enforced rather than only written down here. Those paths are relative to this
repository, which is also where the file is read from — a session whose
project root is the directory *above* this one loads neither, and then this
section is the only thing saying so. JSON carries no comments, which is why
the reasoning is here and the file is four lines.

### The classic scripts and the js/ files, tier by tier


**This is not a style preference.** `js/*.js` are classic scripts — no
`type="module"`, no `import`, no `export`. Everything is declared at top level
and shared as globals. The reason: these pages have to keep working when copied
to a USB stick and double-clicked, and a module script is fetched with CORS,
which fails from an opaque `file://` origin.

Consequences you must respect:

- Never add `type="module"` to a `<script>` tag in these pages.
- Declare at top level; let things be globals.
- Keep the `<script src>` order in the HTML matching the dependency order.
- `utilities/verify_viewer.mjs` and `utilities/page_scripts.mjs` **fail** if a
  module script appears — that check is the enforcement mechanism.

`js/` has three tiers, and the difference matters when choosing where something
goes.

**Generic classic-Mac formats** — nothing here knows Cythera exists, and that
is worth keeping true: since 14 October 2026 they are copies of
[ratlizard/mac-files](https://github.com/ratlizard/mac-files), which StarGrimoire and
SnoidGrimoire copy too, held byte for byte to it by `copies_check.mjs`. A
change is made there first (its README, *Changing a file*). `index.html`
loads all thirteen, in this order, before the two tiers below:

| File | Purpose |
|---|---|
| `js/mac-bytes.js` | big-endian readers, Mac Roman, CRC-32, `safeFileName`. **First** — everything else needs it. |
| `js/mac-containers.js` | BinHex 4.0 (`.hqx`), MacBinary, AppleSingle/Double unwrapping → `{kind, name, type, creator, data, rsrc}` |
| `js/mac-resfork.js` | `openResourceFork(bytes)` → a fork object (not globals, so two forks can be open at once), and since 6 September 2026 `writeResourceFork(resources)` / `resourceForkSpec(fork)` the other way — both of the game's forks re-serialize byte for byte |
| `js/mac-media.js` | decoded pixels/samples → WAV and hand-written indexed PNG (colour-type 3 + PLTE/tRNS, so the CLUT survives byte for byte) |
| `js/mac-rsrc-types.js` | decoders for what is *inside* a fork: PICT, snd, NFNT, clut, cicn, crsr, ICN#, STR#, vers, DITL, MENU, cfrg, 68K CODE… |
| `js/mac-geneva.js` | loaded only when a translation is asked for: Kelsey Higham's Geneva 9 (CC BY 3.0) as base64, `geneva9Bytes()`, and `GENEVA_METRICS`, Kurrajong 9's and 10's advances and bearings (OFL), from which the translation's "Geneva ES" strikes are made at Geneva's widths (NOTICE) |
| `js/mac-export.js` | store-only ZIP writer + browser download helpers |
| `js/mac-hfs.js` | `writeHfsImage()` — a classic HFS volume with both forks, for the emulator to mount |
| `js/mac-hfs-read.js` | `readHfsVolume()` — a classic HFS disk image or CD, bare or in an Apple partition map, with the type, creator and both forks of every file. `fileFromDiskImage` in `js/page-archive.js` is where you open Cythera Data or a saved game from a disk |
| `js/mac-stuffit.js` | `parseStuffItArchive()` / `stuffItFork()` — the catalog of a StuffIt 5 or classic `SIT!` archive and any fork in it that is stored or compressed with method 13 or 15, Arsenic (`sit13Decompress`, `arsenicDecompress`, both ported from stuffit-rs); any other method is refused by name |
| `js/mac-vise.js` | `parseViseArchive()` / `viseExtract()` — an Installer VISE 3 archive (Cythera's installer), every file with both forks; its own raw DEFLATE inflater. `sniffViseInstaller` finds one bare, in a container, or stored in a StuffIt archive |
| `js/mac-stuffitx.js` | `parseStuffItXArchive()` / `stuffItXFork()` — a StuffIt X archive's catalog, in `parseStuffItArchive`'s shape, and its forks decompressed: Brimstone (StuffIt's PPMd, variant G), Cyanide and Iron, and the English preprocessing, each stream held to the CRC-32 the archive stores; ported from The Unarchiver's XADMaster (LGPL-2.1), its header says which files. Darkhorse, Deflate, Blend, RC4, x86 and encryption are refused by name |
| `js/mac-stuffitx-english.js` | `STUFFITX_ENGLISH_WORDS`, the English preprocessing's 100,366 words, unpacked once from XADMaster's dictionary; not in the page's script list, since no Cythera archive needs it, and loaded by a page only for one that does |
| `js/mac-zip.js` | `parseZipArchive()` / `zipFork()` — a zip archive's entries, stored or deflated (through `inflateRaw` above) and held to their CRC-32, each joined to the AppleDouble a Mac zips beside it, so an entry carries its resource fork and Finder type and creator. Encrypted entries, Zip64 and other methods are refused by name. Not vendored by the player, whose page defines an async `inflateRaw` of its own |
| `js/mac-pef.js` | `parsePEF()` — a PowerPC application's data fork: the container's sections, the loader's imported libraries and symbols, its exports; `pefTracebacks()` walks the code section's traceback tables for every routine's offset, length and name; `pefDemangle()` reads CodeWarrior's cfront-style mangling back as far as it goes; `pefLoad()` lays the program out as the loader would (the pattern-initialised data section expanded, the relocations, the TOC) and `pefPointerAt()` says what a relocated word points at. Held to the workbench's independently recovered routine list, and the loader to what a correct load of this program must give, by `pef_check.mjs` |
| `js/mac-ppc.js` | `ppcDecode(word)` — a PowerPC instruction: mnemonic, operands in LLVM's spelling, and the fields a reader tests. The 32-bit instructions a classic Mac compiler emits; null for the rest. Held to LLVM's disassembler word for word by `ppc_check.mjs` |
| `js/mac-ppc-asm.js` | `ppcAssemble(line, at, resolve)` — the other way: a line in the decoder's spelling written as the word, with `@0x…` or `@name` for a branch's target; `ppcTextAt` prints a word with its target as an address. Everything the compiler emitted but floating point. Held to the decoder over the whole code section, and every line of the program's fixes to `llvm-mc`, by `app_patch_check.mjs` |

**Cythera's own formats** — loaded after those thirteen, by `index.html`:

| File | Purpose |
|---|---|
| `js/delv-archive.js` | master index, `getResourceBytes`, `smartDecrypt`, the record parsers (maps, prop lists, character records, schedules, string tables) and the writers that invert them |
| `js/delv-graphics.js` | `PALETTE`, `decompressDCG`, `decodeResource`, the undither filter |
| `js/delv-artpack.js` | pictures taken from a zip of 32 by 32 PNGs the visitor supplies: `pngDecode`, `readArtPack`, the name matcher `artPackChoose` and its word table, `artPackIndexed`; checked by `utilities/artpack_check.mjs` |
| `js/delv-fineart.js` | every picture drawn again with care, as `redrawDelverArt`'s `from`: `fineArt(name)`, people and beasts (`faFigure`), portraits (`faPortrait`) and ground (`faSwatch`, `faGroundTile`) drawn from nothing, everything else painted over its old layout (`faPaint`); its header says which is which; checked by `smoke_rules`, *the careful set* |
| `js/delv-script.js` | the Delver VM: `dvmWord`, the opcode table, the symbol tables, `dvmDisassemble`, `dvmRender` |
| `js/delv-asm.js` | the other half: `dvmAssemble` (one instruction a line, in the listing's own words), `dvmOffsetSites` and `dvmRelink`, which splice code into a script resource and move every offset round it. The script page's *Change code* uses them. Held to the archive by `asm_check.mjs` |
| `js/delv-mechanics.js` | the *rules* as models — the dice game enumerated, the combat margin convolved, the lock and casting odds, the clock's healing and a night's sleep. Numbers to numbers, no DOM and no archive; the figures that draw them are in the page. Cross-checked by `utilities/mech_check.mjs` |
| `js/delv-appfixes.js` | `APP_FIXES` — every change made to the application itself, as data: the code address, the words there now, the lines that replace them, new code (a *cave*) placed after the code section, text, and resources. The file to edit to add, change or drop a fix; its header says the form, the hooks' calling convention and why a cave is reached unconditionally |
| `js/delv-appfixes68k.js` | `APP_FIXES_68K` — the 68K half of the same fixes, as data: bytes in place in a `CODE` resource, new code (caves) as bytes, labels and branches, relocated values, `DATA 0` text, which fixes were played on 68K, and a SHA-256 of what the workbench builds for each fix. **Written by a script**, the workbench's `tools/app68k/export_js.py`; change the fixes there |
| `js/delv-app68k.js` | `applyApp68kFixes(spec, ids)` — the 68K fixes written into the resource fork's `CODE` resources and `DATA 0`: sites checked, caves laid out at `CODE 1`'s end or before a segment's relocation table (which moves up), the A5 world grown. `applyAppFixes` calls it |
| `js/delv-apppatch.js` | `applyAppFixes({data, rsrc}, fixes)` — the fixes written into the PowerPC program: each site's words checked, the caves laid out and assembled, the code section grown and everything after it moved (the section header, and `cfrg 0`'s fragment offsets), text written in place, resources rewritten. Anything unexpected refuses the whole patch. `app_patch.mjs` and the Patches tab's *Fixes to the program* call it |
| `js/delv-datafixes.js` | `DATA_FIXES` — every fix to the scenario, as data, one entry a fix: its edits in `js/delv-datapatch.js`'s three kinds, or a plan that finds them in the file; the stage it is applied in and why the stages are in that order (`DATA_FIX_STAGES`); the lists the Patches tab shows them in; the text's own lists and its options; and `DATA_FIX_COMMUNITY_TYPOS`, the community's typo pairs, written by `community_text_patch.mjs --write-js` and never by hand. The file to edit to add, change or drop a fix |
| `js/delv-halloween.js` | `halloweenPlan(s, ctx)`, the Halloween mod of the Utility Mods (skeleton figures, skull portraits, the rattling opening scene, the waltz and the gray windows), with each place found in the file as the mods' stage has it, and the maintainer's skull and the waltz as data. Its conversation colors are `halloween-colors` in `js/delv-appfixes.js` |
| `js/delv-datapatch.js` | `applyDataFixes(bytes, ids)` — the fixes chosen, applied stage by stage to one session of the archive; `applyDataEdits`, one stage's code, data and text edits, each checking what it expects before it writes, which was `patch_build.mjs`'s inside until 28 September 2026. Anything unexpected refuses the whole build, naming the fix. `patch_build.mjs`, the builders and the Patches tab's *Fixes to the game, as a patch* call it |
| `js/delv-plaques.js` | the start screen's stone buttons (PICT 139 to 145, and the six on PICT 132): `START_PLAQUES`, where each sits and the word carved in it; `plaqueLift`, the carved word lifted off by fitting the stone's lighting and refilling the word's box with the button's speckle; `plaqueCarve`, a new word's coverage cut in with Onward's cut, measured on the shipped buttons by the workbench's `tools/plaques/` (`START_PLAQUES.cut`). Pixels to pixels, no canvas: the page draws the word (`plaqueCover` in `js/page-fork.js`). Checked by `plaque_check.mjs` and, for the drawing, `browser_check.mjs` |
| `js/delv-routinenotes.js` | `ROUTINE_NOTES`, what the program's routines do in plain words, by class, each text keyed by its routine's entry and each claim citing the instructions that show it. **Written by a script**, the workbench's `tools/fnpublish.py`, which copies only the classes read twice there. Change the words there, not here. Data > Program shows a routine's text above its listing, each address a link that rings it (`routineNoteHTML`), and its callers read from the code (`exeCallSitesOf`). The installer smoke's *routine notes* block checks that every cited address lies in its routine in the page's reading of the program |

**The page's furniture** loads last, because it is the only tier that
reads or writes the document. The tier was split out of `index.html` on
13 September 2026, and these are its files.

| File | Purpose |
|---|---|
| `js/delv-sheets.js` | `mechSectionEl()` — one section of a rules sheet as a `<details>`, buildable from any renderer; the string builders the sections are written with (`mechTable`, `mechNum`, `mechStat`, `mechSrc`); `MECH_GROUPS`, which says how the Mechanics sheet is arranged; the five sections that left it for the sheet they describe (`spellsMechSection`, `skillsMechSection`, `balloonsMechSection`, `libraryMechSection`, `talkMechSection`) with `mechCardAboveGallery` to seat one above a gallery's tiles; and `MECH_MOVED` with `tabLink`/`cardLink`/`ruleLink`, which is how a link reaches a section that is no longer on Mechanics. Reads no archive: it turns figures already read into a card |
| `js/delv-mapview.js` | What the zone view draws over itself and the controls that choose it: `MAP_PATH_CHARACTER`, `setMapPathCharacter`, `refreshPathPicker`, and `drawSchedulePath()` — one character's day drawn into whichever context `drawMapMarks` is filling, so it works on the mark layer, the detail lens and the PNG export alike. Reads no archive itself; the readers it calls (`loadSchedules`, `findPath`, `buildPropBlockers`) stay in the page |

The line in **Where new code goes** below is about the DOM, and it is there to
keep the decoders checkable against delvmod — not to keep the page one file.
A builder that arranges what a reader has already read is not a decoder, and
`index.html` was some 24,000 lines with every sheet inside it until
16 September 2026, when the inline script was cut into the fourteen
`js/page-*.js` files below, at its own section banners and nowhere else.
`index.html` is now the CSS, the markup, the script tags, and one short
inline script holding `GRIMOIRE_VERSION` and the brand line (the version
check reads the constant from the page; the brand line runs at load and
needs the files before it).

**The page's script**, in fifteen files loaded in this order after
`js/delv-mapview.js`. Same scope, same rules: classic scripts, one global
scope, so a name declared in any of them is reachable from all, and the order
only decides what has run when a statement runs at load time. Where a
function lives is where it was in the one file; move one only with a reason.

| File | Purpose |
|---|---|
| `js/page-labels.js` | names and labels for resources, `decodeSound`, the undither switch |
| `js/page-props.js` | prop types, item classes, the aspect rule, the prop word |
| `js/page-fork.js` | the resource fork's sheets: the game's font, the Seldane strikes, the dialogue box, the rest of the fork |
| `js/page-archive.js` | opening an archive, `resetDerivedCaches`, remembering the archive, deep links, back |
| `js/page-map.js` | the map renderer: terrain, faux props, roofs, `drawLighting`, exits, sitting, the square you clicked |
| `js/page-inspector.js` | the map viewport, clicking the map, containers, the world map's towns and country |
| `js/page-atlas.js` | the atlas |
| `js/page-tabs.js` | cross-references, the script view, the scripts' text index, the linked view, the tab tree |
| `js/page-data.js` | the Data sheets: zone backdrops, the executable's keys and preferences record, cheats, saved game, installer, combat AI, changes |
| `js/page-rules.js` | the rule readers (`diceGame`, `combatRules`, `exeClockRules` and the rest) that the Mechanics, Skills, Spells and Barks sheets state |
| `js/page-mechanics.js` | the Mechanics figures, the patches and compare tools, `renderMechanicsSheet` |
| `js/page-views.js` | the executable's sheet, Tools, parts and uses, monsters, the text and conversation views, editing |
| `js/page-export.js` | the preferences file, the disk image, the zip, MIDI, GIF and PNG |
| `js/page-galleries.js` | bulk export, gallery arrangement, the sprite zoom, text editing, the ditherizer, locks, lazy tiles, the keyboard, the boot |
| `js/page-search.js` | the search box, its query (words, OR, NOT, quotes), the index of names, scripts and every page (read by drawing each page), and the results panel |

The harnesses did not change for this: `utilities/page_scripts.mjs` collects
every `<script>` in document order, which is also why they cannot see a
load-order fault -- they run the scripts as one string, where a function
hoists across the whole. A load-order check is a real browser: headless
Chrome on `index.html` with `--enable-logging=stderr`, reading the console
and the brand line.

**The delv-* tier takes the archive as an argument.** Since 18 September
2026 `openDelverArchive(bytes)` in `js/delv-archive.js` returns the open
archive as an object, `{ bytes, index, derived }`, and every reader in the
tier takes it first: `getResourceBytes(arc, resid)`, `decodeResource(arc,
...)`, `dvmRender(arc, ...)`, `getTileAttributes(arc)`. The tables the tier
builds from an archive live on it, under `derivedTable(arc, key, build)`, and
go when it does; the page's open file is `ARCHIVE` in `js/page-archive.js`,
assigned by `parseArchiveBytes` and nowhere else, and a harness opens
whichever archive it is checking (`__bind` in the epilogues). The one thing
the tier still holds as state is the disassembler's symbol table,
`dvmSetResourceSymbols`, handed to it by whoever opens an archive, because
`dvmDisassemble` runs deep inside renders that carry no archive. Before that
day the two were `fileBytes` and `masterIndexGlobal`, ambient globals of the
tier that `resetDerivedCaches()` had to know every memo of by name. The
page's own tables followed on 19 September 2026: `DERIVED.SCHEDULES` and
forty-odd others, and the map's Maps declared as `derivedMap('name')`, live
on the archive's `derived` too (the two helpers are at the top of
`js/page-labels.js`, the first page file, since the Maps are declared at
load). What `resetDerivedCaches()` still clears is state, not tables: where
the visitor stands, what they edited, which fork is shown. A new table the
page derives from the file goes on `DERIVED`, never on `window`.

These came out of three different pages for three different reasons. The
mac-bytes/containers/media/export four existed twice, once each in the viewer
and in a resource-fork browser that has since been retired, and the copies had
drifted — each carried a fix the other lacked, and the Mac Roman table existed
three times across two files. `mac-rsrc-types.js` *was* that browser: the page
was more general-purpose than this repository, so its decoders came here and
the page went. The delv-* three had no duplication at all; they came out
because a 9,881-line inline script cannot be read, and because the checks had
nothing to point at. The cost of all of it is the same and is honest: **this is
a folder now, not a file you can email.** Re-inlining the thirteen would be
mechanical and no harness would notice.

`canvas.html` does **not** use `js/` — it is self-contained with a single
inline script.

**Two classic scripts share one global scope, so a name can only mean one
thing.** When the resource browser's decoders came into `js/`, two of its
functions collided with names the explorer already had — `samplesToWav`, whose
arguments are in the opposite order in each, and `hexDump`, which lays bytes
out differently in `js/delv-archive.js`. A function declaration is a global
binding, so the later file simply wins and nothing says so. They are
`pcmToWavBlob` and `rsrcHexDump` now. Check for a collision before moving a
declaration between files. `verify_viewer.mjs` catches both a name that
resolves nowhere (check 4b) and, since 18 September 2026, a top-level
function declared in two scripts (check 4c): its first run found `encodeGIF`
declared in `js/mac-rsrc-types.js` and again in `js/page-export.js`, the
later one winning and the earlier dead since the 16th.

### The checks: data setup, how the harnesses work, and the table


`utilities/` holds the site's test suite. Everything runs on plain Node 18+
(`.mjs`, no dependencies) or Python 3. Run from the repository root:

```sh
node utilities/check_all.mjs            # everything, one table, about 80 seconds, four checks at a time
node utilities/check_all.mjs --quick    # skip the slow browser-ish smokes
node utilities/check_all.mjs viewer     # the one page there is
CHECK_JOBS=1 node utilities/check_all.mjs   # one check at a time, as before 18 September 2026
CHECK_SHARD=2/4 node utilities/check_all.mjs   # the second of four shares of the checks
node utilities/check_all.mjs --shard-plan=4    # which check is in which share
```

GitHub runs the suite as four shares on four machines at the same time
(`.github/workflows/checks.yml`), which cut a run from about 363 seconds, 312
of them `check_all`, to the longest check plus the setup. A check goes to the
share with the least weight so far, heaviest first, by the seconds in
`utilities/check_weights.json`, taken from a run on GitHub, and a check that is
not in the file counts as three seconds. A check named in another's `after`
runs in the share of each check that names it. The longest check sets the floor.
On 28 October 2026 four checks (`scenario links` at 150 seconds, `smoke rules`,
`smoke edits` and `game fixes`) were the floor, and each is now several checks
that the shares deal out. `scenario links` is three parts (`--part=i/3`), each
walking every category page, a third of the detail pages and the pages reached
from those. `game fixes` is three parts that deal out its builds and its
sections. `rules@i-2` and `edits@i-2` are slices of the smoke parts' top-level
blocks (`blockTaker` in `smoke_boot.mjs`, dealt by `smoke_weights.json`).
Splitting costs the page's start-up in each part, and `edits` also repeats about
12 seconds of work that its blocks share, so a slice is not half of its part.
Refresh both weight files from a run when the times move. `SMOKE_TIMES=1` prints
each block's time and `link_census.mjs --times` each page's.

`check_all.mjs` is the entry point: it does the setup (extracting data and
resource forks from `reference/game/Cythera Data.hqx` and `.../Cythera.hqx`
into `$TMPDIR`,
and building the delvmod graphics reference), runs the individual
harnesses, validates exported ZIPs with `unzip -t`, and prints a single
pass/skip/fail table. Use `$TMPDIR` for scratch, never `/tmp` directly.

#### Data setup

The game data needs nothing: `check_all.mjs` finds its inputs itself. It
reads the archives straight out of `reference/` when you have put a copy of
the game there, and when you have not it falls back to
`utilities/fetch_game.mjs`, which downloads the 28 MB installer from
archive.org's `cythera-installers` item — the page's own first default,
through the `/cors/` path — and builds the four fork files out of it in
`$TMPDIR`, cached, so a second run costs nothing. That is a **convenience,
not an oracle**: the bytes are the same game, so it gives no independent
evidence about any decoder, and `vise_check.mjs` is what actually proves the
installer path against the CRCs the catalog carries. Two further inputs come
from outside the repository.

- **delvmod** — the reference implementation, used by `delv_crosscheck.mjs` and
  `delv_graphics_check.mjs`. It is a **submodule**, so a fresh checkout needs
  one command:

  ```sh
  git submodule update --init delvmod
  ```

  It is not the only place looked at, and it used to be the only one that
  counted: an uninitialised submodule leaves `delvmod` as an empty directory,
  `check_all.mjs` decided an input was present by testing whether its path
  existed, and the delvmod checks then did not skip, they **failed** with
  `ENOENT … delvmod/delv/archive.py` — which reads like a regression in the
  viewer and is not one. Each of the three checkouts is now found by a file
  inside it rather than by its directory (`firstHolding`), so an empty
  submodule is walked past to a sibling clone at `../delvmod`. Set `$DELVMOD`
  to point at a working copy kept anywhere else.

- **systemless** — a checkout of `ratlizard/wolflizard`, used by `hfs_check.mjs`
  for the disk-image round trip. Found at `wolflizard` or `../wolflizard`, and
  then at `systemless` or `../systemless` — the fork was renamed on 8 September
  2026 and a checkout made before that is still the directory `systemless/`,
  which `check_all.mjs` still accepts. Or
  through `$SYSTEMLESS`; without it the structural half of that check still
  runs. It builds `examples/hfs_dump` on first use, which takes about a minute
  and then stays built — the check is marked slow for that reason and
  `--quick` skips it.

A check whose inputs are genuinely missing is reported as **skip**, not fail.
A clean run is **45 ok, 0 failed, 0 skipped**. Anything else is a
regression. **This number has gone stale five times**, always on the day a
check was added and always silently, so `check_all.mjs` now prints the
sentence this paragraph should carry: paste it in rather than counting by
hand. Without the game in `reference/` most checks skip, and `delvmod
write` and `disk image` are the two checks with an oracle still running — its synthetic archives are built on the fly. `dialogue vs
guides` has a second, optional input of its own — the community's dialogue
collection at `reference/community/guides-site/dialogue/Dialogue` (the ZIP
from cytheraguides.com, unpacked) — and runs its structural half without it.

Two of the checks report a hash rather than a figure, so that a deliberate
change to what a decoder outputs can be told from an accident: `viewer /
decoder snapshot` and `viewer / resource snapshot`.

**The expected value lives in `utilities/check_all.mjs`, beside the check, and
a mismatch is a failure.** It used to be written down here instead, and on
15 September 2026 that went exactly as you would expect: the signed-byte fix
to the zone lighting (v1.79.0) moved the decoder snapshot, the table here was
not updated, and the stale value then read as evidence of an accident to the
next session that looked. Five fronts landed in between without anyone
noticing the number had moved.

So the value is not repeated here, and this paragraph is the whole of what
this guide says about it. **If you change what a decoder outputs, move the
expected value in `check_all.mjs` in the same commit** -- the suite will not go
green until the code and the record agree, which is the property the old table
could not have.

Deliberately not read out of this file, which until 19 September 2026 was
untracked and absent from every front: a guard that read it would have
skipped in the one place all the work happens, and a value beside the check
that uses it is the arrangement that cannot drift.

If a snapshot *doesn't* move after you changed a decoder, the snapshot is
probably not covering it -- that has happened twice, and each time the fix was
to add a line to the snapshot rather than to trust the green result.

#### How the harnesses work

All but one harness in `utilities/` run the page's real JavaScript inside a
`node:vm` against a hand-written DOM stub, so the suite stays dependency-free
and runs anywhere Node does; `browser_check.mjs` is the one that drives a
real browser. Three files are the shared machinery, and the rest are the
checks in the table. **Each harness's header comment carries its own
reasoning** -- the bug that motivated it, what it cannot see, its negative
control -- and that is where to read before changing one. The list this
section carried until 18 September 2026, a paragraph per harness, is in
`cythera-workbench/doc/GRIMOIRE-NOTES.md` under *The harness list, as the
guide carried it*.

- `page_scripts.mjs` -- collects the scripts a page actually runs, in
  document order, and throws on a module script; use `pageSource(path)`
  rather than a regex of your own, since a harness that reads only the
  inline block tests the page with its decoders missing. Also the two text
  strippers, `stripJsText` (what the code *does*) and `stripComments` (what
  the file *mentions*).
- `dom_stub.mjs` -- the minimal DOM and the one 2D canvas implementation;
  import `makeSandbox()` rather than pasting a copy, which five harnesses
  once did and three broke at once. Its `fillRect` writes real pixels (the
  colour-table swatches are read back) a row at a time through a 32-bit
  view; as a byte loop it was 70% of a four-minute smoke.
- `verify_viewer.mjs` -- static integrity, and the check that runs first.
- `smoke_boot.mjs` -- what every part of the UI smoke starts from: the page
  in the small DOM, the archive opened, the helpers. Importing it boots.

| check | file | holds |
|---|---|---|
| static | `verify_viewer.mjs` | syntax; inline handlers and JS calls name a declared function; ids looked up exist; no function declared in two scripts |
| stylesheet | `css_check.mjs` | every class the page assigns has a rule; the hooks that have none are pinned |
| unreached code | `reach_check.mjs` | every declared function is reached by the page, a handler or the player; the unreached are pinned by name |
| decoder snapshot | `decoder_snapshot.mjs` | a hash of Cythera's decoders' output, expected value in `check_all.mjs` |
| PICT BitsRect | `pict_bits_check.mjs` | the uncompressed PICT opcodes, synthetic, which no game resource reaches |
| image write | `image_write_check.mjs` | `rsrcReplaceImage` over every image resource of both forks (PICT, the six icon kinds, cursors, cicn, ppat): the same pixels back, painted and masked blocks back, another size rejected |
| start buttons | `plaque_check.mjs` | `js/delv-plaques.js` against the shipped buttons: each in its place on PICT 132, a word found on all twelve, the lifted box within two levels darker and seven lighter than the stone beside it (negative control: a lift twelve levels dark), nothing outside the box changed, the same seed the same bytes; `plaqueCarve` reaching a pixel past its cover and no further, darkening the stroke, its light and shade the way round the measured cut has them (control: the code's across term reversed), and an empty cover changing nothing |
| oracle currency | `oracle_check.mjs` | the delvmod submodule is at the fork's master |
| delvmod tables | `delv_crosscheck.mjs` | the encryption lists, opcode table, symbol tables and decrypt verdicts, parsed out of delvmod's Python |
| delvmod graphics | `delv_graphics_check.mjs` + `delv_graphics_ref.py` | `decompressDCG` pixel for pixel against delvmod |
| delvmod write | `delv_write_check.mjs` + `delv_write_ref.py` | `writeDelverArchive` byte for byte against `Archive.to_file`; the record writers against their parsers |
| delvmod disassembly | `delv_dasm_check.mjs` + `delv_dasm_ref.py` | `dvmDisassemble`'s decode events against ddasm over every script, divergences pinned |
| script writing | `asm_check.mjs` | every instruction assembles back to its bytes; every resource with a header relinks four bytes on and reads back from outside; a relinker made to forget a kind of target is caught |
| folded listing | `fold_check.mjs` | every function's instructions folded into frames, all balanced, each expanding back to the instructions it came from |
| recovered structure | `structure_check.mjs` | the blocks, loops and merged conditions recovered from each function's jumps, with control flow identical to the listing's and the gotos left counted |
| code read aloud | `read_check.mjs` | the Read view says every call, test and string of every function the structure recovery reads |
| dialogue vs guides | `dialogue_check.mjs` | `dvmConversation` against the archive's structure and the community's transcription |
| archive loading | `loader_test.mjs` | unwrapping, validation, refusals, deep links and the default path |
| copies | `copies_check.mjs` | every `js/mac-*.js` byte for byte ratlizard/mac-files' |
| installer | `vise_check.mjs` | `js/mac-vise.js` against the catalog's own CRCs and the BinHex copies; StuffIt folders |
| addons + heuristic | `addons_check.mjs` | every add-on opens; the decrypt heuristic scored against the tables |
| magpie patch | `patch_check.mjs` | `mergeDelverPatch` replaces only what the patch names |
| spanish | `translate_check.mjs` | the data file and the program in Spanish: every piece translated, the highlighted words answering as in English, the result pinned, and the translated program loading |
| stuffit 13 and 15 | `sit_methods_check.mjs` | both decompressors against `unar` and against each other |
| StuffIt X | `sitx_check.mjs` | `js/mac-stuffitx.js` against `unar` (its source, so a port held faithful) and the CRC-32 each stream carries; the dictionary against XADMaster's CRC-32 and word count; the three saves through `extractDelverArchive` |
| zip archives | `zip_check.mjs` | `js/mac-zip.js` against zlib, its own container, `zip`, `ditto` and `unar` |
| between releases | `releases_check.mjs` | what changed between the four releases, pinned, and the change history read against it |
| undither vs truth | `undither_check.mjs` | the undither against a known original, synthetic |
| portrait frame lock | `frame_lock_check.mjs` | the frame held byte for byte and the face still reduced, over the real archive |
| resource fork write | `resfork_write_check.mjs` | `writeResourceFork` against the two forks Apple's Resource Manager wrote |
| executable | `pef_check.mjs` | `js/mac-pef.js` against the workbench's routine list; the loader |
| pseudo-code | `pseudo_check.mjs` | every routine's argument count (`exeArgCount`) against its demangled name, with `this` and one hidden argument, and the pseudo-code's lines over the program. `--control` counts every import at eight and must fail the rule |
| pseudo-code blocks | `pseudo_blocks_check.mjs` | the blocks of every routine's pseudo-code (`exePseudoBlocks`) against its jumps as the instructions have them (the edges, every block a region, every statement once, each test's operator, each joined condition's truth table), and the printed lines read back for a block's condition, `break`, `continue` and labels. `--controls` runs six, each required to fail its assertion |
| pseudo-code fields | `pseudo_fields_check.mjs` | the record layouts GetField gives (`exeRecordFields`) against delvmod's prop-list reader, read out of `delv/level.py`, and the save editor's character records, and field names pinned in three routines. `--controls` runs three (a byte late, a rotate the other way, no facts across blocks), each required to fail its assertion |
| powerpc decoder | `ppc_check.mjs` | `js/mac-ppc.js` against `llvm-mc`, word for word |
| game fixes | `data_fix_check.mjs` | every fix of `js/delv-datafixes.js` alone on the shipped file, the text with each option and each spelling, every fix together in each spelling with the American one's patched file pinned, a fix applied twice refused by name, every place the list of the text's changes links to holding its words, the olde spelling leaving every keyword list, the symbols and the name table as they were, and the community's typo list against the collection it was read out of; `--full` adds each fix left out |
| application patch | `app_patch_check.mjs` | `js/mac-ppc-asm.js` writes back every code word the decoder reads; every fix line against `llvm-mc`; the program patched with every fix and with each alone, the same outside what the fixes name, its loader, relocations, routines and second fragment where they were; a patched program, a wrong word and two fixes on one word refused |
| rule models | `mech_check.mjs` + `mech_ref.mjs` | the closed forms against a Monte Carlo written from the same prose, so the two can be wrong together: both left out the attacker's body roll until 28 September 2026. The check against the game is the workbench's `tools/combat-check/`, which counts blows in the fork, and it covers combat only |
| version | `version_check.mjs` | the number moved when what a visitor receives moved |
| browser | `browser_check.mjs` | the page in headless Chrome: loads clean, the archive opens over HTTP, `canvas.html` loads; then each view in its list at 390 px with touch emulated, none wider than the phone, tap targets under 24 px counted, and a screenshot of each in `$TMPDIR/grimoire_shots/` to look at instead of the phone |
| smoke, eight rows | `viewer_smoke.mjs` + `smoke_*.mjs` | every category, gallery and resource driven through the stub, and the sections the parts pin: `galleries` (the loop; the maps alone as `galleries-a`, the rest as `galleries-b`), `views`, `atlas`, `rules`, `edits`, `saves`, `installer`, each from a fresh boot (`smoke_boot.mjs`) as its own process; a run with no part named is the whole drive in one process. A new section goes in the part whose open file it needs: the bare archive, the save or the installer |
| scenario links | `link_census.mjs` | every page of the Scenario tab and every character, unit, item and prop type page reached from it, each link followed in the stub and sorted by the tab it lands on; fails on a link straight to the data file's bytes (Scenario, Components, Data), on a component page it lands on with no link down to the bytes (`jumpToForkEntry`, `jumpToForkBytes`), or on a link that throws. `--list` prints an example of each kind |
| bad input | `fuzz_check.mjs` | every real input corrupted from a fixed seed and handed to its entry point, each case in a worker under a deadline: a decoder may refuse, never hang or crash; a control that loops on purpose must be caught |
| in the game | `game_check.mjs` | a save edited through the page's own writer is seeded as the player file, the fork runs Cythera headless to open it and save it again, and the file the game wrote must carry the edit; the unedited seed is the control. Needs the playthrough kit, the patched fork binary and the registered licence beside the workspace, and skips without them |
| zip export | `export_test.mjs` | the exported zips unpack |
| bitmap font write | `nfnt_write_check.mjs` | the strikes written back byte for byte and as TrueType |
| behind the scenes | `backstage_check.mjs` | each Behind the Scenes fix written into Cythera Data's resource fork and read back from MacBinary, every other resource unchanged, a second run refused |
| art pack | `artpack_check.mjs` | every picture of the game decoded and pinned; the PNGs the page makes read back and a damaged one caught; the game's names answered by a pack or given stand-ins; the tile sheets rebuilt |
| quicktime instruments | `qtmusic_check.mjs` | QuickTime 3's instruments unpacked from its installer, every sample found, every part of the game's tunes given an instrument, and the theme's render pinned |
| midi import | `midi_import_check.mjs` | `qtmaWrite` rebuilding the shipped tunes' headers byte for byte, and each tune back from its own MIDI file through `midiToQtma`, with controls |
| resource snapshot | `rsrc_snapshot.mjs` | a hash of the classic-Mac decoders over both forks |
| resource_dasm | `dasm_check.mjs` | the page's exports of every picture, icon, cursor, pattern, color table, font glyph, sound and string of both forks against resource_dasm's, with the known differences named (a skip without resource_dasm) |
| resource_dasm control | `dasm_check.mjs --control` | one resource of each kind changed on grimoire's side, and each change reported |
| disk image | `hfs_check.mjs` | `writeHfsImage` structurally |
| disk image in the fork | `hfs_check.mjs` | every volume it writes read back through systemless's reader, forks byte for byte; skipped without the fork's `examples/hfs_dump.rs` |

The fix builders are builders too, and since 28 September 2026 each names
a stage, or a fix, of `js/delv-datafixes.js` and hands it to
`patch_build.mjs`'s `buildFixes`, which runs `js/delv-datapatch.js` in the
page's sandbox: `found_fixes_patch.mjs`, `community_fixes_patch.mjs`,
`bugfix_patch.mjs` (Bryce Schroeder's six), `further_fixes_patch.mjs`,
`text_fixes_patch.mjs` (`--uk` for British spelling),
`community_text_patch.mjs` (which reads the community's collection, and
with `--write-js` writes its pairs into the catalogue), `map_fixes_patch.mjs`,
and the three of patches of their own, `karma_patch.mjs`,
`resurrection_patch.mjs` and `peirithous_patch.mjs`. The fixes and their
reasoning are in the catalog, not in the builders. What they write goes
in no repository.

`combined_patch.mjs` is a builder too: every fix but the three of patches of
their own, applied as stages in one session and written as one Magpie patch,
"Cythera All Fixes", with each stage also applied alone and compared; the
catalogue's header says why the order is the one it is.
`sour_grapes_patch.mjs`, `deep_pipes_patch.mjs`, `voices_patch.mjs`,
`rickmorty_patch.mjs` and `strine_opening_patch.mjs` are builders of patches of their own with edits of
their own, through `patch_build.mjs`'s `buildPatch`; the casts and the Strine
opening take the text fixes first (`text_fixes_patch.mjs`'s
`textFixEdits`).

`app_patch.mjs` is a builder too: the application with the fixes of
`js/delv-appfixes.js`, as MacBinary and as its two forks apart, from a
BinHex or MacBinary copy of the program (`--list`, `--only`, `--without`).
What it writes is the game's program and goes in no repository.

`ramp_patch.mjs` is a **builder, not a check**: it writes a Magpie patch that
puts every tile on the engine's cycling ramps, leans on the page's writers
by name, and what it writes is game-derived and goes in no repository.

#### The checks on GitHub

`.github/workflows/checks.yml` runs `check_all.mjs` on GitHub's Ubuntu
machines on every push to `main` or to a `front/*` branch, and by hand
(workflow_dispatch), since 17 October 2026, so that the suite need not run
on the maintainer's 8 GB Mac before every push; it builds and deploys
nothing. A push to `main` is checked after it is live, so `front.sh land`
pushes a front's branch first and lands it only once that commit's run is
green (`await_checks`; `NO_CHECKS=1` skips the wait). It checks out grimoire
with the delvmod submodule and its whole history (`version_check.mjs`
compares against `origin/main`), and beside it `ratlizard/wolflizard` on
`cythera-detailed` (the HFS round trip builds its `hfs_dump` example, with
the Rust build cached), `ratlizard/mac-files` (`copies_check.mjs`; a
front's run takes mac-files' branch of the same name when there is one,
because a changed reader is copied here before mac-files' `main` has it) and
`ratlizard/ratlizard.github.io` (`reach_check.mjs` counts the player's
calls). It installs `unar` and llvm-mc 22 from apt.llvm.org:
`ppc_check.mjs` fails with 21 and with Ubuntu's 18, which read the code
section differently. It runs `fetch_game.mjs` first and copies the
downloaded archive to `reference/game/installers/`, because the page looks
there before archive.org and `browser_check.mjs` fails on the 404 of each
miss. After a failure each failed check is run again alone, which prints its
whole output into the log.

The installer's copy of the game has the same data forks as the `.hqx`
files and different resource forks, the `.hqx` files having come from an
installed copy; `FETCHED_FORKS` in `check_all.mjs` is true when neither
`.hqx` is in `reference/`, and a check whose pinned value covers the
resource forks whole carries `expectFetched` for that copy (the Spanish
translation's hash, `SPANISH a0a34b80` against `2ca82cf4`). Three checks
skip there: archive loading (the `.hqx` files), StuffIt 13 and 15 (the
community add-ons) and the game check (the playthrough kit, the patched
emulator and the registered licence, which stays out of any public
place). The first green run took about six minutes.

#### History moved out of the guide

`index.html` used to pull its default archive, font and dialogue background
from the old repository on `raw.githubusercontent.com`; the game left the
repository, so those URLs would 404 and they are gone. The data archive
stayed `Cythera Data.Hqx` in git for a while after someone had renamed it, a rename
of case alone that a case-insensitive filesystem kept from git. Until
18 September 2026 there were 144 empty catches and a visitor got a quieter
page and no reason.

**Where `quiet` sends a failure** (moved here from `CLAUDE.md`, *Gotchas*,
on 28 October 2026). Every optional decode that fails reports to `quiet(e)`
in `js/mac-bytes.js`, which records each distinct failure with a count and
its source line. The Tools sheet has them under *Fell back quietly*.
Uncaught errors and unhandled rejections reach that list too, through the
listeners installed at boot, and reach the status line. `?loud=1` prints
each to the console for the browser check.

**A fake clock must not start at zero** (moved here from `CLAUDE.md`,
*Traps inside the `node:vm` harnesses*, on 28 October 2026), and this cost
two debugging sessions in one afternoon. `mobile_input_check.mjs` drives
`pumpButtons`, which compares `Date.now()` against `lastButtonAt`, set to
`0` at the start. From a clock at 0 every transition looks like it arrived
before the gap expired, so the outbox deferred for ever and the check hung
with no output. Starting the clock at a real timestamp fixed that and
immediately broke the other half. `asTheMacSeesIt` counted sync windows
from zero, so a 2026 timestamp meant billions of empty windows. Anchor
derived time to the first message's timestamp, and start the clock where a
browser's would be.

### delvmod is the correctness oracle, in full


`delvmod` is an independent implementation of the Cythera archive
format by the people who reverse-engineered it. `js/delv-archive.js` and
`js/delv-script.js` carry copies of tables that delvmod worked out first, and a
copy drifts silently — nothing in a
browser complains that a syscall is labelled with the wrong name or that a
resource is being displayed as raw ciphertext. So two harnesses read delvmod's
Python on every run and compare:

- `delv_crosscheck.mjs` — the encryption lists, the 59-opcode table with its
  operand counts, all eight disassembler symbol tables, the prop-record
  containment rules, and the decrypt verdict for every resource.
- `delv_graphics_check.mjs` (+ `delv_graphics_ref.py`) — `decompressDCG`
  against delvmod's decoder, pixel for pixel, over every image, plus a census
  of which opcodes the archive actually reaches. `decoder_snapshot.mjs` only
  proves the decoder is *unchanged*; a decoder that has been wrong since the day
  it was written passes that check forever.

**The disassembler is checked too, since August 2026.**
`delv_dasm_check.mjs` (+ `delv_dasm_ref.py`) runs delvmod's
`ddasm.Disassembler` against `dvmDisassemble` in `js/delv-script.js` over
every script resource in the archive — not the rendered text, which differs
by design, but the canonical decode events: which offsets each walk treated
as instruction starts and where each read direct text. `delv_crosscheck.mjs`
still compares the opcode *tables* as written; this compares the code that
walks them, which is the hole `delv_graphics_check.mjs` closed for
`decompressDCG`. Its known-divergence list is pinned per resource and
per cause in the harness, and an entry that stops diverging fails the check,
so the list cannot rot. Two of the pinned classes are viewer bugs the
harness found on its first run (the text-entry rule and the prose-head
misfire — see the harness header), left visible there so the fix is its own
commit.

  A caution that paid for itself three times while building it: the six
  resources Bryce Schroeder recorded as defeating ddasm (the compendium,
  "DELVER SCRIPTING - NESTED SUBROUTINES") do **not** show up as event
  divergences — his trouble was subroutine *extents* for reassembly, and
  both walks consume those bytes identically. What did show up on the first
  run was harness bugs, per "check the harness before believing its
  failure" below: ddasm clobbers `Opcode.offset` with the operand of
  `write_far_word`/`read_far_word`, so the reference observes the true
  offset from outside rather than trusting the attribute.

**This is the closest thing here to a correctness oracle, and it is worth
keeping green.** It has earned its keep: the viewer used to *guess* which
resources were encrypted, scoring printable-ASCII ratio minus entropy, and
disagreed with delvmod's `known_encrypted` / `known_clear` on 18 of 1,558
resources — always by leaving an encrypted resource undecrypted and showing
noise. `smartDecrypt` now consults those tables first and falls back to a
bank of payload-shape tests, then to byte entropy, only for subindexes the
tables say nothing about, which is what a modded archive would present.

Two things to know before extending it:

- **delvmod's Python does not run under Python 3.11+ unmodified**
  (`inspect.getargspec` is gone, and `rdasm.py` imports `parsley`).
  `delv_crosscheck.mjs` therefore *parses* its source rather than importing it,
  which has a second virtue worth keeping: it compares the tables as literally
  written, with nothing executed. gets it from **`utilities/delv_compat.py`**, installed from outside
  so nothing in the checkout is ever modified. Import it and `import delv.archive`
  works.
- **The submodule is `ratlizard/delvmod`, not upstream** — a fork that already
  carries the `getargspec` fix internally, so only the parsley stub in
  `delv_compat.py` is doing real work here; the getargspec half is kept for
  an unpatched checkout reached through `$DELVMOD`. Fixes to delvmod go in
  that fork, not in the submodule working tree: patching the oracle in place
  makes it stop being one, and the change is invisible to everyone else.
- **Check the harness before believing its failure.** Every disagreement these
  two have ever reported on a first run turned out to be the harness's own bug:
  reading delvmod's commented-out table entries as live ones, comparing a padded
  decompression buffer against a cropped one, and reading `class OpIfNot(OpIf)`
  without following the inheritance that supplies its operand count.

### Two implementations, one format, in full


`js/mac-resfork.js` and `js/mac-rsrc-types.js` decode resource forks, PICT and
NFNT in JavaScript, and **the mac-\* tier has no oracle**: delvmod covers
Cythera's Delver formats and says nothing about classic-Mac ones, so
`rsrc_snapshot.mjs` is all that guards them — and a snapshot proves a decoder
*unchanged*, never *right*. The second opinion is the retired native port in
`ratlizard/alchemy`, whose C++ decoders were validated the hard way, by the
original binary running against them, and systemless, which renders the same
formats in Rust. Three differences are known and recorded there rather than
here. The one that was a bug on this side — **PICT `0x0090`/`0x0091`**,
uncompressed BitsRect/BitsRgn, which `js/mac-rsrc-types.js` parsed only to
stay aligned and then walked past — is **fixed**: a picture whose artwork is a
plain BitsRect drew nothing here while the port and systemless both rendered
it. The layout was taken from `wolflizard/src/trap/pict.rs` and the port's
`src/mac/pict.cpp` rather than inferred from the data, and
`utilities/pict_bits_check.mjs` guards it with synthetic pictures, because
**not one of the twenty-one PICTs in Cythera and Cythera Data reaches those
opcodes** — they are all `0x0098`, `0x0099` or `0x009B` — so neither snapshot
can prove the path works or notice it breaking. Two more were found on
5 September 2026 by looking at every PICT the forks hold: a device colour
table (`ctFlags` high bit set) was read by its `value` fields, which are all
zero in that kind, so three 8-bit pictures came out as one colour; and a
16-bit picture packed with `packType` 3 was unpacked by bytes where the runs
count words. Both other implementations already had both right, so these
were this side's alone; the resource snapshot moved from `4d4c7cf6e1b1` to
`3850dee3cd55` for exactly those four pictures.

**resource_dasm is a third opinion, and the only one that reads every kind.**
fuzziqersoftware's C++ decoder (MIT) was written with no knowledge of this
one, and `utilities/dasm_check.mjs` compares what the page exports with what
it writes, resource by resource, for both forks. Pictures, icons, cursors and
patterns are compared pixel by pixel, color tables entry by entry, and every
glyph of the two fonts, the sounds' samples and the strings in full. The
check runs the project's macOS release, which the workspace has beside the
repositories, and skips without it, so it runs on this machine and not on
GitHub. Its header has what it allows and why. A color channel may be one
step of 255 apart, from the two programs' different ways of turning
QuickDraw's 16 bits into 8. The 4-bit icons are compared by index, because
resource_dasm's 16-color table is an approximation of Apple's and the page's
is Apple's, as read out of the ROMs. It found three differences, each read
to its cause. Two are resource_dasm's (glyph R of both fonts is wider than
its cell, and resource_dasm cuts off its last columns), and the check
reports them as known. The third was this side's and is fixed. `mctb` 129 is
a menu color table, a count and 30-byte menu color entries, and
`COLOR_TABLE_TYPES` listed it with the clut family, so the page drew it as
one black swatch. `decodeMctb` reads it as Toolbox Essentials and systemless
do, and resource_dasm writes it raw, so the check does not compare it.

**The HFS writer is the exception that proves the rule, and it is labelled as
one.** `js/mac-hfs.js` was written *from* systemless's `src/disk_image/hfs.rs`
— every MDB offset, every catalog record shape, the B-tree node descriptor and
header record — which the licensing note below explicitly allows, HFS being
infrastructure this tree lacked entirely. So it cannot cross-check systemless
and `utilities/hfs_check.mjs` does not claim to: the round trip through that
reader catches an offset written one field along, and the thing it cannot
catch was settled by mounting the volumes in a real Mac OS. `js/mac-vise.js`
and `js/mac-stuffit.js` are the same case, ported from systemless and from
Ben Letchford's stuffit-rs, and each says so in its header.

The *Delver archive* has a JavaScript writer, `writeDelverArchive` in
`js/delv-archive.js`, proven byte-identical to delvmod's `Archive.to_file` by
`delv_write_check.mjs` — over synthetic archives and over the real one, all
1,558 resources. `index.html`'s Edit Bytes path is its first caller; see the
per-page notes.

`mergeDelverPatch` in the same file is the writer's second caller and the
reason the browser player can load an add-on: a **Magpie patch** is a Delver
Archive carrying the same scenario title as `Cythera Data` and only the
resources to replace, and the merge is by resource id and nothing else. It is
safe to move a resource to a new offset because the cipher is keyed by
resource id and indexed from the start of the resource, not by file position.
It refuses a patch for another scenario, refuses a saved game (`DelP` is the
type of both, and a non-empty player name at 0x20 is the difference), and
reports rather than adds an id the base archive does not have — the Pumpkin
Patch carries exactly one, `0xFFFF`, which is Magpie's own bookkeeping.
`patch_check.mjs` is its check.

**If you change a decoder here, say in the commit message whether the other
implementations have the same bug.** It is not visible in the result of any suite.

### Per-page notes, in full


#### `index.html`

- The Delver-format half of it lives in `js/delv-archive.js`,
  `js/delv-graphics.js` and `js/delv-script.js`; the page holds the UI, the
  rendering, and the ~7,700 lines that need a document. See **Where new code
  goes** above before adding to either side.
- **The reasoning is in `cythera-workbench/doc/GRIMOIRE-NOTES.md`**, one entry per
  feature or version, newest last: what was built, why it is shaped as it
  is, what was tried and rejected, and what the smoke pins. Read the entry
  for the area being touched before changing it; write the entry for a
  change there, not here. This file holds only what applies to every
  change.

**The quiet labels were grey until 8 October 2026.** `.partsTitle`,
`.skillKey`, `.mechSub` and about a hundred other rules were `#b5b2a8` and
`#8c8980`, so that no label was gold-tinted enough to read as a link. Gray
on the purple was hard to read, and both became near-white (`#f0ede4`, `#dcd8cc`) across `index.html` and `js/`. A
quiet label is quiet by its size, not its colour.

#### `canvas.html`

- **One page, three columns, no paragraphs.** A toolbox of seven icons on
  the left, the picture, and one panel on the right holding the ink and
  the options of the tool in hand — its name and one line at the top, then
  only the fields it reads (`USES`). Everything a control does is a hover
  `title`; the long form is the "?" dialog and nowhere else. The previous
  layout (6 September 2026) had a tool picker dialog, a floating tip under a
  row of eight creatures, and a paragraph beside half the controls. On a phone the dock along the bottom is
  the ink row and the tool row, and the options open as a sheet over the
  picture (`body.sheet`), which is the arrangement that keeps the canvas
  the same size whatever is opened.
- **Four creatures, and they are the game's own sprites.** Giant Slug (prop
  type 208, sheet 0x8E58, eight frames as four facings of two) and Hydra
  Polyp (prop type 277, tile 0x7D4 on sheet 0x8E7D, four frames of the
  arms waving), Harpy (prop type 291, the first eight tiles of sheet
  0x8E5B) and Undead (prop type 288 at tile 0x708, the second eight tiles
  of sheet 0x8E70; "undead" is the name the file gives that tile, and no
  file of the game's says "zombie") travel as their indexed pixels, deflated and base64'd like
  the example scenes (`SLUG_Z`, `POLYP_Z`, `HARPY_Z`, `UNDEAD_Z`), and are drawn through the
  game's CLUT so a depth change never recolours the toolbox. Off, a
  creature is the outline of its silhouette in the muted ink; on, the
  sprite in colour, stepping through its frames on a beat of its own
  (`CREATURES`, `drawCreature`, `paintCreatures`). The six other creatures
  — ratlizard, chicken, crab, crystal ball, ghost, skeleton — are gone, and
  with them every branch they put in `lay()`, `dab()`, `divert()` and
  `frameMap()`. Harpy and Undead, added on 12 October 2026 at the
  maintainer's asking, keep out of the paint path: Harpy writes the picture
  from the clock as Hydra Polyp does (`harpyAct`, turning pixels moved one
  place along their ramp, a selection honoured), and Undead is one offset a
  register in `frameMap()` (`TEMPO`, `undeadStep`), baked into the pixels
  when it is switched off as the slug's joins are. On a phone the creatures
  take a row of their own under the tools, at 40 px. The pixels were extracted with the viewer's own decoders
  driven the way `decoder_snapshot.mjs` drives them; re-extract the same
  way if a frame is ever wrong.
- **Two drawn scenes, one for each shape of screen.** The Cave
  (`buildFooterScene`, 512 by 176) opens on a desktop and on a phone held
  sideways. Falls (`buildFalls`, 108 by 160, a gorge at night) opens on a
  phone held upright (`firstScene`), since the Cave left most of one empty.
  Falls is sized so `fitCanvas()` shows it at three screen pixels to one on
  phones from 360 by 780 to 412 by 915, and its header has the figures. Both
  are drawn by code in the same module and use all five ramps.
- **`browser_check.mjs` loads it and requires no console error**, since
  18 September 2026, and that is the whole of what the suite asks of it.
  What was done for its layout, on 6 September 2026, was to drive it in
  Chromium through Playwright — every tool under both inks, both creatures
  on and off, the menus, the four dialogs, three themes, and screenshots at
  desktop, phone portrait and phone landscape — and read the screenshots.
  Do the same before pushing a change to how it looks.

### The add-ons, and what opens them

**`reference/community/addons/` is mostly opened by the page, and the rest by
`unar`.** The player-made add-ons — patches, saved games, mods — are StuffIt
archives (`.sit`, `.sitx`, `.sea`) but for one `.zip`, and `7z` cannot read
StuffIt and macOS ships no extractor for it.

Since 15 September 2026 `js/mac-stuffit.js` decompresses **method 13** and
since 16 September **method 15, Arsenic**, which between them are every
`.sit` there: a dropped `614_MagpiePumpkinPatch.sit.hqx` opens the patch
inside it with no unpacking at all, and so do Pandora's Box, 3D Cursors,
`606_CheaterSavedGame` and the menu patch and its unpatcher, as well as every
fork of the installers and the four-in-one bundle. Since 16 September the
page reads zips too (`js/mac-zip.js`), which opens the Rocky the Flying
Chicken add-on, and since 13 October StuffIt X (`js/mac-stuffitx.js`, a
port of The Unarchiver's, for StarGrimoire's EV Nova plug-ins, 21 of
which are `.sitx`), which opens the three `.sitx` saves. **The page does
not open the rest**: a Compact Pro self-extracting archive (`.sea`), which
it names when refusing. It was judged not worth porting on 16 September
2026 -- a desktop theme with no game data -- so `unar` is how it is opened
here:
`brew install unar`, then `unar` on the file (decode an `.hqx` wrapper with
`utilities/binhex_decode.py` first where there is one). Two are worth
knowing about:

- **`606_CheaterSavedGame`** unpacks to `I.M.Cheater`, the saved game the
  suite opens (`SAVE` in `check_all.mjs`): type `DelP`, a 332 KB Delver
  Archive in the data fork, and a resource fork with the `PICT` save preview.
  delvmod reads it. `unar` preserves the resource fork, reachable at
  `<file>/..namedfork/rsrc`. It is not the only complete player file here:
  `616_Rocky_the_Flying_Chicken.zip` holds two, and `618_Teleporter`,
  `619_Tree` and `620_Zone` one each, every one a Delver Archive with a
  player name and a resource fork of its own. The page opens the first of
  the zip's two, and each `.sitx` its one; `addons_check.mjs` names all six
  when it runs.
- **The patches** are modded archives, which are the case `smartDecrypt`'s
  heuristic fallback exists for. `utilities/addons_check.mjs` is the check that
  opens them, and it also does the thing worth more: it clears the three
  tables inside the sandbox and re-runs the real `smartDecrypt` over the
  shipped archive, so the tables become a labelled corpus of 1,558 resources
  and the fallback can be scored against them.

  **It agrees with the tables to within a resource**, and the run prints the
  figure and the breakdown by path — read it there rather than from any line
  of prose. Until 22 September 2026 it scored a little under two thirds,
  because everything that was not a script container fell to a printable-ratio
  score that the cipher beat by construction: an XOR keystream's output is
  uniform, so it is 37% printable at 8 bits of entropy, which outscored every
  graphic, sound and table in the archive. The fallback asks what SHAPE the
  bytes are now — `DELV_SHAPES` in `js/delv-archive.js` — and falls through to
  comparing byte entropy, which is the one statistic the cipher cannot escape.

  **Three assertions, not one**, because a percentage of the whole archive
  cannot see a single shape test die: the entropy comparison is good enough to
  cover for one. So the check also asserts that every verdict the bank reaches
  is the one the tables give — no floor, since a test firing on the wrong
  candidate is a defect — and that the bank still decides about as much of the
  archive as it does today. All three were held to a deliberate break; the
  comment beside them says which break fails which, and which plausible-looking
  break turns out not to be a control at all.

  Seven of the add-ons are Delver archives, and all seven survive
  `delverArchiveSpec` → `writeDelverArchive` with every resource intact. They
  do **not** come back byte-identical, and should not be expected to: byte
  identity holds for the shipped archive because the writer's layout matches
  Ambrosia's, and it is a property of that file rather than of the format.

  **All seven open, since 4 September 2026.** `describeDelverArchive` used
  to require eight populated subindexes, which was a count standing in for a
  check: right for the game archive (34) and wrong for a saved game (six)
  and for a patch (two), so `index.html` refused every Cythera player file,
  `I.M.Cheater` included. The gate is structural now — a title, and a master
  index whose every entry, and every entry of every subindex it names, is
  either empty or inside the file — with no threshold; the comment above the
  function says why the count seemed necessary. `addons_check.mjs` fails if a
  file with a title and an index pair is refused, and it counts the files in
  the add-ons that are *not* archives and fails if none is refused, so the
  gate is tested in both directions on every run. `loader_test.mjs` proves
  the rule on the real file: one populated subindex is enough, one stray
  entry is too many. What the page does with a saved game once it is in is
  under **`index.html`** in the per-page notes.
