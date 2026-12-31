// How the music is written down. A line is a bar of sixteen steps: its chord,
// then the melody as `note.length` words, with `r` for a rest.

export const bars = (text) => text.trim().split('\n').map((line) => {
  const [chord, melody] = line.trim().split(/\s*\|\s*/);
  return { chord, melody };
});

const REST = 'r.16';

/**
 * Puts a tune together. `parts` are bars by name, and `form` is a list of
 * `[part, arrangement]`, so that a melody comes back in other clothes. An
 * arrangement can bring everything that a track has (voice, drums, guitar...) and:
 * - `only`: the first bars of the part; `silent`: without its melody
 * - `up`: semitones to move everything by
 * - `quiet`: how much of its strength the band under the melody keeps
 * - `calm`: no crash at the start and no fill at the end
 * - `fill`: `toms`, `roll` or `stop`, where all but the melody holds its breath
 * - `rise`: how many bars before its end the noise starts to climb
 * - `build`: for how many bars before its end a roll on the snare gets denser
 * - `sweep`: [from, to] in hertz, the muffled band opening up
 * - `boom`: starts with a blow
 * - `again`: where the tune goes on after its last bar; what comes before is played once
 */
export function compose({ parts, form, calm: always = false, ...track }) {
  const all = [];
  let again = 0;
  for (const [name, arrangement = {}] of form) {
    const { only = parts[name].length, silent, calm = always, fill = 'toms', rise = 0, build = 0, sweep, boom, again: from, ...sound } = arrangement;
    if (from) again = all.length;
    parts[name].slice(0, only).forEach((bar, index, { length }) => {
      const left = length - index;
      all.push({
        ...bar, ...sound, turn: index, ...(silent && { melody: REST }),
        ...(!calm && index === 0 && { crash: true }), ...(!calm && left === 1 && { fill }),
        ...(left === rise && { rise }), ...(left <= build && { build: [build - left, build] }),
        ...(index === 0 && sweep && { sweep: [...sweep, length] }), ...(index === 0 && boom && { boom }),
      });
    });
  }
  return { ...track, bars: all, again };
}
