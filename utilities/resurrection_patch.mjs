#!/usr/bin/env node
/* A builder, not a check: the Resurrection spell brings the person back
   where the corpse lay, with their sacks still packed, and a companion back
   into the party, as a separate Magpie patch, "Cythera Resurrection
   Fix". (27 September 2026, at the maintainer's word: a separate patch,
   since where a raised person should stand is a design call the files do
   not make.) The fix is `resurrection` in js/delv-datafixes.js, where its
   reasoning is, since 28 September 2026. It includes `nobody-corpse` too (30
   September 2026, the maintainer's word: the guard in both), so a corpse
   that names nobody is left alone here as in "Cythera All Fixes".
   Changes to the spell and the amulet are now in All Fixes as well, and
   a Magpie patch
   contains whole resources, so as two patches the later installed overrides
   both: this one after All Fixes retains the resurrection and loses what All
   Fixes' text stages changed in those two scripts, and All Fixes after
   this one removes the resurrection. Chosen together in the Patches
   section they apply to one file, since the place of the resurrection
   fix is after the guard. Not played.

   Usage: node utilities/resurrection_patch.mjs index.html "<Cythera Data.data>" <out dir> */
import {buildFixes} from './patch_build.mjs';
const [htmlPath = 'index.html', dataPath, outDir] = process.argv.slice(2);
if (!dataPath || !outDir) { console.error('usage: resurrection_patch.mjs index.html <Cythera Data.data> <out dir>'); process.exit(2); }
const DESCRIPTION = 'Resurrection and the Land King Amulet revive the character with their containers’ contents in place, and a companion who died in the party back in it, built with Grimoire. A corpse of nobody is left alone.';
const ok = buildFixes({ htmlPath, dataPath, outDir, name: 'Cythera Resurrection Fix', ids: ['nobody-corpse', 'resurrection'], description: DESCRIPTION });
process.exit(ok ? 0 : 1);
