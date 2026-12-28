/* mac-hfs-read.js -- read a classic HFS volume: its folders, each file's Finder
   type, creator and flags, and both forks.
   =========================================================================

   WHAT IS READ. A disk image or a CD image whose Mac side is classic HFS,
   bare or inside an Apple partition map. With a map (block 0 starting "ER"),
   the volume is the first partition of type Apple_HFS. The master directory
   block is at byte 1024 of the volume, and in it are the allocation block
   size and the extents of the two B-trees: the catalog (every folder and
   file) and the extents overflow tree (the fourth piece onward of a fork in
   more than three pieces). Both trees are read whole, since they are small,
   and their leaves walked in order. A fork is read only on a call of
   readData() or readRsrc(), so a 100 MB CD image is never read whole.

   The argument of readHfsVolume(source) is a Uint8Array, a Blob (a File from
   an input), or { size, readAt(offset, length) }, with readAt's result a
   Uint8Array of exactly that length, or a promise of one. The result is a
   promise of:

       { name, created, modified, blockSize, partition, files, root }

   with partition null for a bare volume, else { name, type, start, blocks }
   in bytes and 512-byte blocks. In files is every file in catalog order:

       { name, path, cnid, type, creator, finderFlags, locked,
         created, modified, dataLength, rsrcLength, readData(), readRsrc() }

   and root is the same files in folders: { name, path, cnid, folders,
   files }. A path is an array of names from the volume's root, the volume's
   name left out. Join it with ':' for a Mac path, never '/', since an HFS
   name may hold a '/' and never a ':'. Names, types and creators are Mac
   Roman, decoded byte for byte, so a folder's custom icon file is "Icon\r"
   with type "\0\0\0\0", and QuickTime's creator is "ånd6" (0x8C first).
   The bytes are encodeMacRoman's result for one.

   WHAT IS NOT READ. HFS Plus, bare or in an HFS wrapper, and MFS, the file
   system before HFS, are each an error with its name. A DiskCopy 4.2 image's 84-byte header is not stepped over.

   THE SOURCES. Inside Macintosh: Files, chapter 2, for the master directory
   block, the catalog and extents records, and the 512-byte B-tree nodes with
   record offsets counted back from the node's end. The Linux kernel's mac
   partition code for the map, where entries are one device block apart and
   partition starts are in device blocks. This is a port of
   cythera-workbench's tools/hfsimage.py, which matched the wolflizard fork's
   hfs_dump on every fork of two images, and on the Zoombinis CD it matches
   machfs (NOTES.md, 17 December 2026).

   Part of https://github.com/ratlizard/mac-files -- GPL-3.0-or-later.
   Depends on js/mac-bytes.js (u16be, u32be, decodeMacRoman, pstring).
*/

const HFSR_SIGNATURE = 0x4244;            // 'BD'
const HFSR_PLUS_SIGNATURES = [0x482B, 0x4858];   // 'H+', 'HX'
const HFSR_MAC_EPOCH_OFFSET = 2082844800;
const HFSR_ROOT_CNID = 2;
const HFSR_EXTENTS_CNID = 3;
const HFSR_CATALOG_CNID = 4;
const HFSR_DATA_FORK = 0x00;
const HFSR_RSRC_FORK = 0xFF;

// The source as { size, readAt } whatever its form. For a Uint8Array readAt
// is a view into it, with nothing copied.
function hfsrSource(source) {
    if (source instanceof Uint8Array) {
        return { size: source.length, readAt: (offset, length) => source.subarray(offset, offset + length) };
    }
    if (source && typeof source.slice === 'function' && typeof source.arrayBuffer === 'function' && typeof source.size === 'number') {
        return { size: source.size, readAt: async (offset, length) => new Uint8Array(await source.slice(offset, offset + length).arrayBuffer()) };
    }
    if (source && typeof source.readAt === 'function' && typeof source.size === 'number') return source;
    throw new Error('not a disk image (give bytes, a file, or { size, readAt })');
}

async function hfsrRead(src, offset, length, what) {
    if (offset < 0 || offset + length > src.size) {
        throw new Error(what + ' is past the end of the image (byte ' + (offset + length) + ' of ' + src.size + ')');
    }
    const bytes = await src.readAt(offset, length);
    if (!bytes || bytes.length !== length) throw new Error('short read of ' + what + ' (' + (bytes ? bytes.length : 0) + ' bytes of ' + length + ')');
    return bytes;
}

function hfsrMacDate(seconds) {
    return seconds ? new Date((seconds - HFSR_MAC_EPOCH_OFFSET) * 1000) : null;
}

