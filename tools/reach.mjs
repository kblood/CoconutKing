// Which treasures, perches and altars can be walked to from the camp, on the ground alone (bridge and lianas not counted).
import { bot } from './bot.mjs'
const b = await bot(), N = 385, h = b.t.heights, id = (x, z) => Math.round(z + 192) * N + Math.round(x + 192), seen = new Uint8Array(N * N)
const flood = list => { while (list.length) { const o = list.pop(), i = o % N, j = (o - i) / N; for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = i + a, z = j + c, q = z * N + x; if (x < 2 || z < 2 || x > N - 3 || z > N - 3 || seen[q] || h[q] < -1 || h[q] - h[o] > 1.25) continue; seen[q] = 1; list.push(q) } } }
seen[id(0, 122)] = 1; flood([id(0, 122)])
const spots = { sun: [34, -106], plaza: [0, -10], ravine: [68, -30], vault: [0, -50] }; [[-17, 146], [62.5, 85.5], [-121, 13], [-91, -45], [-62, -80], [-12, -104], [125, 24], [31, 34], [-38, 104], [58, -66], [-30, 34], [45.5, -92]].forEach((p, i) => spots['t' + i] = p)
console.log(Object.entries(spots).map(([k, p]) => `${k}:${seen[id(...p)] ? 'yes' : 'NO'}`).join(' '))
