import type { Language, Units } from '../types';

const en = {
  searchPlaceholder: 'Where to?',
  searchSubmitHint: 'Press Search on the keyboard to look up this address',
  noResults: 'No places found. Try adding the city.',
  searchFailed: 'Search is unavailable. Check your connection and try again.',
  clear: 'Clear search',
  settings: 'Settings',
  done: 'Done',
  showZones: 'Show flagged areas',
  hideZones: 'Hide flagged areas',
  recenter: 'Centre on my location',
  droppedPin: 'Dropped pin',
  planning: 'Finding routes…',
  safest: 'Avoids flagged areas',
  fastest: 'Fastest',
  onlyRoute: 'Fastest route',
  start: 'Start',
  end: 'End',
  close: 'Close',
  tryAgain: 'Try again',
  noZonesCrossed: 'No flagged areas on this route',
  crossesOne: 'Passes through 1 flagged area',
  crossesMany: 'Passes through {n} flagged areas',
  avoidedOne: 'Goes around 1 flagged area',
  avoidedMany: 'Goes around {n} flagged areas',
  goesAround: 'Goes around',
  passesThrough: 'Passes through',
  reasonCrime: '{name}: crime score {score}/100',
  reasonCrimeSource: '{name}: crime score {score}/100, from {source}',
  reasonUnlitOne: '1 street marked as unlit in OpenStreetMap',
  reasonUnlitMany: '{n} streets marked as unlit in OpenStreetMap',
  andMore: '{names} and {n} more',
  unnamedArea: 'Unnamed area',
  lightingDaytime: 'Unlit streets are only avoided after dark. To avoid them now, set “Avoid poorly lit streets” to Always in Settings.',
  nothingCheckedDay: 'Nothing was avoided: this version has no crime data, and unlit streets are only avoided after dark. To avoid them now, set “Avoid poorly lit streets” to Always in Settings.',
  endpointZone: 'Your start or destination is inside a flagged area, so that area can’t be avoided.',
  noSafest: 'No route around the flagged areas was found.',
  safestTooLong: 'Trips over 150 km can’t be routed around flagged areas.',
  lightingFailed: 'Live street-lighting data didn’t load. Only saved areas are used.',
  crimeFailed: 'Some crime data didn’t load. Routes may miss flagged areas.',
  locationNeeded: 'Turn on location access to plan a route from where you are.',
  locationNeededWeb: 'Location is off for this site. On iPhone: Settings > Privacy & Security > Location Services > Safari Websites > While Using the App, then reload. Or choose a start point.',
  locationWaiting: 'Waiting for your location…',
  openSettings: 'Open settings',
  'error.missing-key': 'Routing isn’t set up. Add EXPO_PUBLIC_ORS_API_KEY to .env and restart.',
  'error.auth': 'The routing key was rejected. Check EXPO_PUBLIC_ORS_API_KEY.',
  'error.quota': 'The routing limit has been reached. Wait a minute and try again.',
  'error.no-route': 'No route found to this destination.',
  'error.too-long': 'This trip is too long for the routing service.',
  'error.network': 'Couldn’t reach the routing service. Check your connection.',
  'error.unknown': 'The routing service returned an error. Try again.',
  rerouting: 'Rerouting…',
  rerouteFailed: 'Couldn’t find a new route. The original route is still shown.',
  rerouteThroughZones: 'The new route passes through a flagged area.',
  foregroundOnly: 'Keep SafeNav open. Directions stop if you lock the screen or switch apps.',
  navNotificationTitle: 'Navigating with SafeNav',
  navNotificationBody: 'Directions continue while your phone is locked.',
  arrived: 'You have arrived',
  remaining: 'left',
  zoneAhead: 'Flagged area nearby',
  voiceIn: 'In {distance}, {instruction}',
  voiceMetres: '{n} metres',
  voiceKm: '{n} kilometres',
  voiceFeet: '{n} feet',
  voiceMiles: '{n} miles',
  travelMode: 'Travel mode',
  walking: 'Walking',
  driving: 'Driving',
  avoidance: 'Flagged areas',
  crimeThreshold: 'Crime score',
  crimeOff: 'Off',
  crimeFrom: 'Avoid {n} and up',
  crimeHint: 'Lower values avoid more areas.',
  poorLighting: 'Avoid poorly lit streets',
  poorLightingHint: 'On foot, routes are also compared by lighting and how busy the streets are.',
  roads: 'Roads',
  avoidTolls: 'Avoid tolls',
  avoidHighways: 'Avoid highways',
  avoidFerries: 'Avoid ferries',
  drivingOnly: 'Tolls and highways apply to driving only.',
  display: 'Display and voice',
  units: 'Units',
  metric: 'Metric',
  imperial: 'Imperial',
  language: 'Language',
  theme: 'Theme',
  light: 'Light',
  dark: 'Dark',
  system: 'System',
  voice: 'Voice guidance',
  credits: 'Map data © OpenStreetMap contributors. Tiles by OpenFreeMap. Routing by openrouteservice.org, HeiGIT. Search by Geoapify or Nominatim.',
  safety: 'Safety',
  call112: 'Call 112',
  callFailed: 'This device can’t place calls. Dial 112 from a phone.',
  yourPosition: 'Your position: {lat}, {lng}',
  shareTrip: 'Share my trip',
  shareArrival: 'Share that I arrived',
  shareFailed: 'Couldn’t open sharing. Try again.',
  shareHint: 'Sends your arrival time and current location once. It doesn’t update, so share again if plans change.',
  shareWalking: 'I’m walking to {destination}. I should arrive around {eta}.',
  shareDriving: 'I’m driving to {destination}. I should arrive around {eta}.',
  sharePosition: 'Where I was at {time}: {link}',
  shareArrived: 'I’ve arrived at {destination}.',
  unnamedStreet: 'Unnamed street',
  lighting: 'Lighting',
  poorlyLit: 'Poorly lit',
  notFlagged: 'Not flagged',
  source: 'Source',
  updated: 'Updated',
  notGiven: 'Not given',
  from: 'From',
  myLocation: 'My location',
  chooseStart: 'Choose a start point',
  startPlaceholder: 'Start from?',
  startFromHere: 'Start from my location',
  previewHint: 'This is a preview. Directions start from where you are.',
  savePlace: 'Save place',
  removePlace: 'Remove from saved places',
  clearRecent: 'Clear recent searches',
  lit: 'Better lit or busier',
  comparingStreets: 'Comparing street lighting…',
  compareFailed: 'Street lighting couldn’t be compared for these routes.',
  litShare: 'Lit {lit}% · unlit {unlit}% · not recorded {unknown}%',
  streetContext: 'Main roads {main}% · {places} shops and services nearby',
  rerouteLightingLost: 'The new route wasn’t compared for lighting.',
  lightingOff: 'Off',
  lightingAuto: 'After dark',
  lightingOn: 'Always',
  noCrimeData: 'No crime data is set up in this version, so no areas are avoided for crime.',
  disclaimer: 'Flagged areas are a guide only. They can be incomplete or out of date, and an unflagged street is not guaranteed to be safe.',
};

