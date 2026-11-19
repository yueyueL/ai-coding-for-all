// The field map's geometry (2026-10-26): where each area sits on /explore's
// map and how each authored connection is drawn, decided at build so the
// component computes nothing (no Math during render, the same HTML on the
// server and in the browser).
//
// Not a view (the leading '_' keeps plugins/explore-pages.js from loading it
// as one): outline.js and guides.js call it from their projections.
//
// Two layouts of the one graph:
//
//   wide     — the zones as up to three columns of stacked regions; an area's
//              connections to an area in another column are curves across the
//              gap, and to an area in its own column, arcs on the column's
//              side. Since 2026-11-11 only the guides' locator draws it.
//   compact  — /explore's stage (2026-11-11): two columns in the registry's
//              reading order with one gutter between them, where every line
//              is drawn. All of it is proportional (percentages of the map's
//              box), so the same map fills a tall pane, a short one, and the
//              thumbnail a chosen word's card shows. An area whose name takes
//              two lines in a column gets a taller tile (2026-11-12).
//
// The wide map is chosen, not drawn by hand: the zones' places and the areas'
// order inside each zone are the ones that make its connections shortest and
// cross least (a deterministic search over the registry order, so the same
// data always gives the same map). Zones keep their areas together; only the
// order changes. (A third, one-column "tall" layout went on 2026-11-12: no
// page drew it.) Horizontal positions are percentages of the map's width and
// vertical ones are pixels, so a narrower screen narrows the map without
// squashing its rows; paths are drawn in the layout's own units and stretched
// horizontally by the SVG (preserveAspectRatio none, non-scaling strokes).

const fs = require('node:fs');
const path = require('node:path');

/** Area names, read from the one place the site keeps them
 * (src/lib/landscapeFilter.ts TOPIC_LABELS), only to know which names wrap
 * onto a second line in a stage column; a key with no name counts as a long
 * one. */
