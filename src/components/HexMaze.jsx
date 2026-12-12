import React, { useEffect, useMemo, useRef, useState } from "react";

const SQRT3 = Math.sqrt(3);
const HEX_W = 25;
const HEX_SIZE = HEX_W / SQRT3;
const TOP_BAR_HEIGHT = 60;

const DIRECTIONS = [
  [1, 0],
  [1, -1],
  [0, -1],
  [-1, 0],
  [-1, 1],
  [0, 1],
];

const PORTAL_ORANGE = "#f59e0b";
const PORTAL_ORANGE_STROKE = "#b45309";
const PORTAL_BLUE = "#3b82f6";
const PORTAL_BLUE_STROKE = "#1d4ed8";

function key(q, r) {
  return `${q},${r}`;
}

function axialDistance(a, b) {
  const dq = a.q - b.q;
  const dr = a.r - b.r;
  const ds = (-a.q - a.r) - (-b.q - b.r);
  return (Math.abs(dq) + Math.abs(dr) + Math.abs(ds)) / 2;
}

function portalAwareDistance(cell, target, portalOrange, portalBlue) {
  const direct = axialDistance(cell, target);

  if (!portalOrange || !portalBlue) return direct;

  const orangeToTarget = axialDistance(portalBlue, target);
  const blueToTarget = axialDistance(portalOrange, target);

  const viaOrange = axialDistance(cell, portalOrange) + 1 + orangeToTarget;
  const viaBlue = axialDistance(cell, portalBlue) + 1 + blueToTarget;

  return Math.min(direct, viaOrange, viaBlue);
}

function getHexPoints(cx, cy, size) {
  return Array.from({ length: 6 }, (_, i) => {
    const angleDeg = 90 - i * 60;
    const angleRad = (angleDeg * Math.PI) / 180;
    const x = cx + size * Math.cos(angleRad);
    const y = cy - size * Math.sin(angleRad);
    return `${x},${y}`;
  }).join(" ");
}

function isCompleteHex(cell, width, height, size) {
  const halfW = (Math.sqrt(3) / 2) * size;
  return (
    cell.x - halfW >= 0 &&
    cell.x + halfW <= width+2 &&
    cell.y - size >= 0 &&
    cell.y + size <= height+2
  );
}

function createBoard(width, height, size) {
  const hexW = Math.sqrt(3) * size;
  const rowStep = 1.5 * size;
  const originX = hexW / 2;
  const originY = size;

  const board = [];
  const map = new Map();

  const rStart = Math.floor((-hexW - originY) / rowStep) - 1;
  const rEnd = Math.ceil((height + hexW - originY) / rowStep) + 1;

  for (let r = rStart; r <= rEnd; r++) {
    const qStart = Math.floor((-hexW - originX) / hexW - r / 2) - 1;
    const qEnd = Math.ceil((width + hexW - originX) / hexW - r / 2) + 1;

    for (let q = qStart; q <= qEnd; q++) {
      const x = originX + hexW * (q + r / 2);
      const y = originY + rowStep * r;
      const cell = { q, r, x, y };

      if (!isCompleteHex(cell, width, height, size)) continue;

      const fullCell = { ...cell, type: "empty" };
      board.push(fullCell);
      map.set(key(q, r), fullCell);
    }
  }

  return { board, map };
}

function pickRandomCell(board, excluded = new Set()) {
  const available = board.filter((cell) => !excluded.has(key(cell.q, cell.r)));
  if (!available.length) return null;
  return available[Math.floor(Math.random() * available.length)];
}

function buildLocalMap(board, walls, start, end, portalOrange, portalBlue) {
  const map = new Map();

  board.forEach((cell) => {
    const id = key(cell.q, cell.r);
    map.set(id, {
      ...cell,
      type: walls.has(id) ? "wall" : "empty",
    });
  });

  if (start) {
    const id = key(start.q, start.r);
    const cell = map.get(id);
    if (cell) map.set(id, { ...cell, type: "start" });
  }

  if (end) {
    const id = key(end.q, end.r);
    const cell = map.get(id);
    if (cell) map.set(id, { ...cell, type: "end" });
  }

  if (portalOrange) {
    const id = key(portalOrange.q, portalOrange.r);
    const cell = map.get(id);
    if (cell) map.set(id, { ...cell, type: "portal-orange" });
  }

  if (portalBlue) {
    const id = key(portalBlue.q, portalBlue.r);
    const cell = map.get(id);
    if (cell) map.set(id, { ...cell, type: "portal-blue" });
  }

  return map;
}

function getPortalLinks(portalOrange, portalBlue) {
  return {
    orangeKey: portalOrange ? key(portalOrange.q, portalOrange.r) : null,
    blueKey: portalBlue ? key(portalBlue.q, portalBlue.r) : null,
  };
}

function getPortalCells(map, portalLinks) {
  return {
    orange: portalLinks.orangeKey ? map.get(portalLinks.orangeKey) || null : null,
    blue: portalLinks.blueKey ? map.get(portalLinks.blueKey) || null : null,
  };
}

