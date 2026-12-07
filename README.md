# Rubik's Cube solver — make.fun entry

Single-threaded two-phase solver for the
`rubiks-cube-solver-01-run-20261206` bounty. Each of the 10 cubes gets a fixed
work budget of 20,000,000 search nodes; no wall clock is read anywhere, so two
runs on the same set produce byte-identical output.

- `main.ts` — entrypoint: reads `/input/<id>/cube.txt`, writes
  `/output/<id>/solution.txt` (Node 22).
- `cube.cjs` — cube model: move tables, state validation, replay check.
- `min2phase.cjs` — two-phase search kernel, a fork of
  [cs0x7f/min2phase.js](https://github.com/cs0x7f/min2phase.js) (MIT, see the
  copyright notice at the top of the file) with a hard candidate-node limit
  and prefix ablation.

Practice set (kit): 765,924 / 1,000,000, average 18.0 moves, 18.5 s wall for
the whole set of 10. House baseline (two-phase 1.0.0): 585,405.
