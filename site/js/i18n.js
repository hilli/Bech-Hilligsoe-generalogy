// Danish/English UI strings and date formatting.

const STRINGS = {
  en: {
    'brand.sub': 'Family tree',
    'nav.home': 'Overview', 'nav.tree': 'Tree', 'nav.people': 'People', 'nav.relation': 'Relations', 'nav.timeline': 'Timeline', 'nav.places': 'Places',
    'search.placeholder': 'Search name, year or place…', 'search.none': 'No one found', 'search.open': 'Search',
    'theme.toDark': 'Use dark theme', 'theme.toLight': 'Use light theme',
    'lang.label': 'Language',
    'install': 'Install', 'update.ready': 'A new version is available.', 'update.reload': 'Reload', 'offline.ready': 'Ready to use offline.',
    'unknown': 'Unknown', 'years': '{n} years',
    'home.kicker': 'Family history', 'home.title': 'The Bech\u00a0· Hilligsøe family',
    'home.lead': '{people} people across {generations} generations, from {from} to today. Wander through the branches, find out how everyone is connected, and read what the archives remember.',
    'home.explore': 'Explore the tree', 'home.browse': 'Browse everyone',
    'stat.people': 'People', 'stat.families': 'Families', 'stat.generations': 'Generations', 'stat.surnames': 'Surnames', 'stat.places': 'Places', 'stat.span': 'Years of history',
    'home.me': 'Viewing as', 'home.meHint': 'Relationships are described from this person. Open anyone and choose “This is me” to change.',
    'home.surnames': 'Surnames', 'home.decades': 'Births per decade', 'home.oldest': 'Earliest ancestors', 'home.longest': 'Longest lives',
    'home.today': 'On this day', 'home.upcoming': 'Coming up', 'home.names': 'Popular first names', 'home.men': 'Men', 'home.women': 'Women',
    'home.updated': 'Data last updated {date}', 'home.birthday': '{n} years ago',
    'tree.hourglass': 'Hourglass', 'tree.fan': 'Fan', 'tree.ancestors': 'Ancestors', 'tree.descendants': 'Descendants',
    'tree.zoomIn': 'Zoom in', 'tree.zoomOut': 'Zoom out', 'tree.fit': 'Fit to screen', 'tree.center': 'Center on person', 'tree.panel': 'Toggle details',
    'tree.hint': 'Drag to pan · pinch or ⌘/Ctrl-scroll to zoom · arrow keys walk the family',
    'person.living': 'Living', 'person.relationTo': 'Relation to {name}', 'person.thisIsYou': 'This is you', 'person.setMe': 'This is me',
    'person.how': 'Show how', 'person.compare': 'Compare…', 'person.showTree': 'Show in tree', 'person.life': 'Life', 'person.notes': 'Notes',
    'person.family': 'Family', 'person.parents': 'Parents', 'person.siblings': 'Siblings', 'person.half': 'half', 'person.children': 'Children',
    'person.partner': 'Partner', 'person.unknownPartner': 'Unknown partner', 'person.aka': 'Also known as', 'person.noEvents': 'No events recorded.',
    'person.childBorn': '{rel} {name} born', 'person.age': 'age {n}', 'person.diedAge': 'Lived to {n}', 'person.dateUnknown': 'date unknown', 'person.close': 'Close',
    'person.sources': 'Sources',
    'event.BIRT': 'Born', 'event.CHR': 'Christened', 'event.BAPM': 'Baptised', 'event.CONF': 'Confirmed', 'event.MARR': 'Married', 'event._PRS': 'Partners',
    'event.DIV': 'Divorced', 'event.DEAT': 'Died', 'event.BURI': 'Buried', 'event.CREM': 'Cremated', 'event.OCCU': 'Occupation', 'event.RESI': 'Residence',
    'event.CENS': 'Census', 'event.EMIG': 'Emigrated', 'event.IMMI': 'Immigrated', 'event.ENGA': 'Engaged', 'event.EVEN': 'Event',
    'name.married': 'married name', 'name.maiden': 'maiden name', 'name.nick': 'nickname', 'name.other': 'also',
    'people.title': 'People', 'people.lead': '{n} people with {s} surnames.', 'people.filter': 'Filter by name, year, place…',
    'people.all': 'All', 'people.men': 'Men', 'people.women': 'Women', 'people.sort': 'Sort', 'people.sort.given': 'First name',
    'people.sort.surname': 'Surname', 'people.sort.born': 'Birth year', 'people.showing': 'Showing {n} of {total}', 'people.clear': 'Clear filters',
    'people.none': 'No one matches those filters.',
    'relation.title': 'How are they related?', 'relation.lead': 'Pick any two people to see how they connect — by blood or by marriage.',
    'relation.a': 'First person', 'relation.b': 'Second person', 'relation.swap': 'Swap', 'relation.pick': 'Choose a person…',
    'relation.is': '{b} is {term}', 'relation.reverse': '…and {a} is {term}.', 'relation.common': 'Common ancestors',
    'relation.steps': '{n} steps apart', 'relation.none': 'No connection found in the tree.', 'relation.same': 'Pick two different people.',
    'timeline.title': 'Lifelines', 'timeline.lead': 'Every dated life in the tree on one time axis.', 'timeline.all': 'Everyone',
    'timeline.direct': '{name} direct line', 'timeline.history': 'Danish history', 'timeline.sort.born': 'By birth', 'timeline.sort.surname': 'By surname',
    'timeline.undated': '{n} people without any dates are not shown.',
    'history.1788': 'Adscription abolished', 'history.1814': 'Compulsory schooling', 'history.1849': 'First constitution',
    'history.1864': 'War of 1864', 'history.1915': 'Women get the vote', 'history.1920': 'Reunification', 'history.1940': 'German occupation',
    'places.title': 'Places', 'places.lead': '{n} places where life happened.', 'places.filter': 'Filter places…', 'places.events': '{n} events',
    'places.map': 'Map', 'places.none': 'No places match.', 'places.other': 'Other',
    'offline.title': 'Could not load the family tree', 'offline.body': 'Check your connection and try again.',
  },
  da: {
    'brand.sub': 'Slægt',
    'nav.home': 'Overblik', 'nav.tree': 'Stamtræ', 'nav.people': 'Personer', 'nav.relation': 'Relationer', 'nav.timeline': 'Tidslinje', 'nav.places': 'Steder',
    'search.placeholder': 'Søg navn, år eller sted…', 'search.none': 'Ingen fundet', 'search.open': 'Søg',
    'theme.toDark': 'Brug mørkt tema', 'theme.toLight': 'Brug lyst tema',
    'lang.label': 'Sprog',
    'install': 'Installér', 'update.ready': 'Der er en ny version.', 'update.reload': 'Genindlæs', 'offline.ready': 'Klar til brug offline.',
    'unknown': 'Ukendt', 'years': '{n} år',
    'home.kicker': 'Slægtshistorie', 'home.title': 'Slægten Bech\u00a0· Hilligsøe',
    'home.lead': '{people} personer gennem {generations} generationer, fra {from} til i dag. Gå på opdagelse i grenene, se hvordan alle hænger sammen, og læs hvad arkiverne husker.',
    'home.explore': 'Udforsk stamtræet', 'home.browse': 'Se alle personer',
    'stat.people': 'Personer', 'stat.families': 'Familier', 'stat.generations': 'Generationer', 'stat.surnames': 'Efternavne', 'stat.places': 'Steder', 'stat.span': 'Års historie',
    'home.me': 'Du ser træet som', 'home.meHint': 'Relationer beskrives ud fra denne person. Åbn en anden og vælg “Det er mig” for at skifte.',
    'home.surnames': 'Efternavne', 'home.decades': 'Fødsler pr. årti', 'home.oldest': 'Ældste aner', 'home.longest': 'Længste liv',
    'home.today': 'På denne dag', 'home.upcoming': 'Snart', 'home.names': 'Populære fornavne', 'home.men': 'Mænd', 'home.women': 'Kvinder',
    'home.updated': 'Data senest opdateret {date}', 'home.birthday': 'for {n} år siden',
    'tree.hourglass': 'Timeglas', 'tree.fan': 'Vifte', 'tree.ancestors': 'Aner', 'tree.descendants': 'Efterkommere',
    'tree.zoomIn': 'Zoom ind', 'tree.zoomOut': 'Zoom ud', 'tree.fit': 'Tilpas til skærmen', 'tree.center': 'Centrér på person', 'tree.panel': 'Vis/skjul detaljer',
    'tree.hint': 'Træk for at panorere · knib eller ⌘/Ctrl-scroll for zoom · piletasterne går rundt i familien',
    'person.living': 'Lever', 'person.relationTo': 'Relation til {name}', 'person.thisIsYou': 'Det er dig', 'person.setMe': 'Det er mig',
    'person.how': 'Vis hvordan', 'person.compare': 'Sammenlign…', 'person.showTree': 'Vis i træet', 'person.life': 'Livsforløb', 'person.notes': 'Noter',
    'person.family': 'Familie', 'person.parents': 'Forældre', 'person.siblings': 'Søskende', 'person.half': 'halv', 'person.children': 'Børn',
    'person.partner': 'Partner', 'person.unknownPartner': 'Ukendt partner', 'person.aka': 'Også kendt som', 'person.noEvents': 'Ingen begivenheder registreret.',
    'person.childBorn': '{rel} {name} født', 'person.age': '{n} år', 'person.diedAge': 'Blev {n} år', 'person.dateUnknown': 'dato ukendt', 'person.close': 'Luk',
    'person.sources': 'Kilder',
    'event.BIRT': 'Født', 'event.CHR': 'Døbt', 'event.BAPM': 'Døbt', 'event.CONF': 'Konfirmeret', 'event.MARR': 'Gift', 'event._PRS': 'Samliv',
    'event.DIV': 'Skilt', 'event.DEAT': 'Død', 'event.BURI': 'Begravet', 'event.CREM': 'Kremeret', 'event.OCCU': 'Erhverv', 'event.RESI': 'Bopæl',
    'event.CENS': 'Folketælling', 'event.EMIG': 'Udvandret', 'event.IMMI': 'Indvandret', 'event.ENGA': 'Forlovet', 'event.EVEN': 'Begivenhed',
    'name.married': 'gift navn', 'name.maiden': 'pigenavn', 'name.nick': 'kaldenavn', 'name.other': 'også',
    'people.title': 'Personer', 'people.lead': '{n} personer med {s} efternavne.', 'people.filter': 'Filtrér på navn, år, sted…',
    'people.all': 'Alle', 'people.men': 'Mænd', 'people.women': 'Kvinder', 'people.sort': 'Sortér', 'people.sort.given': 'Fornavn',
    'people.sort.surname': 'Efternavn', 'people.sort.born': 'Fødselsår', 'people.showing': 'Viser {n} af {total}', 'people.clear': 'Ryd filtre',
    'people.none': 'Ingen matcher filtrene.',
    'relation.title': 'Hvordan er de i familie?', 'relation.lead': 'Vælg to personer og se hvordan de hænger sammen — gennem blod eller ægteskab.',
    'relation.a': 'Første person', 'relation.b': 'Anden person', 'relation.swap': 'Byt om', 'relation.pick': 'Vælg en person…',
    'relation.is': '{b} er {term}', 'relation.reverse': '…og {a} er {term}.', 'relation.common': 'Fælles aner',
    'relation.steps': '{n} led fra hinanden', 'relation.none': 'Ingen forbindelse fundet i træet.', 'relation.same': 'Vælg to forskellige personer.',
    'timeline.title': 'Livslinjer', 'timeline.lead': 'Alle daterede liv i træet på én tidsakse.', 'timeline.all': 'Alle',
    'timeline.direct': '{name} direkte aner', 'timeline.history': 'Danmarkshistorie', 'timeline.sort.born': 'Efter fødsel', 'timeline.sort.surname': 'Efter efternavn',
    'timeline.undated': '{n} personer uden datoer vises ikke.',
    'history.1788': 'Stavnsbåndet ophæves', 'history.1814': 'Skolepligt indføres', 'history.1849': 'Grundloven',
    'history.1864': 'Krigen 1864', 'history.1915': 'Kvinder får stemmeret', 'history.1920': 'Genforeningen', 'history.1940': 'Besættelsen',
    'places.title': 'Steder', 'places.lead': '{n} steder hvor livet blev levet.', 'places.filter': 'Filtrér steder…', 'places.events': '{n} begivenheder',
    'places.map': 'Kort', 'places.none': 'Ingen steder matcher.', 'places.other': 'Andre',
    'offline.title': 'Stamtræet kunne ikke indlæses', 'offline.body': 'Tjek forbindelsen og prøv igen.',
  },
};