function readLabels(siteDir = path.join(__dirname, '..', '..')) {
  try {
    const text = fs.readFileSync(path.join(siteDir, 'src', 'lib', 'landscapeFilter.ts'), 'utf8');
    const block = text.slice(text.indexOf('TOPIC_LABELS'), text.indexOf('};', text.indexOf('TOPIC_LABELS')));
    return Object.fromEntries([...block.matchAll(/'([a-z0-9-]+)':\s*'([^']+)'/g)].map((match) => [match[1], match[2]]));
  } catch {
    return {};
  }
}

const WIDE = {
  nodeW: 240, // a label's width: 240 px at 1440, where all but the three
  // longest names fit on one line
  gap: 60, // between columns
  margin: 28, // outside the outer columns, for their arcs
  top: 36, // a zone's label, above its first area
  step: 54, // area to area within a zone
  zoneGap: 34, // between two zones stacked in one column
  pad: 12, // a zone region's padding around its labels
  cols: 3,
};

// The stage's map, in its own units: a hundred across, and down as many as
// the taller column needs. An area whose name fits one line is 8.6 units
// tall and one whose name takes two is 13 (review 2026-11-12: one tile size
// for both left two-line names touching their borders at 1280x720), so at
// 1280x720 each holds its lines with about 6px above and below.
const COMPACT = {
  col: 45.5, // a column's width; the gutter between the two is the rest
  tile: 8.6,
  longTile: 13,
  // A column's room for a name in a 30rem pane (about 165px at 13px), in the
  // widths nameWidth() counts, and what the "begin here" mark beside a name
  // takes from it.
  room: 21.6,
  markRoom: 1.6,
  gap: 1.3, // between two areas of a zone
  label: 5.4, // a zone's name, above its first area
  zoneGap: 3.4, // between two zones of a column
  reach: 6.4, // how far into the gutter an arc within one column bulges
};

const round = (value) => Math.round(value * 10) / 10;
const pct = (value, of) => Math.round((value / of) * 10000) / 100;

function permutations(list) {
  if (list.length <= 1) return [list.slice()];
  const out = [];
  list.forEach((item, index) => {
    for (const rest of permutations([...list.slice(0, index), ...list.slice(index + 1)])) out.push([item, ...rest]);
  });
  return out;
}

// --- wide ------------------------------------------------------------------

/** Each zone's column and each area's place, for one arrangement. */
function wideLayout(order, inner, sides) {
  const cols = Math.min(WIDE.cols, order.length);
  const columns = Array.from({length: cols}, () => []);
  // Zones fill the columns in turn: slot i is column i % cols.
  order.forEach((zone, index) => columns[index % cols].push(zone));
  const nodes = {};
  const zones = [];
  const gaps = {};
  const width = WIDE.margin * 2 + cols * WIDE.nodeW + (cols - 1) * WIDE.gap;
  let height = 0;
  columns.forEach((stack, col) => {
    const cx = WIDE.margin + WIDE.nodeW / 2 + col * (WIDE.nodeW + WIDE.gap);
    let y = 0;
    for (const zone of stack) {
      const areas = inner[zone.key];
      const top = y;
      areas.forEach((key, index) => {
        nodes[key] = {cx, cy: top + WIDE.top + WIDE.step / 2 + index * WIDE.step, col, side: sides[col]};
      });
      const bottom = top + WIDE.top + areas.length * WIDE.step;
      zones.push({key: zone.key, col, x: cx - WIDE.nodeW / 2 - WIDE.pad, y: top, w: WIDE.nodeW + WIDE.pad * 2, h: bottom - top});
      y = bottom + WIDE.zoneGap;
      // The first gap in a column, between its first and second zone.
      if (stack.length > 1 && gaps[col] === undefined) gaps[col] = bottom + WIDE.zoneGap / 2;
    }
    height = Math.max(height, y - WIDE.zoneGap);
  });
  return {nodes, zones, width, height, cols, gaps};
}

/** One connection as a path in the layout's units. A connection between the
 * outer columns goes through the gap between the zones of the column it
 * crosses (`gaps[col]`, that gap's middle), never behind its labels. */
function widePath(a, b, gaps = {}) {
  const half = WIDE.nodeW / 2;
  if (a.col === b.col) {
    const s = a.side;
    const x = a.cx + s * half;
    const depth = Math.min(10 + 0.26 * Math.abs(b.cy - a.cy), WIDE.margin - 6) * 1.33;
    return {d: `M${round(x)} ${round(a.cy)}C${round(x + s * depth)} ${round(a.cy)} ${round(x + s * depth)} ${round(b.cy)} ${round(x)} ${round(b.cy)}`, pts: arcPoints(x, a.cy, b.cy, s * depth)};
  }
  const [l, r] = a.cx < b.cx ? [a, b] : [b, a];
  const x0 = l.cx + half;
  const x1 = r.cx - half;
  if (r.col - l.col > 1 && gaps[l.col + 1] !== undefined) {
    // Into the gap, along it, and out: two curves and a line.
    const y = gaps[l.col + 1];
    const g0 = l.cx + half + WIDE.gap - WIDE.pad - 6;
    const g1 = r.cx - half - WIDE.gap + WIDE.pad + 6;
    const m0 = (g0 - x0) / 2;
    const m1 = (x1 - g1) / 2;
    return {
      d: `M${round(x0)} ${round(l.cy)}C${round(x0 + m0)} ${round(l.cy)} ${round(g0 - m0)} ${round(y)} ${round(g0)} ${round(y)}L${round(g1)} ${round(y)}C${round(g1 + m1)} ${round(y)} ${round(x1 - m1)} ${round(r.cy)} ${round(x1)} ${round(r.cy)}`,
      pts: [...bezierPoints([x0, l.cy], [x0 + m0, l.cy], [g0 - m0, y], [g0, y]), ...bezierPoints([g1, y], [g1 + m1, y], [x1 - m1, r.cy], [x1, r.cy])],
    };
  }
  const mid = (x1 - x0) / 2;
  return {
    d: `M${round(x0)} ${round(l.cy)}C${round(x0 + mid)} ${round(l.cy)} ${round(x1 - mid)} ${round(r.cy)} ${round(x1)} ${round(r.cy)}`,
    pts: bezierPoints([x0, l.cy], [x0 + mid, l.cy], [x1 - mid, r.cy], [x1, r.cy]),
  };
}

function bezierPoints(p0, p1, p2, p3, n = 10) {
  const out = [];
  for (let i = 0; i <= n; i += 1) {
    const t = i / n;
    const u = 1 - t;
    out.push([
      u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
      u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
    ]);
  }
  return out;
}

function arcPoints(x, y0, y1, depth) {
  return bezierPoints([x, y0], [x + depth, y0], [x + depth, y1], [x, y1]);
}

function segmentsCross([a, b], [c, d]) {
  const cross = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  const d1 = cross(c, d, a);
  const d2 = cross(c, d, b);
  const d3 = cross(a, b, c);
  const d4 = cross(a, b, d);
  return d1 * d2 < 0 && d3 * d4 < 0;
}

function crossings(paths, edges) {
  let count = 0;
  for (let i = 0; i < paths.length; i += 1) {
    for (let j = i + 1; j < paths.length; j += 1) {
      const [e, f] = [edges[i], edges[j]];
      if (e.a === f.a || e.a === f.b || e.b === f.a || e.b === f.b) continue;
      const p = paths[i].pts;
      const q = paths[j].pts;
      outer: for (let s = 0; s < p.length - 1; s += 1) {
        for (let t = 0; t < q.length - 1; t += 1) {
          if (segmentsCross([p[s], p[s + 1]], [q[t], q[t + 1]])) {
            count += 1;
            break outer;
          }
        }
      }
    }
  }
  return count;
}

function wideCost(layout, edges) {
  let cost = 0;
  const paths = edges.map((edge) => {
    const a = layout.nodes[edge.a];
    const b = layout.nodes[edge.b];
    const span = Math.abs(a.col - b.col);
    if (span === 0) cost += 0.7 * Math.abs(a.cy - b.cy);
    else cost += Math.hypot(Math.abs(a.cx - b.cx) - WIDE.nodeW, a.cy - b.cy);
    // A curve that crosses a whole column passes behind its labels.
    if (span > 1) cost += 400 * (span - 1);
    return widePath(a, b, layout.gaps);
  });
  return cost + 60 * crossings(paths, edges) + 3 * layout.height;
}

// --- compact ---------------------------------------------------------------

/** A name's width in a lowercase letter's widths, near enough to tell a
 * name that fits one line from one that takes two (measured against the
 * system font at 13px semibold on 2026-11-12, within about 3%). */
const NARROW = new Set("iljtfr .,'-\u2011");
const BROAD = new Set('mwMW&');
const nameWidth = (text) => [...text].reduce((sum, char) => sum + (NARROW.has(char) ? 0.55 : BROAD.has(char) ? 1.45 : char !== char.toLowerCase() ? 1.2 : 1), 0);
/** An area's tile height: taller for a name that takes two lines. */
const longName = (key, labels, marked) => !labels[key] || nameWidth(labels[key]) > COMPACT.room - (marked.includes(key) ? COMPACT.markRoom : 0);
const tileOf = (key, labels, marked) => (longName(key, labels, marked) ? COMPACT.longTile : COMPACT.tile);
/** A zone's height: its name, its areas and the gaps between them. */
const compactZoneHeight = (areas, labels, marked) => COMPACT.label + areas.reduce((sum, key) => sum + tileOf(key, labels, marked), 0) + Math.max(0, areas.length - 1) * COMPACT.gap;

/**
 * Two columns in the registry's order (zone order is reading order): the
 * first column takes zones until the two are as level as they can be, the
 * second the rest. So the areas read, and are tabbed through, down the first
 * column and then the second, in the order every other page lists them.
 */
function compactLayout(zones, inner, labels, marked) {
  const heights = zones.map((zone) => compactZoneHeight(inner[zone.key], labels, marked));
  const stack = (list) => list.reduce((sum, height) => sum + height, 0) + Math.max(0, list.length - 1) * COMPACT.zoneGap;
  let split = zones.length;
  let best = Infinity;
  for (let at = 1; at <= zones.length; at += 1) {
    const tall = Math.max(stack(heights.slice(0, at)), stack(heights.slice(at)));
    if (tall < best - 1e-6) {
      best = tall;
      split = at;
    }
  }
  const nodes = {};
  const boxes = [];
  [zones.slice(0, split), zones.slice(split)].forEach((column, col) => {
    let y = 0;
    for (const zone of column) {
      const areas = inner[zone.key];
      boxes.push({key: zone.key, col, y, h: compactZoneHeight(areas, labels, marked), areas});
      let top = y + COMPACT.label;
      for (const key of areas) {
        const h = tileOf(key, labels, marked);
        nodes[key] = {col, top, h, cy: top + h / 2};
        top += h + COMPACT.gap;
      }
      y += compactZoneHeight(areas, labels, marked) + COMPACT.zoneGap;
    }
  });
  return {nodes, zones: boxes, height: best};
}

/** One connection in the gutter: across it between the columns, or an arc
 * that leaves a column's inner edge and comes back to it. */
function compactPath(a, b) {
  const inner = (col) => (col === 0 ? COMPACT.col : 100 - COMPACT.col);
  if (a.col !== b.col) {
    const [l, r] = a.col === 0 ? [a, b] : [b, a];
    return `M${inner(0)} ${round(l.cy)}C50 ${round(l.cy)} 50 ${round(r.cy)} ${inner(1)} ${round(r.cy)}`;
  }
  const [top, bottom] = a.cy < b.cy ? [a, b] : [b, a];
  const x = inner(a.col);
  const side = a.col === 0 ? 1 : -1;
  // A cubic reaches three quarters of its control points' depth.
  const depth = round(Math.min(2 + 0.11 * (bottom.cy - top.cy), COMPACT.reach) * (4 / 3));
  return `M${x} ${round(top.cy)}C${round(x + side * depth)} ${round(top.cy)} ${round(x + side * depth)} ${round(bottom.cy)} ${x} ${round(bottom.cy)}`;
}

// --- search ------------------------------------------------------------------

/** The arrangement with the lowest cost. Each zone keeps its areas in the
 * registry's order (data/explore/registry.json: "topic order inside a zone
 * is the order the zone lists them"), so the map reads the way every other
 * page lists a zone. The zones' places (6! = 720) and the middle column's
 * arc side (2) are tried exhaustively, with one editorial constraint: the
 * registry's first zone (Build with AI, where most of the page's ways in
 * begin and the area with the most connections sits) is in the top row.
 * Ties keep the earlier arrangement. */
function search(zones, costOf, {sides = false, cols = WIDE.cols} = {}) {
  const inner = Object.fromEntries(zones.map((zone) => [zone.key, zone.areas.slice()]));
  const all = zones.length <= 7 ? permutations(zones) : [zones.slice()];
  const orders = all.filter((order) => order.indexOf(zones[0]) < cols);
  const sideOptions = sides ? [[-1, -1, 1], [-1, 1, 1]] : [[-1, -1, 1]];
  let best = {cost: Infinity, order: zones.slice(), side: sideOptions[0]};
  for (const order of orders) {
    for (const side of sideOptions) {
      const cost = costOf(order, inner, side);
      if (cost < best.cost - 1e-6) best = {cost, order, side};
    }
  }
  return {order: best.order, inner, side: best.side};
}

/**
 * The map, for the zones (each {key, label, areas, hue}) and the connections
 * (each {a, b}), both in the outline's own order.
 *
 * Returns {wide, compact}: each {height, zones: [{key, ...box}], nodes,
 * edges: [{a, b, d}], viewBox}, every number ready to print. `order` lists the areas in the wide map's reading order (column by
 * column, top to bottom), the order its labels are read and tabbed in.
 */
const memo = new Map();

function fieldGeometry(zones, connections, labels = readLabels(), marked = []) {
  const key = JSON.stringify([zones.map((zone) => [zone.key, zone.areas]), connections.map(({a, b}) => [a, b]), labels, marked]);
  if (!memo.has(key)) memo.set(key, computeGeometry(zones, connections, labels, marked));
  return memo.get(key);
}

function computeGeometry(zones, connections, labels, marked) {
  const edges = connections.map(({a, b}) => ({a, b}));
  if (zones.length === 0) return null;

  const wideBest = search(zones, (order, inner, side) => wideCost(wideLayout(order, inner, side), edges), {sides: true});
  const wl = wideLayout(wideBest.order, wideBest.inner, wideBest.side);
  // Zones are listed (and so read, and tabbed through) in the registry's
  // order, wherever the search placed them: "zone order is reading order".
  const boxes = zones.map((zone) => wl.zones.find((box) => box.key === zone.key));
  const wide = {
    width: wl.width,
    height: Math.round(wl.height),
    viewBox: `0 0 ${wl.width} ${Math.round(wl.height)}`,
    zones: boxes.map((zone) => ({key: zone.key, areas: [...wideBest.inner[zone.key]], left: pct(zone.x, wl.width), width: pct(zone.w, wl.width), top: Math.round(zone.y), height: Math.round(zone.h)})),
    nodes: Object.fromEntries(
      Object.entries(wl.nodes).map(([key, node]) => [key, {left: pct(node.cx - WIDE.nodeW / 2, wl.width), width: pct(WIDE.nodeW, wl.width), top: Math.round(node.cy)}]),
    ),
    edges: edges.map((edge) => ({...edge, d: widePath(wl.nodes[edge.a], wl.nodes[edge.b], wl.gaps).d})),
    order: boxes.flatMap((zone) => wideBest.inner[zone.key]),
    // The same map in its own units, for a drawing of it at any size (a
    // guide's locator): each area's label as [left, centre, width], each
    // zone's box as [left, top, width, height].
    units: {
      nodes: Object.fromEntries(Object.entries(wl.nodes).map(([key, node]) => [key, [round(node.cx - WIDE.nodeW / 2), round(node.cy), WIDE.nodeW]])),
      zones: Object.fromEntries(wl.zones.map((zone) => [zone.key, [round(zone.x), round(zone.y), round(zone.w), round(zone.h)]])),
    },
  };

  // The stage's map: every number a percentage of the map's own box, so CSS
  // sizes the box and the areas, their names and the lines follow.
  const cl = compactLayout(zones, wideBest.inner, labels, marked);
  const share = (value) => pct(value, cl.height);
  const compact = {
    height: round(cl.height),
    viewBox: `0 0 100 ${round(cl.height)}`,
    // A column's width and a one-line tile's height, as shares of the map's
    // box (each area carries its own height, `h`).
    colWidth: COMPACT.col,
    tile: share(COMPACT.tile),
    // Each zone's areas in their reading order, so the page renders them as
    // they come.
    zones: cl.zones.map((zone) => ({key: zone.key, col: zone.col, top: share(zone.y), height: share(zone.h), areas: [...zone.areas]})),
    nodes: Object.fromEntries(Object.entries(cl.nodes).map(([key, node]) => [key, {col: node.col, top: share(node.top), h: share(node.h)}])),
    edges: edges.map((edge) => ({...edge, d: compactPath(cl.nodes[edge.a], cl.nodes[edge.b])})),
    order: zones.flatMap((zone) => wideBest.inner[zone.key]),
  };
  return {wide, compact};
}

/**
 * A guide's locator: the wide map drawn small, with this area and its lines
 * marked. Only the drawing's numbers (no names: the guide's header names the
 * area and its zone), from the same geometry the landing draws.
 *
 * @param model  buildExploreModel(); zones from the registry, connections
 *               from the areaChapters section (both as the landing reads them)
 */
function locatorOf(model, topic, zoneHues = 6) {
  const zones = model.zones.map((zone) => ({key: zone.key, label: zone.label, areas: [...zone.topics]}));
  const pairs = Object.values(model.sections?.areaChapters?.connections ?? {}).map(({a, b}) => ({a, b}));
  if (zones.length === 0 || pairs.length === 0) return null;
  // The landing's edge order (zone order) so the search sees the same input.
  const place = new Map(zones.flatMap((zone) => zone.areas).map((key, index) => [key, index]));
  const ordered = pairs
    .map((pair) => (place.get(pair.a) <= place.get(pair.b) ? pair : {a: pair.b, b: pair.a}))
    .sort((x, y) => place.get(x.a) - place.get(y.a) || place.get(x.b) - place.get(y.b));
  const geometry = fieldGeometry(zones, ordered);
  if (!geometry) return null;
  const hue = Object.fromEntries(zones.map((zone, index) => [zone.key, index % zoneHues]));
  const near = ordered.flatMap((pair) => (pair.a === topic ? [pair.b] : pair.b === topic ? [pair.a] : []));
  return {
    viewBox: geometry.wide.viewBox,
    zones: Object.entries(geometry.wide.units.zones).map(([key, box]) => ({key, hue: hue[key], box})),
    nodes: Object.entries(geometry.wide.units.nodes).map(([key, box]) => ({key, box, role: key === topic ? 'self' : near.includes(key) ? 'near' : null})),
    edges: geometry.wide.edges.map((edge) => ({d: edge.d, lit: edge.a === topic || edge.b === topic})),
    near: near.length,
  };
}

module.exports = {fieldGeometry, locatorOf, readLabels, longName, WIDE, COMPACT};