export type TranslationKey = keyof typeof en;

const el: Record<TranslationKey, string> = {
  searchPlaceholder: 'Πού πάτε;',
  searchSubmitHint: 'Πατήστε Αναζήτηση στο πληκτρολόγιο για αυτή τη διεύθυνση',
  noResults: 'Δεν βρέθηκαν μέρη. Δοκιμάστε να προσθέσετε την πόλη.',
  searchFailed: 'Η αναζήτηση δεν είναι διαθέσιμη. Ελέγξτε τη σύνδεση και δοκιμάστε ξανά.',
  clear: 'Καθαρισμός αναζήτησης',
  settings: 'Ρυθμίσεις',
  done: 'Τέλος',
  showZones: 'Εμφάνιση επισημασμένων περιοχών',
  hideZones: 'Απόκρυψη επισημασμένων περιοχών',
  recenter: 'Κεντράρισμα στη θέση μου',
  droppedPin: 'Σημείο στον χάρτη',
  planning: 'Αναζήτηση διαδρομών…',
  safest: 'Αποφεύγει επισημασμένες περιοχές',
  fastest: 'Ταχύτερη',
  onlyRoute: 'Ταχύτερη διαδρομή',
  start: 'Έναρξη',
  end: 'Τερματισμός',
  close: 'Κλείσιμο',
  tryAgain: 'Δοκιμάστε ξανά',
  noZonesCrossed: 'Καμία επισημασμένη περιοχή στη διαδρομή',
  crossesOne: 'Περνά από 1 επισημασμένη περιοχή',
  crossesMany: 'Περνά από {n} επισημασμένες περιοχές',
  avoidedOne: 'Παρακάμπτει 1 επισημασμένη περιοχή',
  avoidedMany: 'Παρακάμπτει {n} επισημασμένες περιοχές',
  goesAround: 'Παρακάμπτει',
  passesThrough: 'Περνά από',
  reasonCrime: '{name}: δείκτης εγκληματικότητας {score}/100',
  reasonCrimeSource: '{name}: δείκτης εγκληματικότητας {score}/100, πηγή: {source}',
  reasonUnlitOne: '1 δρόμο χωρίς φωτισμό κατά το OpenStreetMap',
  reasonUnlitMany: '{n} δρόμους χωρίς φωτισμό κατά το OpenStreetMap',
  andMore: '{names} και {n} ακόμη',
  unnamedArea: 'Περιοχή χωρίς όνομα',
  lightingDaytime: 'Οι δρόμοι χωρίς φωτισμό αποφεύγονται μόνο τη νύχτα. Για να αποφεύγονται τώρα, ορίστε «Αποφυγή κακοφωτισμένων δρόμων» σε Πάντα στις Ρυθμίσεις.',
  nothingCheckedDay: 'Δεν παρακάμφθηκε τίποτα: αυτή η έκδοση δεν έχει δεδομένα εγκληματικότητας και οι δρόμοι χωρίς φωτισμό αποφεύγονται μόνο τη νύχτα. Για να αποφεύγονται τώρα, ορίστε «Αποφυγή κακοφωτισμένων δρόμων» σε Πάντα στις Ρυθμίσεις.',
  endpointZone: 'Η αφετηρία ή ο προορισμός βρίσκεται σε επισημασμένη περιοχή, που δεν μπορεί να αποφευχθεί.',
  noSafest: 'Δεν βρέθηκε διαδρομή που να παρακάμπτει τις επισημασμένες περιοχές.',
  safestTooLong: 'Διαδρομές άνω των 150 χλμ. δεν μπορούν να παρακάμψουν επισημασμένες περιοχές.',
  lightingFailed: 'Τα δεδομένα φωτισμού δεν φορτώθηκαν. Χρησιμοποιούνται μόνο οι αποθηκευμένες περιοχές.',
  crimeFailed: 'Ορισμένα δεδομένα εγκληματικότητας δεν φορτώθηκαν. Ίσως λείπουν περιοχές.',
  locationNeeded: 'Ενεργοποιήστε την πρόσβαση στην τοποθεσία για διαδρομή από τη θέση σας.',
  locationNeededWeb: 'Η τοποθεσία είναι κλειστή για αυτή τη σελίδα. Σε iPhone: Ρυθμίσεις > Απόρρητο και ασφάλεια > Υπηρεσίες τοποθεσίας > Ιστότοποι Safari > Κατά τη χρήση της εφαρμογής, και ανανεώστε. Ή επιλέξτε σημείο εκκίνησης.',
  locationWaiting: 'Αναμονή για τη θέση σας…',
  openSettings: 'Άνοιγμα ρυθμίσεων',
  'error.missing-key': 'Η δρομολόγηση δεν έχει ρυθμιστεί. Προσθέστε το EXPO_PUBLIC_ORS_API_KEY στο .env και επανεκκινήστε.',
  'error.auth': 'Το κλειδί δρομολόγησης απορρίφθηκε. Ελέγξτε το EXPO_PUBLIC_ORS_API_KEY.',
  'error.quota': 'Συμπληρώθηκε το όριο δρομολόγησης. Περιμένετε ένα λεπτό και δοκιμάστε ξανά.',
  'error.no-route': 'Δεν βρέθηκε διαδρομή προς αυτόν τον προορισμό.',
  'error.too-long': 'Η διαδρομή είναι πολύ μεγάλη για την υπηρεσία δρομολόγησης.',
  'error.network': 'Δεν υπάρχει σύνδεση με την υπηρεσία δρομολόγησης. Ελέγξτε το δίκτυο.',
  'error.unknown': 'Σφάλμα στην υπηρεσία δρομολόγησης. Δοκιμάστε ξανά.',
  rerouting: 'Νέα διαδρομή…',
  rerouteFailed: 'Δεν βρέθηκε νέα διαδρομή. Εμφανίζεται ακόμη η αρχική.',
  rerouteThroughZones: 'Η νέα διαδρομή περνά από επισημασμένη περιοχή.',
  foregroundOnly: 'Κρατήστε το SafeNav ανοιχτό. Οι οδηγίες σταματούν αν κλειδώσετε την οθόνη ή αλλάξετε εφαρμογή.',
  navNotificationTitle: 'Πλοήγηση με το SafeNav',
  navNotificationBody: 'Οι οδηγίες συνεχίζονται με κλειδωμένο το κινητό.',
  arrived: 'Φτάσατε στον προορισμό σας',
  remaining: 'απομένουν',
  zoneAhead: 'Επισημασμένη περιοχή κοντά',
  voiceIn: 'Σε {distance}, {instruction}',
  voiceMetres: '{n} μέτρα',
  voiceKm: '{n} χιλιόμετρα',
  voiceFeet: '{n} πόδια',
  voiceMiles: '{n} μίλια',
  travelMode: 'Τρόπος μετακίνησης',
  walking: 'Με τα πόδια',
  driving: 'Οδήγηση',
  avoidance: 'Επισημασμένες περιοχές',
  crimeThreshold: 'Δείκτης εγκληματικότητας',
  crimeOff: 'Ανενεργό',
  crimeFrom: 'Αποφυγή από {n} και πάνω',
  crimeHint: 'Χαμηλότερες τιμές αποφεύγουν περισσότερες περιοχές.',
  poorLighting: 'Αποφυγή κακοφωτισμένων δρόμων',
  poorLightingHint: 'Με τα πόδια, συγκρίνονται επίσης ο φωτισμός και η κίνηση των δρόμων.',
  roads: 'Δρόμοι',
  avoidTolls: 'Αποφυγή διοδίων',
  avoidHighways: 'Αποφυγή αυτοκινητοδρόμων',
  avoidFerries: 'Αποφυγή πλοίων',
  drivingOnly: 'Διόδια και αυτοκινητόδρομοι ισχύουν μόνο για οδήγηση.',
  display: 'Εμφάνιση και φωνή',
  units: 'Μονάδες',
  metric: 'Μετρικό',
  imperial: 'Αγγλοσαξονικό',
  language: 'Γλώσσα',
  theme: 'Θέμα',
  light: 'Φωτεινό',
  dark: 'Σκούρο',
  system: 'Σύστημα',
  voice: 'Φωνητική καθοδήγηση',
  credits: 'Δεδομένα χάρτη © συνεισφέροντες OpenStreetMap. Πλακίδια: OpenFreeMap. Δρομολόγηση: openrouteservice.org, HeiGIT. Αναζήτηση: Geoapify ή Nominatim.',
  safety: 'Ασφάλεια',
  call112: 'Κλήση 112',
  callFailed: 'Αυτή η συσκευή δεν κάνει κλήσεις. Καλέστε το 112 από τηλέφωνο.',
  yourPosition: 'Η θέση σας: {lat}, {lng}',
  shareTrip: 'Κοινοποίηση διαδρομής',
  shareArrival: 'Κοινοποίηση άφιξης',
  shareFailed: 'Η κοινοποίηση δεν άνοιξε. Δοκιμάστε ξανά.',
  shareHint: 'Στέλνει μία φορά την ώρα άφιξης και τη θέση σας. Δεν ενημερώνεται, οπότε κοινοποιήστε ξανά αν κάτι αλλάξει.',
  shareWalking: 'Πηγαίνω με τα πόδια: {destination}. Υπολογίζω να φτάσω γύρω στις {eta}.',
  shareDriving: 'Πηγαίνω οδηγώντας: {destination}. Υπολογίζω να φτάσω γύρω στις {eta}.',
  sharePosition: 'Η θέση μου στις {time}: {link}',
  shareArrived: 'Έφτασα: {destination}.',
  unnamedStreet: 'Δρόμος χωρίς όνομα',
  lighting: 'Φωτισμός',
  poorlyLit: 'Κακός φωτισμός',
  notFlagged: 'Χωρίς επισήμανση',
  source: 'Πηγή',
  updated: 'Ενημέρωση',
  notGiven: 'Δεν αναφέρεται',
  from: 'Από',
  myLocation: 'Η θέση μου',
  chooseStart: 'Επιλογή αφετηρίας',
  startPlaceholder: 'Από πού ξεκινάτε;',
  startFromHere: 'Έναρξη από τη θέση μου',
  previewHint: 'Αυτή είναι προεπισκόπηση. Οι οδηγίες ξεκινούν από τη θέση σας.',
  savePlace: 'Αποθήκευση μέρους',
  removePlace: 'Αφαίρεση από τα αποθηκευμένα',
  clearRecent: 'Καθαρισμός πρόσφατων',
  lit: 'Πιο φωτεινή ή πολυσύχναστη',
  comparingStreets: 'Σύγκριση φωτισμού δρόμων…',
  compareFailed: 'Δεν ήταν δυνατή η σύγκριση φωτισμού για αυτές τις διαδρομές.',
  litShare: 'Με φως {lit}% · χωρίς φως {unlit}% · άγνωστο {unknown}%',
  streetContext: 'Κύριοι δρόμοι {main}% · {places} καταστήματα και υπηρεσίες κοντά',
  rerouteLightingLost: 'Η νέα διαδρομή δεν συγκρίθηκε ως προς τον φωτισμό.',
  lightingOff: 'Όχι',
  lightingAuto: 'Νύχτα',
  lightingOn: 'Πάντα',
  noCrimeData: 'Δεν υπάρχουν δεδομένα εγκληματικότητας σε αυτή την έκδοση, άρα δεν αποφεύγονται περιοχές για αυτόν τον λόγο.',
  disclaimer: 'Οι επισημασμένες περιοχές είναι μόνο ενδεικτικές. Μπορεί να είναι ελλιπείς ή παλιές, και ένας μη επισημασμένος δρόμος δεν είναι εγγυημένα ασφαλής.',
};

