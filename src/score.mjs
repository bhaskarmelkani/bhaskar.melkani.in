// Each year is a 4/4 bar. Positions 0..15 are sixteenths, pitches are MIDI notes.
// Keep the voices in the config as the source of truth for the five mixer rows.
const chords = {
  Am: [45, 57, 60, 64], F: [41, 57, 60, 65], C: [36, 55, 60, 64],
  G: [43, 55, 59, 62], Dm: [38, 57, 62, 65], Em: [40, 55, 59, 64],
  Am7: [45, 55, 60, 64, 69], Fmaj7: [41, 57, 60, 64, 65],
  Cmaj7: [36, 55, 59, 64, 67], G6: [43, 55, 59, 62, 64],
  Dm9: [38, 53, 57, 60, 64], Em7: [40, 55, 59, 62, 64]
};

// The opening A–C–E phrase comes back at the end, above the new AI part.
const melody = {
  2011: [[0,69], [3,72], [6,76], [12,71]],
  2012: [[0,69], [3,72], [6,76], [10,79], [14,76]],
  2013: [[0,69], [3,72], [6,77], [9,76], [12,72]],
  2014: [[0,67], [2,72], [5,76], [8,79], [11,76], [14,72]],
  2015: [[0,76], [3,79], [6,84], [10,79], [12,76], [15,72]],
  2016: [[0,71], [6,74], [12,67]],
  2017: [[0,62], [7,69]],
  2018: [[2,62], [5,65], [10,69], [13,72]],
  2019: [[2,74], [5,72], [8,69], [11,65], [14,64]],
  2020: [[0,69], [3,72], [6,76], [10,79], [13,76]],
  2021: [[0,77], [3,76], [6,72], [10,69], [14,72]],
  2022: [[0,76], [3,79], [6,83], [8,84], [11,79], [14,76]],
  2023: [[0,74], [3,71], [6,67], [10,71], [12,74]],
  2024: [[0,65], [4,69], [8,72], [12,76]],
  2025: [[0,67], [3,71], [6,74], [9,76], [11,79], [14,83]],
  2026: [[0,69], [3,72], [6,76], [12,81]]
};

export function scoreYear(step, index, voices) {
  const { year, chord, era } = step;
  if (!Object.hasOwn(chords, chord)) throw new Error('Unknown chord for ' + year + ': ' + chord);
  const [bass, ...notes] = chords[chord];
  const ticks = Array.from({ length: 16 }, () => []);
  const add = (tick, kind, note, level = 1, voice) => {
    ticks[tick].push({ kind, note, level, voice });
  };
  const rhythm = (pattern, kind) => pattern.forEach((tick, n) => add(tick, kind, 0, n ? 0.82 : 1));
  const fill = [2016, 2019, 2025].includes(year);
  const opening = year === 2011;
  const breakDown = year === 2024;
  const ending = year === 2026;

  // Start sparse. Switch to a four-on-the-floor groove in Berlin. Leave space
  // in the 2024 breakdown, then bring back the kick and a rising snare fill.
  if (era === 0) {
    rhythm(opening ? [0, 8] : [0, 6, 8, 14], 'kick');
    if (!opening) rhythm([3, 7, 11, 13], 'wood');
  } else if (era === 1) {
    rhythm(fill ? [0, 4, 8] : [0, 4, 8, 12], 'kick');
    rhythm([3, 7, 11, 15], 'click');
  } else {
    rhythm(breakDown ? [0] : [0, 4, 8, 12], 'kick');
    if (!breakDown) rhythm(ending ? [3, 6, 10] : [3, 6, 10, 15], 'wood');
  }
  const bassLine = breakDown ? [0, 8] : opening ? [2, 10] :
    era === 1 ? [2, 6, 10, 14] : era === 0 ? [2, 5, 10, 13] : [2, 5, 7, 10, 14];
  for (const t of bassLine) {
    if (ending && t > 12) continue;
    add(t, 'bass', bass + (t === 7 || (t === 14 && index % 2) ? 12 : 0), t % 2 ? 0.58 : 1);
  }
  if (fill) [12, 14, 15].forEach((t, n) => add(t, 'snare', 0, 0.42 + n * 0.23));
  if (ending) {
    add(12, 'bass', bass);
    // Descend from the high A through E and B to the opening A on beat one.
    ticks[14].push({ kind: 'pluck', note: 76, level: 0.58, pickup: true });
    ticks[15].push({ kind: 'pluck', note: 71, level: 0.46, pickup: true });
  }
  const phrase = melody[year] || notes.map((note, n) => [n * 4, note + 12]);
  for (const [t, note] of phrase) {
    add(t, era === 1 ? 'dub' : 'pluck', note, t === 0 || t === 12 ? 1 : 0.8);
  }

  for (const voice of voices) {
    if (!voice.pattern[index]) continue;
    const play = (tick, kind, pitch = 0, level = 1) => add(tick, kind, pitch, level, voice.id);
    switch (voice.sound) {
      case 'clap':
        notes.forEach(note => play(0, 'stab', note));
        play(4, 'clap');
        if (!ending) play(12, 'clap', 0, 0.8);
        break;
      case 'hats':
        for (const tick of (opening ? [2, 10] : [2, 6, 10, 14])) play(tick, 'hat');
        if (index % 2) [5, 13].forEach(t => play(t, 'hat', 0, 0.42));
        break;
      case 'rim':
        [1, 6, 9, 12].forEach(t => play(t, 'rim', 0, t === 1 ? 0.54 : 1));
        break;
      case 'pads':
        notes.forEach(note => play(0, 'pad', note));
        break;
      case 'arp':
        // Same rhythm at PayMonk and Zalando, then twice as busy on the final bar.
        (ending ? [0, 2, 4, 6, 8, 9, 10, 11] : [0, 3, 6, 9])
          .forEach((t, n) => play(t, 'arp', notes[[0, 2, 1, 2][n % 4]] + (n >= 4 ? 24 : 12)));
        break;
      default: throw new Error('Unknown sound: ' + voice.sound);
    }
  }
  return ticks;
}