function getNeighbors(cell, map, portalLinks) {
  const neighbors = [];
  const currentKey = key(cell.q, cell.r);

  for (const [dq, dr] of DIRECTIONS) {
    const next = map.get(key(cell.q + dq, cell.r + dr));
    if (!next) continue;
    if (next.type === "wall") continue;
    neighbors.push(next);
  }

  if (portalLinks.orangeKey && portalLinks.blueKey) {
    if (currentKey === portalLinks.orangeKey) {
      const blue = map.get(portalLinks.blueKey);
      if (blue && blue.type !== "wall") neighbors.push(blue);
    } else if (currentKey === portalLinks.blueKey) {
      const orange = map.get(portalLinks.orangeKey);
      if (orange && orange.type !== "wall") neighbors.push(orange);
    }
  }

  return neighbors;
}

function reconstructPath(prev, startKey, endKey, map) {
  if (startKey === endKey) {
    const single = map.get(startKey);
    return single ? [single] : [];
  }

  if (!prev.has(endKey)) return [];

  const path = [];
  let currentKey = endKey;

  while (currentKey) {
    const cell = map.get(currentKey);
    if (!cell) break;
    path.push(cell);
    if (currentKey === startKey) break;
    currentKey = prev.get(currentKey);
  }

  return path.reverse();
}

function reconstructBidirectionalPath(meetKey, prevFromStart, prevFromEnd, map) {
  const pathFromStart = [];
  let currentKey = meetKey;

  while (currentKey) {
    const cell = map.get(currentKey);
    if (!cell) break;
    pathFromStart.push(cell);
    currentKey = prevFromStart.get(currentKey);
  }
  pathFromStart.reverse();

  const pathFromEnd = [];
  currentKey = prevFromEnd.get(meetKey);
  while (currentKey) {
    const cell = map.get(currentKey);
    if (!cell) break;
    pathFromEnd.push(cell);
    currentKey = prevFromEnd.get(currentKey);
  }

  return [...pathFromStart, ...pathFromEnd];
}

function bfsSearch(map, start, end, portalLinks) {
  const startKey = key(start.q, start.r);
  const endKey = key(end.q, end.r);
  const queue = [start];
  const visited = new Set([startKey]);
  const prev = new Map();
  const visitOrder = [];

  while (queue.length) {
    const current = queue.shift();
    const currentKey = key(current.q, current.r);
    visitOrder.push(current);

    if (currentKey === endKey) break;

    for (const next of getNeighbors(current, map, portalLinks)) {
      const nextKey = key(next.q, next.r);
      if (visited.has(nextKey)) continue;
      visited.add(nextKey);
      prev.set(nextKey, currentKey);
      queue.push(next);
    }
  }

  return {
    visitOrder,
    path: reconstructPath(prev, startKey, endKey, map),
  };
}

function dfsSearch(map, start, end, portalLinks) {
  const startKey = key(start.q, start.r);
  const endKey = key(end.q, end.r);
  const stack = [{ cell: start, pathKeys: [startKey] }];
  const visited = new Set();
  const visitOrder = [];

  while (stack.length) {
    const { cell: current, pathKeys } = stack.pop();
    const currentKey = key(current.q, current.r);
    if (visited.has(currentKey)) continue;

    visited.add(currentKey);
    visitOrder.push(current);

    if (currentKey === endKey) {
      const path = pathKeys.map((k) => map.get(k)).filter(Boolean);
      return { visitOrder, path };
    }

    const neighbors = getNeighbors(current, map, portalLinks).slice().reverse();
    for (const next of neighbors) {
      const nextKey = key(next.q, next.r);
      if (visited.has(nextKey)) continue;
      stack.push({
        cell: next,
        pathKeys: [...pathKeys, nextKey],
      });
    }
  }

  return {
    visitOrder,
    path: [],
  };
}

function dijkstraSearch(map, start, end, portalLinks) {
  const startKey = key(start.q, start.r);
  const endKey = key(end.q, end.r);
  const dist = new Map([[startKey, 0]]);
  const prev = new Map();
  const open = [start];
  const settled = new Set();
  const visitOrder = [];

  while (open.length) {
    let bestIndex = 0;
    let bestDist = Infinity;

    for (let i = 0; i < open.length; i++) {
      const candidateKey = key(open[i].q, open[i].r);
      const candidateDist = dist.get(candidateKey) ?? Infinity;
      if (candidateDist < bestDist) {
        bestDist = candidateDist;
        bestIndex = i;
      }
    }

    const current = open.splice(bestIndex, 1)[0];
    const currentKey = key(current.q, current.r);
    if (settled.has(currentKey)) continue;

    settled.add(currentKey);
    visitOrder.push(current);

    if (currentKey === endKey) break;

    for (const next of getNeighbors(current, map, portalLinks)) {
      const nextKey = key(next.q, next.r);
      const tentative = (dist.get(currentKey) ?? Infinity) + 1;
      if (tentative < (dist.get(nextKey) ?? Infinity)) {
        dist.set(nextKey, tentative);
        prev.set(nextKey, currentKey);
        open.push(next);
      }
    }
  }

  return {
    visitOrder,
    path: reconstructPath(prev, startKey, endKey, map),
  };
}

