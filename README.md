# Honeycomb Maze

An interactive pathfinding visualizer on a hexagonal grid. Draw walls, drop portals, move the
start and end, then watch eight search algorithms explore the board and trace their path.

**Live:** https://maze.nikunjmiglani.dev

![Honeycomb Maze running the swarm algorithm through a portal](docs/screenshot.png)

## Algorithms

| Algorithm | Finds the shortest path? |
|---|---|
| Breadth-first search | Yes |
| Depth-first search | No |
| Dijkstra's algorithm | Yes |
| A* | Yes |
| Greedy best-first search | No |
| Swarm | No |
| Convergent swarm | No |
| Bidirectional swarm | No |

## How to use

- **Drag** the start or end cell to move it.
- **Click or drag** across empty cells to draw and erase walls.
- **Right-click** two cells to place a pair of portals; the search can step through them.
- **Start** runs the chosen algorithm, **Clear** removes the search marks, **Reset** clears the board.

## How it works

The board is an axial-coordinate hex grid sized to the window, so every cell has six neighbours.
Each algorithm runs to completion first and records the order it visited cells in, plus the final
path. The animation then replays that record, which keeps the search logic separate from rendering
and makes every algorithm animate the same way.

## Run it locally

```bash
npm install
npm run dev
```

Built with React 19 and Vite.