// Three extent descriptors, each a starting allocation block and a count.
function hfsrExtents(bytes, at) {
    const list = [];
    for (let i = 0; i < 3; i++) list.push([u16be(bytes, at + 4 * i), u16be(bytes, at + 4 * i + 2)]);
    return list;
}

// The volume's first byte: 0 for a bare volume, the Apple_HFS partition's
// first byte inside a map.
async function hfsrFindVolume(src) {
    const head = await hfsrRead(src, 0, Math.min(src.size, 512), 'the first block');
    if (head.length < 4 || u16be(head, 0) !== 0x4552) return { start: 0, partition: null };   // 'ER'
    const blockSize = u16be(head, 2) || 512;
    const first = await hfsrRead(src, blockSize, 512, 'the partition map');
    if (u16be(first, 0) !== 0x504D) throw new Error('bad partition map (no "PM" entry after the "ER" block)');
    const count = u32be(first, 4);
    const seen = [];
    for (let slot = 1; slot <= count && slot <= 256; slot++) {
        const entry = slot === 1 ? first : await hfsrRead(src, slot * blockSize, 512, 'partition map entry ' + slot);
        if (u16be(entry, 0) !== 0x504D) throw new Error('bad partition map (entry ' + slot + ' of ' + count + ' has no "PM")');
        const cstring = at => { const b = entry.subarray(at, at + 32); const end = b.indexOf(0); return decodeMacRoman(end < 0 ? b : b.subarray(0, end)); };
        const type = cstring(48);
        seen.push(type);
        if (type === 'Apple_HFS') {
            const start = u32be(entry, 8) * blockSize;
            return { start, partition: { name: cstring(16), type, start, blocks: u32be(entry, 12) * (blockSize / 512) } };
        }
    }
    throw new Error('no Apple_HFS partition in the partition map, only ' + seen.join(', '));
}

// Every record of every leaf of a B-tree held whole in `tree`, in key order:
// from the first leaf along the forward links.
function hfsrLeafRecords(tree, what) {
    if (tree.length < 512) throw new Error('bad ' + what + ' (' + tree.length + ' bytes, less than one node)');
    const nodeSize = u16be(tree, 14 + 18) || 512;
    const records = [];
    const visited = new Set();
    for (let node = u32be(tree, 14 + 10); node; ) {
        if (visited.has(node)) throw new Error('bad ' + what + ' (leaf ' + node + ' is in a loop of links)');
        visited.add(node);
        const at = node * nodeSize;
        if (at + nodeSize > tree.length) throw new Error('bad ' + what + ' (leaf ' + node + ' is past its end)');
        const n = tree.subarray(at, at + nodeSize);
        if (n[8] !== 0xFF) throw new Error('bad ' + what + ' (node ' + node + ' in the leaf chain is of kind ' + n[8] + ', not a leaf)');
        const count = u16be(n, 10);
        for (let i = 0; i < count; i++) {
            const from = u16be(n, nodeSize - 2 * (i + 1)), to = u16be(n, nodeSize - 2 * (i + 2));
            if (from < 14 || to > nodeSize - 2 * (count + 1) || to < from) throw new Error('bad ' + what + ' (record ' + i + ' of leaf ' + node + ')');
            records.push(n.subarray(from, to));
        }
        node = u32be(n, 0);
    }
    return records;
}

// A record's data after its key: at the next even offset past the key.
function hfsrRecordData(record) {
    const keyLength = record[0];
    return record.subarray(1 + keyLength + ((1 + keyLength) & 1));
}