function aStarSearch(map, start, end, portalLinks) {
  const startKey = key(start.q, start.r);
  const endKey = key(end.q, end.r);
  const { orange, blue } = getPortalCells(map, portalLinks);
  const gScore = new Map([[startKey, 0]]);
  const fScore = new Map([[startKey, portalAwareDistance(start, end, orange, blue)]]);
  const prev = new Map();
  const open = [start];
  const closed = new Set();
  const visitOrder = [];

  while (open.length) {
    let bestIndex = 0;
    let bestScore = Infinity;

    for (let i = 0; i < open.length; i++) {
      const candidateKey = key(open[i].q, open[i].r);
      const candidateScore = fScore.get(candidateKey) ?? Infinity;
      if (candidateScore < bestScore) {
        bestScore = candidateScore;
        bestIndex = i;
      }
    }

    const current = open.splice(bestIndex, 1)[0];
    const currentKey = key(current.q, current.r);
    if (closed.has(currentKey)) continue;

    closed.add(currentKey);
    visitOrder.push(current);

    if (currentKey === endKey) break;

    for (const next of getNeighbors(current, map, portalLinks)) {
      const nextKey = key(next.q, next.r);
      if (closed.has(nextKey)) continue;

      const tentativeG = (gScore.get(currentKey) ?? Infinity) + 1;
      if (tentativeG < (gScore.get(nextKey) ?? Infinity)) {
        prev.set(nextKey, currentKey);
        gScore.set(nextKey, tentativeG);
        fScore.set(nextKey, tentativeG + portalAwareDistance(next, end, orange, blue));
        open.push(next);
      }
    }
  }

  return {
    visitOrder,
    path: reconstructPath(prev, startKey, endKey, map),
  };
}

function greedyBestFirstSearch(map, start, end, portalLinks) {
  const startKey = key(start.q, start.r);
  const endKey = key(end.q, end.r);
  const { orange, blue } = getPortalCells(map, portalLinks);
  const open = [start];
  const visited = new Set();
  const prev = new Map();
  const visitOrder = [];
  const score = (cell) => portalAwareDistance(cell, end, orange, blue);

  while (open.length) {
    let bestIndex = 0;
    let bestScore = Infinity;

    for (let i = 0; i < open.length; i++) {
      const candidateScore = score(open[i]);
      if (candidateScore < bestScore) {
        bestScore = candidateScore;
        bestIndex = i;
      }
    }

    const current = open.splice(bestIndex, 1)[0];
    const currentKey = key(current.q, current.r);
    if (visited.has(currentKey)) continue;

    visited.add(currentKey);
    visitOrder.push(current);

    if (currentKey === endKey) break;

    for (const next of getNeighbors(current, map, portalLinks)) {
      const nextKey = key(next.q, next.r);
      if (visited.has(nextKey)) continue;
      if (!prev.has(nextKey)) prev.set(nextKey, currentKey);
      open.push(next);
    }
  }

  return {
    visitOrder,
    path: reconstructPath(prev, startKey, endKey, map),
  };
}

function swarmSearch(map, start, end, portalLinks) {
  const startKey = key(start.q, start.r);
  const endKey = key(end.q, end.r);
  const { orange, blue } = getPortalCells(map, portalLinks);
  const beamWidth = 7;
  let frontier = [start];
  const visited = new Set([startKey]);
  const prev = new Map();
  const visitOrder = [];

  while (frontier.length) {
    frontier.sort((a, b) => portalAwareDistance(a, end, orange, blue) - portalAwareDistance(b, end, orange, blue));
    frontier.sort((a, b) => axialDistance(a, end) - axialDistance(b, end));
    const currentWave = frontier.slice(0, beamWidth);
    frontier = [];

    for (const current of currentWave) {
      const currentKey = key(current.q, current.r);
      visitOrder.push(current);

      if (currentKey === endKey) {
        return {
          visitOrder,
          path: reconstructPath(prev, startKey, endKey, map),
        };
      }

      const nextCandidates = getNeighbors(current, map, portalLinks);
      for (const next of nextCandidates) {
        const nextKey = key(next.q, next.r);
        if (visited.has(nextKey)) continue;
        visited.add(nextKey);
        if (!prev.has(nextKey)) prev.set(nextKey, currentKey);
        frontier.push(next);
      }
    }
  }

  return {
    visitOrder,
    path: reconstructPath(prev, startKey, endKey, map),
  };
}

