const albanianPoemLanguages = new Map([
  ['Albanian', 'Shqip'],
  ['English', 'Anglisht'],
  ['Macedonian', 'Maqedonisht'],
  ['Montenegrin', 'Malazezisht'],
  ['Romanian', 'Rumanisht'],
  ['Serbian', 'Serbisht'],
  ['Italian', 'Italisht'],
  ['Swedish', 'Suedisht'],
  ['Greek', 'Greqisht'],
  ['Russian', 'Rusisht'],
  ['Romani', 'Romanisht'],
  ['French', 'Fr\u00ebngjisht'],
  ['German', 'Gjermanisht'],
  ['Hungarian', 'Hungarisht'],
  ['Bosnian', 'Boshnjakisht'],
  ['Slovenian', 'Sllovenisht'],
]);

export function getPoemLanguageLabel(name, locale) {
  const label = locale === 'sq' ? albanianPoemLanguages.get(name) ?? name : name;
  return label ? label.charAt(0).toLocaleUpperCase(locale) + label.slice(1) : '';
}
