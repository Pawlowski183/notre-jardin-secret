const countryMilestones = [1, 3, 5];
const countryGoal = countryMilestones[countryMilestones.length - 1];

function countryProgress(memories) {
  const groups = new Map();
  for (const memory of memories) {
    if (!memory.code) continue;
    if (!groups.has(memory.code)) groups.set(memory.code, []);
    groups.get(memory.code).push(memory);
  }
  return [...groups].map(([code, entries]) => {
    const distinctPlaces = new Set(entries.map(memory =>
      normalizeText(memory.place).replace(/[^\p{L}\p{N}]+/gu, ' ').trim()));
    distinctPlaces.delete('');
    const places = distinctPlaces.size;
    const next = countryMilestones.find(milestone => milestone > places);
    return {code, name: countryName(code) || 'Autre territoire', entries, places, next};
  }).sort((a, b) => b.places - a.places || a.name.localeCompare(b.name, 'fr'));
}

function countLabel(value, singular, plural) {
  return value + ' ' + (value === 1 ? singular : plural);
}

function CountryProgress({memories, entries, query, onOpen, onLocate}) {
  const groups = useMemo(() => countryProgress(memories), [memories]);
  const matches = new Set(entries.map(item => item.id));
  const filtering = normalizeText(query) !== '';
  const visible = groups.map(group => ({
    ...group, visibleEntries: group.entries.filter(item => matches.has(item.id))
  })).filter(group => group.visibleEntries.length);
  const unassigned = entries.filter(item => !item.code);

  if (!visible.length && !unassigned.length) {
    return h('p', {className: 'empty-state', role: 'status'}, 'Aucune escapade pour cette recherche.');
  }
  return h(React.Fragment, null,
    h('p', {className: 'milestone-intro'}, 'Franchissez un palier après 1, 3 puis 5 lieux différents dans chaque pays.'),
    h('div', {className: 'countries'}, visible.map(group => {
      const progress = Math.min(group.places, countryGoal);
      const remaining = group.next ? group.next - group.places : 0;
      const reached = countryMilestones.filter(milestone => milestone <= group.places).at(-1);
      return h('details', {className: 'country-card', key: group.code, open: filtering ? true : undefined},
        h('summary', null,
          h('span', {className: 'country-top'},
            h('span', {className: 'country-pin', 'aria-hidden': true}, h(Tack, {color: remaining > 0 ? 'rouge' : 'miel'})),
            h('span', {className: 'country-label'},
              h('strong', null, group.name),
              h('small', null, countLabel(group.places, 'lieu', 'lieux') + ' · ' +
                countLabel(group.entries.length, 'souvenir', 'souvenirs'))),
            h(Icon, {name: 'chevron-down', size: 18})),
          h('span', {className: 'country-meter', role: 'progressbar',
            'aria-label': 'Progression · ' + group.name, 'aria-valuemin': 0, 'aria-valuemax': countryGoal,
            'aria-valuenow': progress, 'aria-valuetext': countLabel(progress, 'lieu', 'lieux') + ' sur ' + countryGoal},
            h('span', {className: 'country-fill', style: {width: (progress / countryGoal * 100) + '%'}}),
            countryMilestones.slice(0, -1).map(milestone => h('i', {key: milestone, 'aria-hidden': true,
              style: {left: (milestone / countryGoal * 100) + '%'}}))),
          h('span', {className: 'country-footer'},
            reached && h('span', {className: 'country-level'}, h(Icon, {name: 'check', size: 13}), 'Palier ' + reached + ' atteint'),
            group.next && h('span', {className: 'country-next'},
              countLabel(remaining, 'lieu', 'lieux') + ' avant le palier ' + group.next))),
        h('div', {className: 'country-entries'},
          h(MemoryRows, {entries: group.visibleEntries, places: true, onOpen, onLocate})));
    })),
    unassigned.length > 0 && h('section', {className: 'unassigned'},
      h('h2', null, 'Lieux sans pays'),
      h(MemoryRows, {entries: unassigned, places: true, onOpen, onLocate})));
}