function convergentSwarmSearch(map, start, end, portalLinks) {
  const startKey = key(start.q, start.r);
  const endKey = key(end.q, end.r);
  const { orange, blue } = getPortalCells(map, portalLinks);
  const beamWidth = 5;
  let frontierStart = [start];
  let frontierEnd = [end];
  const visitedStart = new Set([startKey]);
  const visitedEnd = new Set([endKey]);
  const prevStart = new Map();
  const prevEnd = new Map();
  const visitOrder = [];

  while (frontierStart.length && frontierEnd.length) {
    frontierStart.sort((a, b) => portalAwareDistance(a, end, orange, blue) - portalAwareDistance(b, end, orange, blue));
    frontierEnd.sort((a, b) => portalAwareDistance(a, start, orange, blue) - portalAwareDistance(b, start, orange, blue));
    frontierStart.sort((a, b) => axialDistance(a, end) - axialDistance(b, end));
    frontierEnd.sort((a, b) => axialDistance(a, start) - axialDistance(b, start));

    const waveStart = frontierStart.slice(0, beamWidth);
    const waveEnd = frontierEnd.slice(0, beamWidth);
    frontierStart = [];
    frontierEnd = [];

    for (const current of waveStart) {
      const currentKey = key(current.q, current.r);
      visitOrder.push(current);

      if (visitedEnd.has(currentKey)) {
        return {
          visitOrder,
          path: reconstructBidirectionalPath(currentKey, prevStart, prevEnd, map),
        };
      }

      for (const next of getNeighbors(current, map, portalLinks)) {
        const nextKey = key(next.q, next.r);
        if (visitedStart.has(nextKey)) continue;
        visitedStart.add(nextKey);
        if (!prevStart.has(nextKey)) prevStart.set(nextKey, currentKey);
        frontierStart.push(next);
      }
    }

    for (const current of waveEnd) {
      const currentKey = key(current.q, current.r);
      visitOrder.push(current);

      if (visitedStart.has(currentKey)) {
        return {
          visitOrder,
          path: reconstructBidirectionalPath(currentKey, prevStart, prevEnd, map),
        };
      }

      for (const next of getNeighbors(current, map, portalLinks)) {
        const nextKey = key(next.q, next.r);
        if (visitedEnd.has(nextKey)) continue;
        visitedEnd.add(nextKey);
        if (!prevEnd.has(nextKey)) prevEnd.set(nextKey, currentKey);
        frontierEnd.push(next);
      }
    }
  }

  return {
    visitOrder,
    path: [],
  };
}

function bidirectionalSwarmSearch(map, start, end, portalLinks) {
  const startKey = key(start.q, start.r);
  const endKey = key(end.q, end.r);
  const { orange, blue } = getPortalCells(map, portalLinks);
  const beamWidth = 4;
  let frontierStart = [start];
  let frontierEnd = [end];
  const visitedStart = new Set([startKey]);
  const visitedEnd = new Set([endKey]);
  const prevStart = new Map();
  const prevEnd = new Map();
  const visitOrder = [];

  while (frontierStart.length && frontierEnd.length) {
    frontierStart.sort((a, b) => portalAwareDistance(a, end, orange, blue) - portalAwareDistance(b, end, orange, blue));
    frontierEnd.sort((a, b) => portalAwareDistance(a, start, orange, blue) - portalAwareDistance(b, start, orange, blue));
    frontierStart.sort((a, b) => axialDistance(a, end) - axialDistance(b, end));
    frontierEnd.sort((a, b) => axialDistance(a, start) - axialDistance(b, start));

    const currentStartWave = frontierStart.slice(0, beamWidth);
    const currentEndWave = frontierEnd.slice(0, beamWidth);
    frontierStart = [];
    frontierEnd = [];

    for (const current of currentStartWave) {
      const currentKey = key(current.q, current.r);
      visitOrder.push(current);

      if (visitedEnd.has(currentKey)) {
        return {
          visitOrder,
          path: reconstructBidirectionalPath(currentKey, prevStart, prevEnd, map),
        };
      }

      for (const next of getNeighbors(current, map, portalLinks)) {
        const nextKey = key(next.q, next.r);
        if (visitedStart.has(nextKey)) continue;
        visitedStart.add(nextKey);
        if (!prevStart.has(nextKey)) prevStart.set(nextKey, currentKey);
        frontierStart.push(next);
      }
    }

    for (const current of currentEndWave) {
      const currentKey = key(current.q, current.r);
      visitOrder.push(current);

      if (visitedStart.has(currentKey)) {
        return {
          visitOrder,
          path: reconstructBidirectionalPath(currentKey, prevStart, prevEnd, map),
        };
      }

      for (const next of getNeighbors(current, map, portalLinks)) {
        const nextKey = key(next.q, next.r);
        if (visitedEnd.has(nextKey)) continue;
        visitedEnd.add(nextKey);
        if (!prevEnd.has(nextKey)) prevEnd.set(nextKey, currentKey);
        frontierEnd.push(next);
      }
    }
  }

  return {
    visitOrder,
    path: [],
  };
}

const ALGORITHMS = {
  bfs: { label: "Breadth-first search", run: bfsSearch },
  dfs: { label: "Depth-first search", run: dfsSearch },
  dijkstra: { label: "Dijkstra's algorithm", run: dijkstraSearch },
  astar: { label: "A* algorithm", run: aStarSearch },
  greedy: { label: "Greedy best-first search", run: greedyBestFirstSearch },
  swarm: { label: "Swarm algorithm", run: swarmSearch },
  convergentSwarm: { label: "Convergent swarm algorithm", run: convergentSwarmSearch },
  bidirectionalSwarm: { label: "Bidirectional swarm algorithm", run: bidirectionalSwarmSearch },
};