const dictionaries = { en, el };

export type Translate = (key: TranslationKey, params?: Record<string, string | number>) => string;

export const createTranslate =
  (language: Language): Translate =>
  (key, params = {}) =>
    dictionaries[language][key].replace(/\{(\w+)\}/g, (match, name: string) =>
      String(params[name] ?? match),
    );

const FEET = 3.28084;
const MILE_M = 1609.344;

const decimal = (value: number, language: Language) => {
  const text = value < 10 ? String(Math.round(value * 10) / 10) : String(Math.round(value));
  return language === 'el' ? text.replace('.', ',') : text;
};

export function formatDistance(metres: number, units: Units, language: Language): string {
  if (units === 'imperial') {
    return metres < MILE_M * 0.19
      ? `${Math.round((metres * FEET) / 10) * 10} ft`
      : `${decimal(metres / MILE_M, language)} mi`;
  }
  const rounded = Math.round(metres / 10) * 10;
  if (rounded < 1000) return `${rounded} ${language === 'el' ? 'μ.' : 'm'}`;
  return `${decimal(metres / 1000, language)} ${language === 'el' ? 'χλμ.' : 'km'}`;
}

export function spokenDistance(metres: number, units: Units, language: Language, t: Translate): string {
  if (units === 'imperial') {
    return metres < MILE_M * 0.19
      ? t('voiceFeet', { n: Math.round((metres * FEET) / 50) * 50 || 50 })
      : t('voiceMiles', { n: decimal(metres / MILE_M, language) });
  }
  return metres < 1000
    ? t('voiceMetres', { n: Math.round(metres / 10) * 10 || 10 })
    : t('voiceKm', { n: decimal(metres / 1000, language) });
}

export function formatDuration(seconds: number, language: Language): string {
  const minutes = Math.max(1, Math.round(seconds / 60));
  const [h, m] = language === 'el' ? ['ώ.', 'λ.'] : ['h', 'min'];
  if (minutes < 60) return `${minutes} ${m}`;
  const rest = minutes % 60;
  return `${Math.floor(minutes / 60)} ${h}${rest ? ` ${rest} ${m}` : ''}`;
}

/** 24-hour local time, as used across Europe. */
export const formatClock = (date: Date): string =>
  `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;

export const formatDate = (iso: string, language: Language): string =>
  new Date(iso).toLocaleDateString(language === 'el' ? 'el-GR' : 'en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
