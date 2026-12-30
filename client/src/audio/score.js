// How the music is written down. A line is a bar of sixteen steps: its chord,
// then the melody as `note.length` words, with `r` for a rest.

export const bars = (text) => text.trim().split('\n').map((line) => {
  const [chord, melody] = line.trim().split(/\s*\|\s*/);
  return { chord, melody };
});

const REST = 'r.16';

/**
 * Puts a longer tune together. `parts` are bars by name, and `form` is a list of
 * `[part, arrangement]`, so that a melody comes back in other clothes. The first
 * bar of each gets a crash, and the last a fill, unless it is `calm`.
 */
export function compose({ parts, form, calm: always = false, ...track }) {
  return {
    ...track,
    bars: form.flatMap(([name, arrangement = {}]) => {
      const { only = parts[name].length, silent, calm = always, ...sound } = arrangement;
      return parts[name].slice(0, only).map((bar, index, { length }) => ({
        ...bar, ...sound, ...(silent && { melody: REST }),
        ...(!calm && index === 0 && { crash: true }), ...(!calm && index === length - 1 && { fill: true }),
      }));
    }),
  };
}