async function readHfsVolume(source) {
    const src = hfsrSource(source);
    const { start: volumeStart, partition } = await hfsrFindVolume(src);
    const mdb = await hfsrRead(src, volumeStart + 1024, 162, 'the master directory block');
    const signature = u16be(mdb, 0);
    if (HFSR_PLUS_SIGNATURES.includes(signature)) throw new Error('an HFS Plus volume, unreadable here (only classic HFS)');
    if (signature === 0xD2D7) throw new Error('an MFS volume (the flat file system before HFS), unreadable here (only classic HFS)');
    if (signature !== HFSR_SIGNATURE) throw new Error('not an HFS volume (no "BD" at byte 1024 of the volume, but ' + signature.toString(16).padStart(4, '0') + ')');
    if (HFSR_PLUS_SIGNATURES.includes(u16be(mdb, 124))) throw new Error('an HFS Plus volume in an HFS wrapper, unreadable here (only classic HFS)');

    const blockSize = u32be(mdb, 20);
    const firstBlock = volumeStart + u16be(mdb, 28) * 512;
    if (!blockSize || blockSize % 512) throw new Error('bad master directory block (allocation blocks of ' + blockSize + ' bytes)');
    const blockAt = n => firstBlock + n * blockSize;

    // A fork's extents: the first three are in its record, and each later
    // three are in the overflow tree under the fork's block number at their start.
    let overflow = new Map();
    const extentsOf = (cnid, fork, firstThree, length) => {
        const need = Math.ceil(length / blockSize);
        const list = [];
        let have = 0;
        for (let pending = firstThree; have < need; ) {
            for (const [start, count] of pending) {
                if (have >= need || !count) break;
                list.push([start, count]);
                have += count;
            }
            if (have >= need) break;
            pending = overflow.get(fork + ':' + cnid + ':' + have);
            if (!pending) throw new Error('missing extents for file ' + cnid + ' (' + (fork ? 'resource' : 'data') + ' fork, from block ' + have + ' of ' + need + ')');
        }
        return list;
    };
    const readFork = async (cnid, fork, firstThree, length, what) => {
        const out = new Uint8Array(length);
        let done = 0;
        for (const [start, count] of extentsOf(cnid, fork, firstThree, length)) {
            const take = Math.min(count * blockSize, length - done);
            out.set(await hfsrRead(src, blockAt(start), take, what), done);
            done += take;
        }
        return out;
    };

    const extentsTree = await readFork(HFSR_EXTENTS_CNID, HFSR_DATA_FORK, hfsrExtents(mdb, 134), u32be(mdb, 130), 'the extents overflow tree');
    overflow = new Map();
    for (const record of hfsrLeafRecords(extentsTree, 'extents overflow tree')) {
        if (record[0] < 7) continue;
        overflow.set(record[1] + ':' + u32be(record, 2) + ':' + u16be(record, 6), hfsrExtents(hfsrRecordData(record), 0));
    }
    const catalog = await readFork(HFSR_CATALOG_CNID, HFSR_DATA_FORK, hfsrExtents(mdb, 150), u32be(mdb, 146), 'the catalog');

    const folders = new Map();
    const files = [];
    for (const record of hfsrLeafRecords(catalog, 'catalog')) {
        if (record[0] < 6) continue;
        const parent = u32be(record, 2);
        const name = pstring(record, 6);
        const d = hfsrRecordData(record);
        if (d[0] === 1) {
            folders.set(u32be(d, 6), { name, parent, cnid: u32be(d, 6), created: hfsrMacDate(u32be(d, 10)), modified: hfsrMacDate(u32be(d, 14)), folders: [], files: [] });
        } else if (d[0] === 2) {
            const cnid = u32be(d, 20);
            const dataLength = u32be(d, 26), rsrcLength = u32be(d, 36);
            const dataExtents = hfsrExtents(d, 74), rsrcExtents = hfsrExtents(d, 86);
            files.push({
                name, parent, cnid,
                type: decodeMacRoman(d.subarray(4, 8)), creator: decodeMacRoman(d.subarray(8, 12)),
                finderFlags: u16be(d, 12), locked: (d[2] & 1) === 1,
                created: hfsrMacDate(u32be(d, 44)), modified: hfsrMacDate(u32be(d, 48)),
                dataLength, rsrcLength,
                readData: () => readFork(cnid, HFSR_DATA_FORK, dataExtents, dataLength, 'the data fork of "' + name + '"'),
                readRsrc: () => readFork(cnid, HFSR_RSRC_FORK, rsrcExtents, rsrcLength, 'the resource fork of "' + name + '"'),
            });
        }
    }

    const root = folders.get(HFSR_ROOT_CNID);
    if (!root) throw new Error('bad catalog (no root folder)');
    const pathOf = cnid => {
        const parts = [];
        for (let c = cnid, depth = 0; c !== HFSR_ROOT_CNID; depth++) {
            const folder = folders.get(c);
            if (!folder || depth > 1000) throw new Error('bad catalog (folder ' + cnid + ' is not under the root)');
            parts.unshift(folder.name);
            c = folder.parent;
        }
        return parts;
    };
    for (const folder of folders.values()) {
        folder.path = folder.cnid === HFSR_ROOT_CNID ? [] : pathOf(folder.cnid);
        if (folder.cnid !== HFSR_ROOT_CNID) {
            const above = folders.get(folder.parent);
            if (above) above.folders.push(folder);
        }
    }
    for (const file of files) {
        file.path = [...pathOf(file.parent), file.name];
        folders.get(file.parent).files.push(file);
    }
    for (const folder of folders.values()) delete folder.parent;
    for (const file of files) delete file.parent;

    return {
        name: pstring(mdb, 36),
        created: hfsrMacDate(u32be(mdb, 2)), modified: hfsrMacDate(u32be(mdb, 6)),
        blockSize, partition, files, root,
    };
}
