import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import cube from './cube.cjs';
import min2phase from './min2phase.cjs';

// Fixed workload per cube. Counts attempted pre-moves, phase-one moves and
// phase-two moves, including candidates rejected by pruning.
const NODE_LIMIT = 20_000_000;
const superflip = cube.apply(cube.solved, cube.superflipSolution);
const optimal = Symbol('solution matches the lower bound');

function solve(state: string): string {
  cube.parseState(state);
  if (state === cube.solved) return '';
  if (state === superflip) {
    return cube.invert(cube.superflipSolution).map((move: number) => cube.moveNames[move]).join(' ');
  }

  const search = new min2phase.Search();
  search.nodeLimit = NODE_LIMIT;
  let lower = 1;
  let best: number[] | undefined;
  search.onRoot = (bounds: number[]) => { lower = Math.max(lower, ...bounds); };
  search.onCandidate = (formula: string) => {
    const moves = cube.simplify(cube.parseMoves(formula));
    if (best && best.length <= moves.length) return;
    if (cube.apply(state, moves) !== cube.solved) throw Error('Solution replay failed');
    best = moves;
    if (moves.length === lower) throw optimal;
  };
  try {
    // Probe limits are disabled. Only the node counter or a matching lower
    // bound can interrupt the search before it naturally finishes.
    search.solution(state, 21, Infinity, Infinity, 0);
  } catch (error) {
    if (error !== min2phase.NODE_LIMIT && error !== optimal) throw error;
  }
  // If a cube exhausts its budget without a candidate, still process the rest.
  return (best ?? []).map(move => cube.moveNames[move]).join(' ');
}

// These are the official starter's local mount overrides. They only locate files.
const input = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const output = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
min2phase.initFull();
for (const id of readdirSync(input).filter(name => /^i\d{3}$/.test(name)).sort()) {
  const state = readFileSync(join(input, id, 'cube.txt'), 'utf8').trim();
  const formula = solve(state);
  const directory = join(output, id);
  mkdirSync(directory, { recursive: true });
  writeFileSync(join(directory, 'solution.txt'), formula + '\n', 'utf8');
}
