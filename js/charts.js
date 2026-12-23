// Crisp zero-dependency SVG chart renderer for Daily (1st run) & Per-Day graphs.

(() => {
  "use strict";
  window.MBA = window.MBA || {};

const NS = "http://www.w3.org/2000/svg";

function el(tag, attrs = {}) {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, String(v));
  }
  return node;
}

function niceBounds(values, { minFloor = 0, fixedMax = null, padRatio = 0.14 } = {}) {
  if (!values.length) return { min: 0, max: fixedMax ?? 10 };
  let min = Math.min(...values);
  let max = Math.max(...values);

  if (fixedMax !== null) {
    return { min: Math.min(minFloor, min), max: fixedMax };
  }

  if (min === max) {
    const bump = Math.max(1, Math.abs(min) * 0.2);
    return { min: Math.max(minFloor, min - bump), max: max + bump };
  }

  const pad = (max - min) * padRatio;
  min = Math.max(minFloor, min - pad);
  max = max + pad;
  return { min, max };
}

function shortDate(dateKey) {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

function renderLineChart(container, tooltipEl, config) {
  const {
    labels = [],
    series = [],
    unit = "",
    fixedMax = null,
    minFloor = 0,
    lowerIsBetter = false,
    formatValue = (v) => `${Math.round(v)}${unit}`,
    emptyText = "Complete a run to plot your first data point.",
  } = config;

  container.innerHTML = "";
  const allValues = series
    .flatMap((s) => s.values)
    .filter((v) => v !== null && v !== undefined && Number.isFinite(v));

  if (!labels.length || !allValues.length) {
    const empty = document.createElement("div");
    empty.className = "chart-empty";
    empty.textContent = emptyText;
    container.appendChild(empty);
    return;
  }

  const W = 640;
  const H = 250;
  const pad = { top: 20, right: 20, bottom: 34, left: 48 };
  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;

  const { min, max } = niceBounds(allValues, { minFloor, fixedMax });
  const span = Math.max(1e-6, max - min);

  const xAt = (i) =>
    labels.length === 1 ? pad.left + plotW / 2 : pad.left + (i / (labels.length - 1)) * plotW;
  const yAt = (v) => pad.top + (1 - (v - min) / span) * plotH;

  const svg = el("svg", {
    viewBox: `0 0 ${W} ${H}`,
    class: "chart-svg",
    role: "img",
    "aria-label": config.ariaLabel || "Performance chart",
  });

  // Horizontal grid lines + Y labels (4 steps)
  const ticks = 4;
  for (let i = 0; i <= ticks; i++) {
    const frac = i / ticks;
    const val = min + frac * span;
    const y = pad.top + (1 - frac) * plotH;
    svg.appendChild(
      el("line", {
        x1: pad.left,
        x2: W - pad.right,
        y1: y,
        y2: y,
        class: "chart-grid-line",
      })
    );
    const label = el("text", {
      x: pad.left - 8,
      y: y + 4,
      "text-anchor": "end",
      class: "chart-axis-text",
    });
    label.textContent = formatValue(val);
    svg.appendChild(label);
  }

  // X-axis labels (avoid overcrowding)
  const maxXLabels = Math.min(labels.length, 7);
  const step = Math.max(1, Math.ceil((labels.length - 1) / Math.max(1, maxXLabels - 1)));
  for (let i = 0; i < labels.length; i++) {
    const isEdge = i === 0 || i === labels.length - 1;
    if (!isEdge && i % step !== 0) continue;
    const xLabel = el("text", {
      x: xAt(i),
      y: H - 10,
      "text-anchor": "middle",
      class: "chart-axis-text",
    });
    xLabel.textContent = labels[i].short || labels[i];
    svg.appendChild(xLabel);
  }

  // Render each series area (only for single-series charts) & polyline
  series.forEach((s) => {
    const pts = s.values
      .map((v, i) => (v !== null && v !== undefined && Number.isFinite(v) ? { x: xAt(i), y: yAt(v), v, i } : null))
      .filter(Boolean);

    if (!pts.length) return;

    if (series.length === 1 && pts.length > 1) {
      const areaD = [
        `M ${pts[0].x} ${pad.top + plotH}`,
        ...pts.map((p) => `L ${p.x} ${p.y}`),
        `L ${pts[pts.length - 1].x} ${pad.top + plotH}`,
        "Z",
      ].join(" ");
      svg.appendChild(
        el("path", {
          d: areaD,
          fill: s.color,
          opacity: "0.10",
        })
      );
    }

    if (pts.length > 1) {
      const lineD = pts.map((p, idx) => `${idx === 0 ? "M" : "L"} ${p.x} ${p.y}`).join(" ");
      svg.appendChild(
        el("path", {
          d: lineD,
          fill: "none",
          stroke: s.color,
          "stroke-width": s.width || 2.5,
          "stroke-linecap": "round",
          "stroke-linejoin": "round",
        })
      );
    }

    pts.forEach((p) => {
      svg.appendChild(
        el("circle", {
          cx: p.x,
          cy: p.y,
          r: pts.length === 1 ? 5.5 : 4,
          fill: "#ffffff",
          stroke: s.color,
          "stroke-width": 2.4,
        })
      );
    });
  });

  // Hover indicator line & invisible hit columns
  const hoverLine = el("line", {
    x1: pad.left,
    x2: pad.left,
    y1: pad.top,
    y2: pad.top + plotH,
    class: "chart-hover-line",
    visibility: "hidden",
  });
  svg.appendChild(hoverLine);

  const colW = labels.length === 1 ? plotW : plotW / (labels.length - 1);
  labels.forEach((lbl, i) => {
    const cx = xAt(i);
    const rectX = Math.max(pad.left, cx - colW / 2);
    const rectW = Math.min(colW, W - pad.right - rectX);
    const hit = el("rect", {
      x: rectX,
      y: pad.top,
      width: Math.max(12, rectW),
      height: plotH,
      fill: "transparent",
      class: "chart-hit-area",
    });

    const showTip = () => {
      hoverLine.setAttribute("x1", String(cx));
      hoverLine.setAttribute("x2", String(cx));
      hoverLine.setAttribute("visibility", "visible");

      const rowsHtml = series
        .map((s) => {
          const v = s.values[i];
          const text = v !== null && v !== undefined && Number.isFinite(v) ? formatValue(v) : "—";
          return `<div class="tip-row"><span class="tip-dot" style="background:${s.color}"></span><span>${s.name}</span><strong>${text}</strong></div>`;
        })
        .join("");

      tooltipEl.innerHTML = `<div class="tip-title">${lbl.full || lbl.short || lbl}</div>${rowsHtml}`;
      tooltipEl.hidden = false;

      const xPct = (cx / W) * 100;
      tooltipEl.style.left = `${Math.min(82, Math.max(18, xPct))}%`;
    };

    hit.addEventListener("pointerenter", showTip);
    hit.addEventListener("pointerdown", showTip);
    svg.appendChild(hit);
  });

  svg.addEventListener("pointerleave", () => {
    hoverLine.setAttribute("visibility", "hidden");
    tooltipEl.hidden = true;
  });

  container.appendChild(svg);

  // Subtle legend for multi-series
  if (series.length > 1) {
    const legend = document.createElement("div");
    legend.className = "chart-legend";
    legend.innerHTML = series
      .map(
        (s) =>
          `<span class="legend-item"><span class="tip-dot" style="background:${s.color}"></span>${s.name}</span>`
      )
      .join("");
    container.appendChild(legend);
  }

  // Return quick stats for KPI strip
  const primaryVals = (series[0]?.values || []).filter((v) => v !== null && Number.isFinite(v));
  const latest = primaryVals.length ? primaryVals[primaryVals.length - 1] : null;
  const best = primaryVals.length
    ? lowerIsBetter
      ? Math.min(...primaryVals)
      : Math.max(...primaryVals)
    : null;
  const avg = primaryVals.length
    ? primaryVals.reduce((acc, v) => acc + v, 0) / primaryVals.length
    : null;

  return { latest, best, avg, count: labels.length };
}

function buildLabels(rows, scope) {
  if (scope === "daily") {
    return rows.map((r) => ({
      short: shortDate(r.date_key),
      full: `${shortDate(r.date_key)} · 1st run`,
    }));
  }
  return rows.map((r) => {
    const t = new Date(r.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    return {
      short: `#${r.run_number}`,
      full: `Run #${r.run_number} · ${t}`,
    };
  });
}

  window.MBA.charts = { renderLineChart, buildLabels };
})();
