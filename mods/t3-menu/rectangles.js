export function restLayouts(remaining) {
  if (remaining < 1) return [];
  const layouts = remaining === 1 ? ["equal"] : ["equal", "rows"];
  for (let i = 2; i <= 6 && i < remaining; i++) layouts.push("cols" + i, "rows" + i);
  return layouts;
}

export function customModes(count) {
  const modes = [];
  for (let lead = 1; lead <= 2 && lead < count; lead++) {
    const layouts = restLayouts(count - lead);
    for (const direction of ["left", "right", "up", "down"]) {
      for (let pct = 25; pct <= 75; pct += 5) {
        for (const layout of layouts) modes.push(`mix-${lead}-${direction}-${pct}-${layout}`);
      }
    }
  }
  return modes;
}

// Match rectangle.py's layout in unit coordinates, indexed by the original pane order.
export function rectangles(mode, count, clicked = 0, aspect = 16 / 9) {
  const result = [];
  const ids = Array.from({length: count}, (_, i) => i);
  const full = {x: 0, y: 0, w: 1, h: 1};

  function slice({x, y, w, h}, across, start, span) {
    return across ? {x: x + w * start, y, w: w * span, h} : {x, y: y + h * start, w, h: h * span};
  }

  function bands(panes, box, n, columns) {
    const base = Math.floor(panes.length / n), extra = panes.length % n;
    let at = 0;
    for (let i = 0; i < n; i++) {
      const strip = slice(box, columns, i / n, 1 / n);
      const cells = base + Number(i < extra);
      for (let j = 0; j < cells; j++) result[panes[at++]] = slice(strip, !columns, j / cells, 1 / cells);
    }
  }

  function grid(panes, box, ratio) {
    const n = panes.length, columns = ratio < 1;
    const ideal = Math.sqrt(n * (columns ? ratio / 1.6 : 1.6 / ratio));
    // Python rounds exact ties to the even integer.
    const rounded = ideal % 2 === 0.5 ? Math.floor(ideal) : Math.round(ideal);
    const groups = Math.min(Math.floor(n / 2), Math.max(n >= 5 ? 2 : 1, rounded));
    bands(panes, box, Math.max(1, groups), columns);
  }

  function fixed(panes, box, layout) {
    if (layout === "equal" || layout === "rows") bands(panes, box, 1, layout === "rows");
    else bands(panes, box, Number(layout.slice(-1)), layout.startsWith("cols"));
  }

  const [kind, side, edge, pct, layout] = mode.split("-");
  const others = ids.filter(i => i !== clicked);
  if (mode === "grid") grid(ids, full, aspect);
  else if (mode === "equal" || mode === "rows" || /^(cols|rows)[2-6]$/.test(mode)) fixed(ids, full, mode);
  else if (kind === "center") {
    const across = mode === "center", mid = Math.ceil(others.length / 2), ratio = across ? aspect / 4 : aspect * 4;
    result[clicked] = slice(full, across, 0.25, 0.5);
    grid(others.slice(0, mid), slice(full, across, 0, 0.25), ratio);
    grid(others.slice(mid), slice(full, across, 0.75, 0.25), ratio);
  } else if (kind === "corner") {
    const x = mode.endsWith("-right") ? 0.5 : 0, y = side === "down" ? 0.5 : 0;
    result[clicked] = {x, y, w: 0.5, h: 0.5};
    const near = others.splice(0, Math.floor(count / 3));
    grid(near, {x: 0.5 - x, y, w: 0.5, h: 0.5}, aspect);
    const far = {x: 0, y: 0.5 - y, w: 1, h: 0.5};
    if (others.length === 1) result[others[0]] = far;
    else {
      const mid = Math.ceil(others.length / 2);
      grid(others.slice(0, mid), slice(far, true, 0, 0.5), aspect);
      grid(others.slice(mid), slice(far, true, 0.5, 0.5), aspect);
    }
  } else {
    const direction = kind === "mix" ? edge : side ?? kind;
    const across = direction !== "up" && direction !== "down";
    const reverse = direction === "right" || direction === "down";
    const share = kind === "mix" ? (100 - Number(pct)) / 100 : ({main: 1/3, duo: 1/3, third: 2/3, sixty: 0.4})[kind] ?? 0.5;
    const lead = slice(full, across, reverse ? share : 0, 1 - share);
    if (kind === "duo" || (kind === "mix" && side === "2")) {
      const next = others.splice(clicked % others.length, 1)[0];
      result[clicked] = slice(lead, !across, 0, 0.5);
      result[next] = slice(lead, !across, 0.5, 0.5);
    } else result[clicked] = lead;
    const rest = slice(full, across, reverse ? 0 : 1 - share, share);
    if (kind === "mix") fixed(others, rest, layout);
    else grid(others, rest, across ? aspect * share : aspect / share);
  }
  return result;
}
