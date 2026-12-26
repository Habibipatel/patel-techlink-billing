/* Patel Techlink Integrators — Zero-dependency Offline QR Code SVG Generator (ISO/IEC 18004, Byte Mode, ECC-L, V1-V8) */
window.BB = window.BB || {};

(function () {
  // GF(256) with primitive polynomial 0x11D
  const EXP = new Uint8Array(512);
  const LOG = new Uint8Array(256);
  let x = 1;
  for (let i = 0; i < 255; i++) {
    EXP[i] = x;
    EXP[i + 255] = x;
    LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11D;
  }

  function gfMul(a, b) {
    return (a === 0 || b === 0) ? 0 : EXP[LOG[a] + LOG[b]];
  }

  function rsGeneratorPoly(degree) {
    let poly = [1];
    for (let i = 0; i < degree; i++) {
      const next = new Array(poly.length + 1).fill(0);
      const root = EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], root);
      }
      poly = next;
    }
    return poly;
  }

  function rsRemainder(data, ecCount) {
    const gen = rsGeneratorPoly(ecCount);
    const res = new Uint8Array(ecCount);
    for (let i = 0; i < data.length; i++) {
      const factor = data[i] ^ res[0];
      res.copyWithin(0, 1);
      res[ecCount - 1] = 0;
      if (factor !== 0) {
        for (let j = 0; j < ecCount; j++) {
          res[j] ^= gfMul(gen[j + 1], factor);
        }
      }
    }
    return res;
  }

  // Version tables for ECC Level L (single/multi-block)
  // [version, totalDataCodewords, ecPerBlock, numBlocks, alignmentCenters]
  const VERSIONS_L = [
    null,
    { v: 1, data: 19, ec: 7, blocks: 1, align: [] },
    { v: 2, data: 34, ec: 10, blocks: 1, align: [6, 18] },
    { v: 3, data: 55, ec: 15, blocks: 1, align: [6, 22] },
    { v: 4, data: 80, ec: 20, blocks: 1, align: [6, 26] },
    { v: 5, data: 108, ec: 26, blocks: 1, align: [6, 30] },
    { v: 6, data: 136, ec: 18, blocks: 2, align: [6, 34] },
    { v: 7, data: 156, ec: 20, blocks: 2, align: [6, 22, 38] },
    { v: 8, data: 194, ec: 24, blocks: 2, align: [6, 24, 42] }
  ];

  // Format bits for ECC-L (01) + mask 0..7 (pre-computed with BCH(15,5) and XOR 0x5412)
  const FORMAT_L = [0x77C4, 0x72F3, 0x7DAA, 0x789D, 0x662F, 0x6318, 0x6C41, 0x6976];
  // Version info bits for v7, v8
  const VERSION_BITS = { 7: 0x07C94, 8: 0x085BC };

  function utf8Bytes(str) {
    if (window.TextEncoder) return new TextEncoder().encode(str);
    const out = [];
    for (let i = 0; i < str.length; i++) {
      let c = str.charCodeAt(i);
      if (c < 0x80) out.push(c);
      else if (c < 0x800) { out.push(0xC0 | (c >> 6), 0x80 | (c & 0x3F)); }
      else { out.push(0xE0 | (c >> 12), 0x80 | ((c >> 6) & 0x3F), 0x80 | (c & 0x3F)); }
    }
    return new Uint8Array(out);
  }

  function encodeData(bytes, info) {
    const bits = [];
    const pushBits = (val, len) => {
      for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
    };
    pushBits(0b0100, 4); // Byte mode
    pushBits(bytes.length, 8); // char count (8 bits for v1..v9)
    for (let i = 0; i < bytes.length; i++) pushBits(bytes[i], 8);

    const maxBits = info.data * 8;
    const term = Math.min(4, maxBits - bits.length);
    for (let i = 0; i < term; i++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);

    const data = new Uint8Array(info.data);
    let idx = 0;
    for (let i = 0; i < bits.length; i += 8) {
      let b = 0;
      for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
      data[idx++] = b;
    }
    let padToggle = true;
    while (idx < info.data) {
      data[idx++] = padToggle ? 0xEC : 0x11;
      padToggle = !padToggle;
    }

    // Split into blocks & compute ECC
    const blockSize = info.data / info.blocks;
    const dataBlocks = [];
    const ecBlocks = [];
    for (let b = 0; b < info.blocks; b++) {
      const slice = data.slice(b * blockSize, (b + 1) * blockSize);
      dataBlocks.push(slice);
      ecBlocks.push(rsRemainder(slice, info.ec));
    }

    const interleaved = [];
    for (let i = 0; i < blockSize; i++) {
      for (let b = 0; b < info.blocks; b++) interleaved.push(dataBlocks[b][i]);
    }
    for (let i = 0; i < info.ec; i++) {
      for (let b = 0; b < info.blocks; b++) interleaved.push(ecBlocks[b][i]);
    }
    return interleaved;
  }

  function buildMatrix(text) {
    const bytes = utf8Bytes(String(text || ''));
    let info = null;
    for (let v = 1; v < VERSIONS_L.length; v++) {
      if (bytes.length + 2 <= VERSIONS_L[v].data) { info = VERSIONS_L[v]; break; }
    }
    if (!info) return null;

    const codewords = encodeData(bytes, info);
    const size = info.v * 4 + 17;
    const mod = Array.from({ length: size }, () => new Int8Array(size)); // 0=unset/white, 1=black
    const isFunc = Array.from({ length: size }, () => new Uint8Array(size));

    const setFunc = (r, c, val) => {
      if (r < 0 || c < 0 || r >= size || c >= size) return;
      mod[r][c] = val ? 1 : 0;
      isFunc[r][c] = 1;
    };

    const drawFinder = (r0, c0) => {
      for (let r = -1; r <= 7; r++) {
        for (let c = -1; c <= 7; c++) {
          const inOuter = r >= 0 && r <= 6 && c >= 0 && c <= 6;
          const dark = inOuter && (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4));
          setFunc(r0 + r, c0 + c, dark);
        }
      }
    };

    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    // Timing patterns
    for (let i = 8; i < size - 8; i++) {
      setFunc(6, i, i % 2 === 0);
      setFunc(i, 6, i % 2 === 0);
    }

    // Alignment patterns
    const al = info.align;
    for (let i = 0; i < al.length; i++) {
      for (let j = 0; j < al.length; j++) {
        const ar = al[i], ac = al[j];
        if ((i === 0 && j === 0) || (i === 0 && j === al.length - 1) || (i === al.length - 1 && j === 0)) continue;
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            const dark = Math.max(Math.abs(dr), Math.abs(dc)) === 2 || (dr === 0 && dc === 0);
            setFunc(ar + dr, ac + dc, dark);
          }
        }
      }
    }

    // Reserve format info cells
    for (let i = 0; i < 9; i++) {
      if (i !== 6) { setFunc(8, i, 0); setFunc(i, 8, 0); }
    }
    for (let i = 0; i < 8; i++) {
      setFunc(8, size - 1 - i, 0);
      setFunc(size - 1 - i, 8, 0);
    }
    setFunc(size - 8, 8, 1); // Dark module

    // Version info for v >= 7
    if (info.v >= 7 && VERSION_BITS[info.v]) {
      const vb = VERSION_BITS[info.v];
      for (let i = 0; i < 18; i++) {
        const bit = (vb >> i) & 1;
        const a = size - 11 + (i % 3);
        const b = Math.floor(i / 3);
        setFunc(a, b, bit);
        setFunc(b, a, bit);
      }
    }

    // Place data bits (zigzag)
    let bitIdx = 0;
    const totalBits = codewords.length * 8;
    let upward = true;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let vert = 0; vert < size; vert++) {
        const r = upward ? size - 1 - vert : vert;
        for (let j = 0; j < 2; j++) {
          const c = right - j;
          if (isFunc[r][c]) continue;
          let dark = 0;
          if (bitIdx < totalBits) {
            dark = (codewords[bitIdx >> 3] >> (7 - (bitIdx & 7))) & 1;
          }
          mod[r][c] = dark;
          bitIdx++;
        }
      }
      upward = !upward;
    }

    // Try mask 0..7 and pick lowest penalty
    const maskFn = (m, r, c) => {
      switch (m) {
        case 0: return (r + c) % 2 === 0;
        case 1: return r % 2 === 0;
        case 2: return c % 3 === 0;
        case 3: return (r + c) % 3 === 0;
        case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
        case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
        case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
        default: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
      }
    };

    const writeFormat = (grid, maskId) => {
      const fb = FORMAT_L[maskId];
      // ISO/IEC 18004 Copy 1 (around top-left finder: bit 14 MSB at (8,0) .. bit 0 LSB at (0,8))
      const c1 = [
        [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
        [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]
      ];
      // ISO/IEC 18004 Copy 2 (bottom-left vertical + top-right horizontal)
      const c2 = [
        [size - 1, 8], [size - 2, 8], [size - 3, 8], [size - 4, 8], [size - 5, 8], [size - 6, 8], [size - 7, 8],
        [8, size - 8], [8, size - 7], [8, size - 6], [8, size - 5], [8, size - 4], [8, size - 3], [8, size - 2], [8, size - 1]
      ];
      for (let i = 0; i < 15; i++) {
        const bit = (fb >> (14 - i)) & 1;
        grid[c1[i][0]][c1[i][1]] = bit;
        grid[c2[i][0]][c2[i][1]] = bit;
      }
      grid[size - 8][8] = 1;
    };

    const score = (grid) => {
      let pen = 0;
      for (let r = 0; r < size; r++) {
        let run = 1;
        for (let c = 1; c < size; c++) {
          if (grid[r][c] === grid[r][c - 1]) { run++; if (run === 5) pen += 3; else if (run > 5) pen++; }
          else run = 1;
        }
      }
      for (let c = 0; c < size; c++) {
        let run = 1;
        for (let r = 1; r < size; r++) {
          if (grid[r][c] === grid[r - 1][c]) { run++; if (run === 5) pen += 3; else if (run > 5) pen++; }
          else run = 1;
        }
      }
      return pen;
    };

    let bestGrid = null, bestScore = Infinity;
    for (let m = 0; m < 8; m++) {
      const g = mod.map((row, r) => row.map((v, c) => (!isFunc[r][c] && maskFn(m, r, c)) ? (v ^ 1) : v));
      writeFormat(g, m);
      const sc = score(g);
      if (sc < bestScore) { bestScore = sc; bestGrid = g; }
    }
    return bestGrid;
  }

  BB.qr = {
    svg(text, px) {
      const matrix = buildMatrix(text);
      if (!matrix) return '';
      const n = matrix.length;
      const quiet = 2;
      const total = n + quiet * 2;
      let path = '';
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          if (matrix[r][c]) {
            path += `M${c + quiet},${r + quiet}h1v1h-1z`;
          }
        }
      }
      const s = px || 88;
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges" role="img" aria-label="UPI QR Code">
        <rect width="${total}" height="${total}" fill="#ffffff"/>
        <path d="${path}" fill="#0f172a"/>
      </svg>`;
    },

    upiLink(upiId, payeeName, amount, note) {
      if (!upiId) return '';
      const params = [
        'pa=' + encodeURIComponent(upiId.trim()),
        'pn=' + encodeURIComponent((payeeName || 'Business').slice(0, 40)),
        amount > 0 ? 'am=' + Number(amount).toFixed(2) : '',
        'cu=INR',
        note ? 'tn=' + encodeURIComponent(String(note).slice(0, 40)) : ''
      ].filter(Boolean);
      return 'upi://pay?' + params.join('&');
    }
  };
})();