const MONTHS = {
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  da: ['januar', 'februar', 'marts', 'april', 'maj', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'december'],
};

const pick = (code) => ['da', 'en'].find((l) => code?.toLowerCase().startsWith(l));
// A saved choice wins, then the browser's first Danish or English preference, else English.
let lang = pick(localStorage.getItem('lang')) ?? (navigator.languages ?? [navigator.language]).map(pick).find(Boolean) ?? 'en';
document.documentElement.lang = lang;

export const getLang = () => lang;
export function setLang(next) {
  lang = next;
  localStorage.setItem('lang', next);
  document.documentElement.lang = next;
}

export function t(key, params = {}) {
  const s = STRINGS[lang][key] ?? STRINGS.en[key] ?? key;
  return s.replace(/\{(\w+)\}/g, (_, k) => params[k] ?? '');
}

// Danish genitive: "Jens" -> "Jens'", "Anne" -> "Annes"; English: "Anne’s".
export const possessive = (name) => (lang === 'da' ? (/[sxz]$/i.test(name) ? `${name}’` : `${name}s`) : `${name}’s`);

function simpleDate({ y, m, d }) {
  const month = m ? MONTHS[lang][m - 1] : '';
  if (d && m) return lang === 'da' ? `${d}. ${month} ${y}` : `${d} ${month} ${y}`;
  if (m) return `${month} ${y}`;
  return String(y);
}

