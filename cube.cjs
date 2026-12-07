/* 三阶魔方求解核心。参考 https://kociemba.org/math/twophase.htm 与
   https://www.kociemba.org/math/optimal.htm。此实现从几何模型生成转动表。 */
const CubeModel = (() => {
  const faces = 'URFDLB';
  const solved = [...faces].map(face => face.repeat(9)).join('');
  const moveNames = [...faces].flatMap(face => [face, face + '2', face + "'"]);
  const normals = [[0,1,0], [1,0,0], [0,0,1], [0,-1,0], [-1,0,0], [0,0,-1]];
  const right = [[1,0,0], [0,0,-1], [1,0,0], [1,0,0], [0,0,1], [-1,0,0]];
  const down = [[0,0,1], [0,-1,0], [0,-1,0], [0,0,-1], [0,-1,0], [0,-1,0]];
  const dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
  const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const stickers = normals.flatMap((normal, face) => Array.from({length: 9}, (_, i) => ({
    normal,
    position: normal.map((value, axis) => value + (i%3-1)*right[face][axis] + (Math.floor(i/3)-1)*down[face][axis])
  })));
  const indexBySticker = new Map(stickers.map(({normal, position}, id) => [`${normal}/${position}`, id]));
  const permutation = transform => stickers.map(({normal, position}) => {
    const [newNormal, newPosition] = transform(normal, position);
    return indexBySticker.get(`${newNormal}/${newPosition}`);
  });

  const turnPerm = normals.flatMap(axis => {
    const spin = vector => cross(vector, axis).map((value, i) => value + dot(axis, vector)*axis[i]);
    const quarter = permutation((normal, position) => dot(axis, position) === 1 ? [spin(normal), spin(position)] : [normal, position]);
    const half = quarter.map(i => quarter[i]);
    return [quarter, half, half.map(i => quarter[i])];
  });
  function apply(state, moves) {
    for (const move of moves) {
      const next = Array(54);
      turnPerm[move].forEach((destination, source) => { next[destination] = state[source]; });
      state = next.join('');
    }
    return state;
  }

  function parseMoves(input) {
    const tokens = input.toUpperCase().replace(/[’′‘]/g, "'").replace(/\s/g, '').match(/[URFDLB](?:2|')?|./gu) || [];
    return tokens.map(token => {
      const move = moveNames.indexOf(token);
      if (move < 0) throw Error(`无法识别「${token}」。请使用 U R F D L B，可接 ' 或 2。`);
      return move;
    });
  }

  const inverseMove = move => move - move%3 + 2 - move%3;
  const invert = moves => moves.slice().reverse().map(inverseMove);

  function simplify(moves) {
    const result = [];
    for (const move of moves) {
      const face = Math.floor(move/3);
      let i = result.length - 1;
      while (i >= 0 && Math.floor(result[i]/3)%3 === face%3 && Math.floor(result[i]/3) !== face) i--;
      if (i >= 0 && Math.floor(result[i]/3) === face) {
        const power = (result[i]%3 + move%3 + 2)%4;
        if (power) result[i] = face*3 + power - 1;
        else result.splice(i, 1);
      } else result.push(move);
    }
    return result;
  }

  // The first sticker names the orientation-zero side of each piece.
  const cornerNames = ['URF','UFL','ULB','UBR','DFR','DLF','DBL','DRB'];
  const edgeNames = ['UR','UF','UL','UB','DR','DF','DL','DB','FR','FL','BL','BR'];
  function pieceSlots(names) {
    return names.map(name => {
      const sides = [...name].map(face => normals[faces.indexOf(face)]);
      const position = sides[0].map((_, axis) => sides.reduce((sum, side) => sum + side[axis], 0));
      return sides.map(side => indexBySticker.get(`${side}/${position}`));
    });
  }
  const cornerSlots = pieceSlots(cornerNames);
  const edgeSlots = pieceSlots(edgeNames);
  function parsePieces(state, names, slots, pieceLabel) {
    const size = slots[0].length;
    const permutation = [];
    const orientation = [];
    const seen = new Set();
    for (const slot of slots) {
      const colors = slot.map(i => state[i]).join('');
      let turn = 0;
      while (turn < size && names.indexOf(colors.slice(turn) + colors.slice(0, turn)) < 0) turn++;
      if (turn === size) throw Error(`出现无法组成${pieceLabel}的颜色组合「${colors}」，请检查对应贴纸。`);
      const piece = names.indexOf(colors.slice(turn) + colors.slice(0, turn));
      if (seen.has(piece)) throw Error(`${pieceLabel}「${names[piece]}」重复，请检查贴纸。`);
      seen.add(piece);
      permutation.push(piece);
      orientation.push(turn);
    }
    if (orientation.reduce((sum, value) => sum + value, 0)%size) throw Error(`${pieceLabel}的朝向组合无法通过正常转动得到。`);
    return [permutation, orientation];
  }

  function parity(array) {
    let value = 0;
    for (let i = 1; i < array.length; i++) {
      for (let j = 0; j < i; j++) value ^= Number(array[j] > array[i]);
    }
    return value;
  }

  function parseState(input) {
    const state = input.toUpperCase().replace(/\s/g, '');
    if (!/^[URFDLB]{54}$/.test(state)) throw Error('请填满 54 个贴纸，只使用 U R F D L B。');
    for (let i = 0; i < 6; i++) {
      if (state[i*9+4] !== faces[i]) throw Error('六面顺序须为 U、R、F、D、L、B，每面中心必须与面名相同。');
      if ([...state].filter(letter => letter === faces[i]).length !== 9) throw Error(`${faces[i]} 色必须恰好出现 9 次。`);
    }
    const [cp, co] = parsePieces(state, cornerNames, cornerSlots, '角块');
    const [ep, eo] = parsePieces(state, edgeNames, edgeSlots, '棱块');
    if (parity(cp) !== parity(ep)) throw Error('角块和棱块的置换奇偶性不同，请检查贴纸或魔方是否被拆装过。');
    return {cp, co, ep, eo};
  }

  const superflipSolution = parseMoves("U R2 F B R B2 R U2 L B2 R U' D' R2 F R' L B2 U2 F2");
  return {faces, solved, moveNames, superflipSolution, apply, parseMoves, parseState, invert, simplify};
})();
if (typeof module !== 'undefined' && module.exports) module.exports = CubeModel;
