// Which year is on show: 2026, the weekend as it was, or the plan for 2027.
// The switch between them is in panel.js; index.js makes the change.

export const YEARS = [2026, 2027];

const asked = Number(new URLSearchParams(location.search).get('year'));
export let year = YEARS.includes(asked) ? asked : YEARS[0];
export const setYear = (y) => { year = y; };

/** Whether something belongs to the year on show. What has no `year` is the same in both. */
export const thisYear = (thing) => !thing.year || thing.year === year;