const QUALIFIER = {
  en: { abt: 'c. ', est: 'est. ', cal: 'calc. ', bef: 'before ', aft: 'after ', from: 'from ', to: 'until ' },
  da: { abt: 'ca. ', est: 'anslået ', cal: 'beregnet ', bef: 'før ', aft: 'efter ', from: 'fra ', to: 'indtil ' },
};

export function formatDate(date) {
  if (!date) return '';
  if (!date.y) return date.text ?? '';
  const s = simpleDate(date);
  if (date.q === 'bet') return lang === 'da' ? `mellem ${s} og ${simpleDate(date.to)}` : `between ${s} and ${simpleDate(date.to)}`;
  if (date.q === 'from' && date.to) return lang === 'da' ? `fra ${s} til ${simpleDate(date.to)}` : `from ${s} to ${simpleDate(date.to)}`;
  return (QUALIFIER[lang][date.q] ?? '') + s;
}

// Compact year for cards: "~1760", "<1787", ">1801".
export function formatYear(date) {
  if (!date?.y) return '';
  const prefix = { abt: '~', est: '~', cal: '~', bet: '~', bef: '<', aft: '>' }[date.q] ?? '';
  return prefix + date.y;
}

export const formatDayMonth = (m, d) => (lang === 'da' ? `${d}. ${MONTHS.da[m - 1]}` : `${d} ${MONTHS.en[m - 1]}`);

export const eventLabel = (tag, type) => STRINGS[lang][`event.${tag}`] ?? type ?? STRINGS[lang]['event.EVEN'];