export default function HexMaze() {
  const timeoutRef = useRef(null);
  const animationRef = useRef(null);
  const dragRef = useRef({ kind: null, visited: new Set() });
  const hasCompletedRunRef = useRef(false);

  const [viewport, setViewport] = useState({ width: 0, height: 0 });
  const [algorithm, setAlgorithm] = useState("bfs");
  const [status, setStatus] = useState("idle"); // idle | running | paused
  const [start, setStart] = useState(null);
  const [end, setEnd] = useState(null);
  const [walls, setWalls] = useState(() => new Set());
  const [visited, setVisited] = useState(() => new Set());
  const [path, setPath] = useState(() => new Set());
  const [portalOrange, setPortalOrange] = useState(null);
  const [portalBlue, setPortalBlue] = useState(null);
  const [nextPortalColor, setNextPortalColor] = useState("orange");

  useEffect(() => {
    const update = () => {
      setViewport({ width: window.innerWidth, height: window.innerHeight });
    };

    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  useEffect(() => {
    const preventContextMenu = (e) => e.preventDefault();
    window.addEventListener("contextmenu", preventContextMenu);
    return () => window.removeEventListener("contextmenu", preventContextMenu);
  }, []);

  const { board } = useMemo(() => {
    if (!viewport.width || !viewport.height) {
      return { board: [], map: new Map() };
    }

    return createBoard(viewport.width, viewport.height - TOP_BAR_HEIGHT, HEX_SIZE);
  }, [viewport.width, viewport.height]);

  const portalLinks = useMemo(() => getPortalLinks(portalOrange, portalBlue), [portalOrange, portalBlue]);

  const completeSolutionInstantly = (nextStart = start, nextEnd = end, nextWalls = walls, nextPortalOrange = portalOrange, nextPortalBlue = portalBlue, nextAlgorithm = algorithm) => {
    if (!board.length || !nextStart || !nextEnd) return;

    const localMap = buildLocalMap(board, nextWalls, nextStart, nextEnd, nextPortalOrange, nextPortalBlue);
    const algo = ALGORITHMS[nextAlgorithm] ?? ALGORITHMS.bfs;
    const result = algo.run(localMap, localMap.get(key(nextStart.q, nextStart.r)), localMap.get(key(nextEnd.q, nextEnd.r)), getPortalLinks(nextPortalOrange, nextPortalBlue));

    setVisited(new Set((result.visitOrder || []).map((cell) => key(cell.q, cell.r)).filter((id) => id !== key(nextStart.q, nextStart.r) && id !== key(nextEnd.q, nextEnd.r))));
    setPath(new Set((result.path || []).map((cell) => key(cell.q, cell.r)).filter((id) => id !== key(nextStart.q, nextStart.r) && id !== key(nextEnd.q, nextEnd.r))));
  };

  useEffect(() => {
    if (!board.length) return;

    const boardKeys = new Set(board.map((cell) => key(cell.q, cell.r)));

    const occupiedForStart = new Set([
      ...walls,
      ...(portalOrange ? [key(portalOrange.q, portalOrange.r)] : []),
      ...(portalBlue ? [key(portalBlue.q, portalBlue.r)] : []),
      ...(end ? [key(end.q, end.r)] : []),
    ]);

    const occupiedForEnd = new Set([
      ...walls,
      ...(portalOrange ? [key(portalOrange.q, portalOrange.r)] : []),
      ...(portalBlue ? [key(portalBlue.q, portalBlue.r)] : []),
      ...(start ? [key(start.q, start.r)] : []),
    ]);

    const isUsable = (cell, occupiedKeys) => {
      if (!cell) return false;
      const id = key(cell.q, cell.r);
      return boardKeys.has(id) && !occupiedKeys.has(id);
    };

    let nextStart = isUsable(start, occupiedForStart) ? start : pickRandomCell(board, occupiedForStart);
    let nextEnd = isUsable(end, occupiedForEnd) ? end : pickRandomCell(board, occupiedForEnd);

    if (nextStart && nextEnd && key(nextStart.q, nextStart.r) === key(nextEnd.q, nextEnd.r)) {
      const exclude = new Set([...occupiedForEnd, key(nextStart.q, nextStart.r)]);
      nextEnd = pickRandomCell(board, exclude);
    }

    if (!isUsable(start, occupiedForStart)) setStart(nextStart);
    if (!isUsable(end, occupiedForEnd) || (nextStart && nextEnd && key(nextStart.q, nextStart.r) === key(nextEnd.q, nextEnd.r))) {
      setEnd(nextEnd);
    }

    if (portalOrange && !boardKeys.has(key(portalOrange.q, portalOrange.r))) setPortalOrange(null);
    if (portalBlue && !boardKeys.has(key(portalBlue.q, portalBlue.r))) setPortalBlue(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [board]);

  useEffect(() => {
    if (!board.length) return;
    if (start && end) return;

    const nextStart = pickRandomCell(board);
    const nextEnd = pickRandomCell(board, nextStart ? new Set([key(nextStart.q, nextStart.r)]) : new Set());
    setStart(nextStart);
    setEnd(nextEnd);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [board.length]);

  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  useEffect(() => {
    const stopDragging = () => {
      dragRef.current.kind = null;
      dragRef.current.visited = new Set();
    };

    window.addEventListener("mouseup", stopDragging);
    window.addEventListener("mouseleave", stopDragging);
    window.addEventListener("blur", stopDragging);

    return () => {
      window.removeEventListener("mouseup", stopDragging);
      window.removeEventListener("mouseleave", stopDragging);
      window.removeEventListener("blur", stopDragging);
    };
  }, []);

  const clearAnimation = () => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    animationRef.current = null;
    setVisited(new Set());
    setPath(new Set());
    setStatus("idle");
  };

  const resetBoard = () => {
    clearAnimation();
    hasCompletedRunRef.current = false;
    setWalls(new Set());
    setPortalOrange(null);
    setPortalBlue(null);
    setNextPortalColor("orange");
    dragRef.current.kind = null;
    dragRef.current.visited = new Set();

    if (board.length) {
      const nextStart = pickRandomCell(board);
      const exclude = new Set(nextStart ? [key(nextStart.q, nextStart.r)] : []);
      const nextEnd = pickRandomCell(board, exclude);
      setStart(nextStart);
      setEnd(nextEnd);
    } else {
      setStart(null);
      setEnd(null);
    }
  };

  const clearBoardMarks = () => {
    clearAnimation();
    hasCompletedRunRef.current = false;
    setWalls(new Set());
    setPortalOrange(null);
    setPortalBlue(null);
    setNextPortalColor("orange");
    setVisited(new Set());
    setPath(new Set());
    dragRef.current.kind = null;
    dragRef.current.visited = new Set();
  };

  const isStart = (cell) => !!start && key(cell.q, cell.r) === key(start.q, start.r);
  const isEnd = (cell) => !!end && key(cell.q, cell.r) === key(end.q, end.r);
  const isWall = (cell) => walls.has(key(cell.q, cell.r));
  const isPortalOrange = (cell) => !!portalOrange && key(cell.q, cell.r) === key(portalOrange.q, portalOrange.r);
  const isPortalBlue = (cell) => !!portalBlue && key(cell.q, cell.r) === key(portalBlue.q, portalBlue.r);
  const isPortal = (cell) => isPortalOrange(cell) || isPortalBlue(cell);

  const refreshIfSolved = (nextStart = start, nextEnd = end, nextWalls = walls, nextPortalOrange = portalOrange, nextPortalBlue = portalBlue) => {
    if (!hasCompletedRunRef.current || status !== "idle") return;
    completeSolutionInstantly(nextStart, nextEnd, nextWalls, nextPortalOrange, nextPortalBlue, algorithm);
  };

  const placePortal = (cell) => {
    if (!cell || isStart(cell) || isEnd(cell) || isWall(cell) || isPortal(cell)) return;

    clearAnimation();
    const nextValue = { q: cell.q, r: cell.r };

    if (nextPortalColor === "orange") {
      if (portalBlue && key(portalBlue.q, portalBlue.r) === key(cell.q, cell.r)) return;
      setPortalOrange(nextValue);
      setNextPortalColor("blue");
      refreshIfSolved(start, end, walls, nextValue, portalBlue);
      return;
    }

    if (portalOrange && key(portalOrange.q, portalOrange.r) === key(cell.q, cell.r)) return;
    setPortalBlue(nextValue);
    setNextPortalColor("orange");
    refreshIfSolved(start, end, walls, portalOrange, nextValue);
  };

  const toggleWall = (cell) => {
    if (isStart(cell) || isEnd(cell) || isPortal(cell)) return;

    const id = key(cell.q, cell.r);
    setWalls((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

    const nextWalls = new Set(walls);
    if (nextWalls.has(id)) nextWalls.delete(id);
    else nextWalls.add(id);
    refreshIfSolved(start, end, nextWalls, portalOrange, portalBlue);
  };

  const moveAnchor = (kind, cell) => {
    if (isWall(cell) || isPortal(cell)) return;

    const id = key(cell.q, cell.r);
    if (kind === "start" && end && id === key(end.q, end.r)) return;
    if (kind === "end" && start && id === key(start.q, start.r)) return;

    const nextStart = kind === "start" ? { q: cell.q, r: cell.r } : start;
    const nextEnd = kind === "end" ? { q: cell.q, r: cell.r } : end;

    setWalls((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });

    if (kind === "start") setStart(nextStart);
    if (kind === "end") setEnd(nextEnd);

    refreshIfSolved(nextStart, nextEnd, walls, portalOrange, portalBlue);
  };

  const onCellMouseDown = (cell, event) => {
    if (status !== "idle") return;
    const id = key(cell.q, cell.r);

    if (event.button !== 0) return;

    if (isStart(cell)) {
      clearAnimation();
      dragRef.current.kind = "start";
      dragRef.current.visited = new Set([id]);
      return;
    }

    if (isEnd(cell)) {
      clearAnimation();
      dragRef.current.kind = "end";
      dragRef.current.visited = new Set([id]);
      return;
    }

    if (isPortal(cell)) return;

    clearAnimation();
    dragRef.current.kind = "wall";
    dragRef.current.visited = new Set([id]);
    toggleWall(cell);
  };

  const onCellMouseEnter = (cell, event) => {
    if (status !== "idle") return;

    const id = key(cell.q, cell.r);
    const drag = dragRef.current;

    if (drag.kind === "wall" && (event.buttons & 1) === 1) {
      if (drag.visited.has(id)) return;
      drag.visited.add(id);
      toggleWall(cell);
      return;
    }

    if ((drag.kind === "start" || drag.kind === "end") && (event.buttons & 1) === 1) {
      if (drag.visited.has(id)) return;
      drag.visited.add(id);
      moveAnchor(drag.kind, cell);
    }
  };

  const onCellContextMenu = (cell, event) => {
    event.preventDefault();
    event.stopPropagation();
    if (status !== "idle") return;
    placePortal(cell);
  };

  const buildAndAnimate = () => {
    if (!board.length || !start || !end) return;

    const algo = ALGORITHMS[algorithm] ?? ALGORITHMS.bfs;
    clearAnimation();
    hasCompletedRunRef.current = false;

    const localMap = buildLocalMap(board, walls, start, end, portalOrange, portalBlue);
    const startCell = localMap.get(key(start.q, start.r));
    const endCell = localMap.get(key(end.q, end.r));

    const result = algo.run(localMap, startCell, endCell, portalLinks);
    const visitOrder = result.visitOrder || [];
    const pathCells = result.path || [];

    animationRef.current = {
      visitOrder,
      pathCells,
      phase: "visit",
      index: 0,
    };
    setStatus("running");

    const visitDelay = 12;
    const pathDelay = 16;

    const step = () => {
      const animation = animationRef.current;
      if (!animation) return;

      if (animation.phase === "visit") {
        if (animation.index >= animation.visitOrder.length) {
          animation.phase = "path";
          animation.index = 0;
          animationRef.current = animation;
          timeoutRef.current = setTimeout(step, pathDelay);
          return;
        }

        const cell = animation.visitOrder[animation.index];
        const id = key(cell.q, cell.r);
        animation.index += 1;
        animationRef.current = animation;

        if (!isStart(cell) && !isEnd(cell) && !isPortal(cell)) {
          setVisited((prev) => {
            const next = new Set(prev);
            next.add(id);
            return next;
          });
        }

        timeoutRef.current = setTimeout(step, visitDelay);
        return;
      }

      if (animation.phase === "path") {
        if (animation.index >= animation.pathCells.length) {
          animationRef.current = null;
          timeoutRef.current = null;
          hasCompletedRunRef.current = true;
          setStatus("idle");
          return;
        }

        const cell = animation.pathCells[animation.index];
        const id = key(cell.q, cell.r);
        animation.index += 1;
        animationRef.current = animation;

        if (!isStart(cell) && !isEnd(cell) && !isPortal(cell)) {
          setPath((prev) => {
            const next = new Set(prev);
            next.add(id);
            return next;
          });
        }

        timeoutRef.current = setTimeout(step, pathDelay);
      }
    };

    timeoutRef.current = setTimeout(step, 0);
  };

  const pauseAnimation = () => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    setStatus("paused");
  };

  const resumeAnimation = () => {
    if (!animationRef.current) return;
    setStatus("running");

    const visitDelay = 12;
    const pathDelay = 16;

    const step = () => {
      const animation = animationRef.current;
      if (!animation) return;

      if (animation.phase === "visit") {
        if (animation.index >= animation.visitOrder.length) {
          animation.phase = "path";
          animation.index = 0;
          animationRef.current = animation;
          timeoutRef.current = setTimeout(step, pathDelay);
          return;
        }

        const cell = animation.visitOrder[animation.index];
        const id = key(cell.q, cell.r);
        animation.index += 1;
        animationRef.current = animation;

        if (!isStart(cell) && !isEnd(cell) && !isPortal(cell)) {
          setVisited((prev) => {
            const next = new Set(prev);
            next.add(id);
            return next;
          });
        }

        timeoutRef.current = setTimeout(step, visitDelay);
        return;
      }

      if (animation.phase === "path") {
        if (animation.index >= animation.pathCells.length) {
          animationRef.current = null;
          timeoutRef.current = null;
          hasCompletedRunRef.current = true;
          setStatus("idle");
          return;
        }

        const cell = animation.pathCells[animation.index];
        const id = key(cell.q, cell.r);
        animation.index += 1;
        animationRef.current = animation;

        if (!isStart(cell) && !isEnd(cell) && !isPortal(cell)) {
          setPath((prev) => {
            const next = new Set(prev);
            next.add(id);
            return next;
          });
        }

        timeoutRef.current = setTimeout(step, pathDelay);
      }
    };

    timeoutRef.current = setTimeout(step, 0);
  };

  const handleStartButton = () => {
    if (status === "running") {
      pauseAnimation();
      return;
    }

    if (status === "paused") {
      resumeAnimation();
      return;
    }

    buildAndAnimate();
  };

  const cellFill = (cell) => {
    const id = key(cell.q, cell.r);
    if (isStart(cell)) return "#22c55e";
    if (isEnd(cell)) return "#ef4444";
    if (isPortalOrange(cell)) return PORTAL_ORANGE;
    if (isPortalBlue(cell)) return PORTAL_BLUE;
    if (path.has(id)) return "#fbbf24";
    if (visited.has(id)) return "#93c5fd";
    if (walls.has(id)) return "#1f2937";
    return "#ffffff";
  };

  const cellStroke = (cell) => {
    if (isPortalOrange(cell)) return PORTAL_ORANGE_STROKE;
    if (isPortalBlue(cell)) return PORTAL_BLUE_STROKE;
    return "#334155";
  };

  const boardWidth = viewport.width;
  const boardHeight = Math.max(0, viewport.height - TOP_BAR_HEIGHT);

  return (
    <div
      style={{
        width: "100vw",
        height: "100vh",
        margin: 0,
        overflow: "hidden",
        background: "#f8fafc",
        fontFamily: "Inter, system-ui, sans-serif",
        display: "flex",
        flexDirection: "column",
        userSelect: "none",
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div
        style={{
          height: TOP_BAR_HEIGHT,
          borderBottom: "1px solid #e5e7eb",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 12,
          padding: "0 16px",
          background: "rgba(255,255,255,0.92)",
          backdropFilter: "blur(8px)",
          flexWrap: "wrap",
        }}
      >
        <button onClick={handleStartButton} style={buttonStyle(status === "running")}>
          {status === "running" ? "Pause" : status === "paused" ? "Resume" : "Start"}
        </button>

        <select
          value={algorithm}
          onChange={(e) => setAlgorithm(e.target.value)}
          disabled={status !== "idle"}
          style={selectStyle(status !== "idle")}
        >
          <option value="bfs">Breadth-first search</option>
          <option value="dfs">Depth-first search</option>
          <option value="dijkstra">Dijkstra's algorithm</option>
          <option value="astar">A* algorithm</option>
          <option value="greedy">Greedy best-first search</option>
          <option value="swarm">Swarm algorithm</option>
          <option value="convergentSwarm">Convergent swarm algorithm</option>
          <option value="bidirectionalSwarm">Bidirectional swarm algorithm</option>
        </select>        <button onClick={clearBoardMarks} style={buttonStyle(false)}>
          Clear
        </button>
        <button onClick={resetBoard} style={buttonStyle(false)}>
          Reset
        </button>
      </div>

      <svg
        width={boardWidth}
        height={boardHeight}
        viewBox={`0 0 ${boardWidth} ${boardHeight}`}
        style={{ display: "block", background: "#f8fafc", overflow: "hidden", touchAction: "none" }}
        onContextMenu={(e) => e.preventDefault()}
        onMouseUp={() => {
          dragRef.current.kind = null;
          dragRef.current.visited = new Set();
        }}
        onMouseLeave={() => {
          dragRef.current.kind = null;
          dragRef.current.visited = new Set();
        }}
      >
        {board.map((cell) => {
          const id = key(cell.q, cell.r);
          const points = getHexPoints(cell.x, cell.y, HEX_SIZE);
          return (
            <g
              key={id}
              onMouseDown={(e) => onCellMouseDown(cell, e)}
              onMouseEnter={(e) => onCellMouseEnter(cell, e)}
              onContextMenu={(e) => onCellContextMenu(cell, e)}
              style={{ cursor: status === "idle" ? "pointer" : "default" }}
            >
              <polygon
                points={points}
                fill={cellFill(cell)}
                stroke={cellStroke(cell)}
                strokeWidth={1}
                vectorEffect="non-scaling-stroke"
                shapeRendering="geometricPrecision"
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function buttonStyle(active) {
  return {
    border: "1px solid #cbd5e1",
    background: active ? "#0f172a" : "white",
    color: active ? "white" : "#0f172a",
    padding: "10px 14px",
    borderRadius: 12,
    fontSize: 14,
    fontWeight: 600,
    cursor: "pointer",
    boxShadow: "0 1px 2px rgba(0,0,0,0.04)",
  };
}

function selectStyle(disabled) {
  return {
    border: "1px solid #cbd5e1",
    background: disabled ? "#f8fafc" : "white",
    color: "#0f172a",
    padding: "10px 14px",
    borderRadius: 12,
    fontSize: 14,
    fontWeight: 600,
    outline: "none",
    cursor: disabled ? "not-allowed" : "pointer",
    boxShadow: "0 1px 2px rgba(0,0,0,0.04)",
  };
}
