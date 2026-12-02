// Hourglass layout: positions people around a focus person. Kept free of DOM
// access so it can be tested in Node.

export const W = 220;
export const H = 78;
const SIB = 28;
const COUPLE = 16;
const ROW = H + 64;

// Vertical, then horizontal, then vertical with rounded corners.
function elbow(x1, y1, x2, y2, midY, r = 14) {
  if (Math.abs(x2 - x1) < 1) return `M${x1},${y1}V${y2}`;
  const dx = Math.sign(x2 - x1);
  const dy1 = Math.sign(midY - y1);
  const dy2 = Math.sign(y2 - midY);
  const rr = Math.min(r, Math.abs(x2 - x1) / 2, Math.abs(midY - y1), Math.abs(y2 - midY));
  return `M${x1},${y1}V${midY - dy1 * rr}Q${x1},${midY} ${x1 + dx * rr},${midY}H${x2 - dx * rr}Q${x2},${midY} ${x2},${midY + dy2 * rr}V${y2}`;
}

// Positions cards around the focus at (0, 0): ancestors above, partners beside,
// descendants below. Returns nodes keyed so a person keeps its card between renders.
export function layoutHourglass(store, focus, ancDepth, descDepth) {
  const nodes = [];
  const edges = [];
  const seen = new Map();
  const key = (id) => {
    const n = (seen.get(id) ?? 0) + 1;
    seen.set(id, n);
    return n === 1 ? id : `${id}~${n}`;
  };

  // First partner to the right, second to the left, and so on.
  const measureDesc = (id, depth) => {
    const unions = store.unions(id);
    const order = [...unions.filter((_, i) => i % 2).reverse(), null, ...unions.filter((_, i) => i % 2 === 0)];
    const row = order.flatMap((u) => (u === null ? [id] : u.spouse ? [u.spouse] : []));
    const rowWidth = row.length * W + (row.length - 1) * COUPLE;
    const groups = order.filter(Boolean)
      .map((u) => ({ u, kids: depth < descDepth ? u.family.children.map((c) => measureDesc(c, depth + 1)) : [] }))
      .filter((g) => g.kids.length);
    for (const g of groups) g.width = g.kids.reduce((s, k) => s + k.width, 0) + SIB * (g.kids.length - 1);
    const childrenWidth = groups.length ? groups.reduce((s, g) => s + g.width, 0) + 2 * SIB * (groups.length - 1) : 0;
    const hasKids = unions.some((u) => u.family.children.length);
    return { id, depth, row, rowWidth, groups, childrenWidth, hasKids, width: Math.max(rowWidth, childrenWidth) };
  };

  const placeDesc = (b, left, y) => {
    const rowLeft = left + (b.width - b.rowWidth) / 2;
    const xs = new Map(b.row.map((id, i) => [id, rowLeft + i * (W + COUPLE) + W / 2]));
    for (const [id, x] of xs) {
      const self = id === b.id;
      nodes.push({
        key: key(id), id, x, y, gen: -b.depth,
        role: self ? (b.depth === 0 ? 'focus' : 'desc') : 'spouse',
        moreUp: !self && store.parents(id).length > 0,
        moreDown: self && b.depth === descDepth && b.hasKids,
      });
    }
    const px = xs.get(b.id);
    for (const [id, sx] of xs) {
      if (id === b.id) continue;
      const dir = Math.sign(sx - px);
      edges.push({ d: `M${px + dir * W / 2},${y}H${sx - dir * W / 2}`, gen: -b.depth, kind: 'couple' });
    }
    let cursor = left + (b.width - b.childrenWidth) / 2;
    for (const g of b.groups) {
      const sx = g.u.spouse ? xs.get(g.u.spouse) : null;
      const ax = sx == null ? px : sx - Math.sign(sx - px) * (W + COUPLE) / 2;
      const ay = sx == null ? y + H / 2 : y;
      let c = cursor;
      for (const k of g.kids) {
        const kx = placeDesc(k, c, y + ROW);
        edges.push({ d: elbow(ax, ay, kx, y + ROW - H / 2, y + H / 2 + (ROW - H) / 2), gen: -k.depth, kind: 'down' });
        c += k.width + SIB;
      }
      cursor += g.width + 2 * SIB;
    }
    return px;
  };

  const desc = measureDesc(focus, 0);
  const focusX = (desc.width - desc.rowWidth) / 2 + desc.row.indexOf(focus) * (W + COUPLE) + W / 2;
  placeDesc(desc, -focusX, 0);

  // Ancestors pack Reingold–Tilford style: two parent subtrees are pushed apart
  // only as far as their facing per-row contours require.
  const layoutAnc = (id, gen) => {
    const parents = gen < ancDepth ? store.parents(id) : [];
    const kids = parents.map((p) => layoutAnc(p, gen + 1));
    const more = gen === ancDepth && store.parents(id).length > 0;
    if (kids.length === 1) kids[0].dx = 0;
    if (kids.length === 2) {
      const [f, m] = kids;
      let d = W + SIB;
      for (let i = 0; i < Math.min(f.contour.length, m.contour.length); i++) {
        d = Math.max(d, f.contour[i][1] - m.contour[i][0] + SIB);
      }
      f.dx = -d / 2;
      m.dx = d / 2;
    }
    const contour = [[-W / 2, W / 2]];
    for (let i = 0; i < Math.max(0, ...kids.map((k) => k.contour.length)); i++) {
      const spans = kids.filter((k) => k.contour[i]).map((k) => k.contour[i].map((v) => v + k.dx));
      contour.push([Math.min(...spans.map((r) => r[0])), Math.max(...spans.map((r) => r[1]))]);
    }
    return { id, gen, kids, more, contour };
  };
  const emitAnc = (a, x) => {
    const y = -a.gen * ROW;
    if (a.gen > 0) nodes.push({ key: key(a.id), id: a.id, x, y, gen: a.gen, role: 'anc', moreUp: a.more });
    for (const k of a.kids) {
      const kx = x + k.dx;
      edges.push({ d: elbow(x, y - H / 2, kx, y - ROW + H / 2, y - ROW / 2), gen: k.gen, kind: 'up' });
      emitAnc(k, kx);
    }
  };
  emitAnc(layoutAnc(focus, 0), 0);
  return { nodes, edges };
}
