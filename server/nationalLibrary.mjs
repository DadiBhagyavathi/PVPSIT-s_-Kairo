export const NATIONAL_LIBRARY_URL = 'https://nationallibrary.gov.in/';

function decodeEntities(text) {
  return String(text || '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&#160;/g, ' ')
    .replace(/&ndash;|&#8211;/g, '–')
    .replace(/&mdash;|&#8212;/g, '—')
    .replace(/&rsquo;|&#8217;/g, "'")
    .replace(/&raquo;/gi, '»')
    .replace(/[ \t\r\n]+/g, ' ')
    .trim();
}

function sanitizeHref(rawHref) {
  if (!rawHref) return '';
  let cleaned = String(rawHref)
    .replace(/[\x22\x27\r\n]/g, '')
    .replace(/target=_blank$/i, '')
    .replace(/title=.*$/i, '')
    .trim();
  if (!cleaned || cleaned.startsWith('#') || cleaned.startsWith('javascript:')) return '';
  if (cleaned.startsWith('http://') || cleaned.startsWith('https://')) return cleaned;
  try {
    return new URL(cleaned.replace(/^\/+/, ''), NATIONAL_LIBRARY_URL).toString();
  } catch {
    return '';
  }
}

export function parseNationalLibraryHtml(html) {
  const linkRegex = /<a[^>]+href=([^ >]+)[^>]*>([\s\S]*?)<\/a>/gi;
  const seenResources = new Set();
  const seenNotices = new Set();
  const eResources = [];
  const notices = [];

  let opacUrl = 'https://nationallibraryopac.nvli.in';
  let remoteAccessUrl = 'https://nationallibrary.knimbus.com/';
  let indianCultureUrl = 'https://indianculture.gov.in/MoCorganization/national-library';

  for (const match of html.matchAll(linkRegex)) {
    const href = sanitizeHref(match[1]);
    const text = decodeEntities(match[2].replace(/<[^>]+>/g, ' '));
    if (!href || !text) continue;

    const lowerHref = href.toLowerCase();
    const lowerText = text.toLowerCase();

    if (lowerHref.includes('nationallibraryopac.nvli.in')) {
      opacUrl = href;
    } else if (lowerHref.includes('knimbus.com')) {
      remoteAccessUrl = href;
    } else if (lowerHref.includes('indianculture.gov.in')) {
      indianCultureUrl = href;
    }

    const isResource =
      lowerHref.includes('/files/contents/') ||
      lowerHref.includes('digital_books') ||
      lowerHref.includes('e-resource') ||
      lowerHref.includes('e_resources') ||
      lowerHref.includes('open_educational_resources') ||
      lowerHref.includes('knimbus') ||
      lowerHref.includes('opac') ||
      lowerHref.includes('indianculture') ||
      lowerText.includes('journal') ||
      lowerText.includes('digital') ||
      lowerText.includes('catalogue') ||
      lowerText.includes('e-resource') ||
      lowerText.includes('collection');

    if (isResource && !seenResources.has(href) && eResources.length < 18) {
      seenResources.add(href);
      eResources.push({
        title: text,
        url: href,
        category: lowerHref.endsWith('.pdf')
          ? 'Official PDF'
          : lowerHref.includes('opac')
            ? 'OPAC'
            : lowerHref.includes('knimbus')
              ? 'Remote Access'
              : 'Digital Portal',
      });
    }

    if (lowerHref.includes('/home/download/') && text.length > 6 && !seenNotices.has(text) && notices.length < 12) {
      seenNotices.add(text);
      notices.push({
        title: text,
        url: href,
      });
    }
  }

  return {
    id: 'national-library-of-india',
    institution: 'National Library of India',
    ministry: 'Ministry of Culture, Government of India',
    portalUrl: NATIONAL_LIBRARY_URL,
    opacUrl,
    remoteAccessUrl,
    indianCultureUrl,
    location: 'Belvedere Estate, Alipore, Kolkata, West Bengal – 700027',
    about: [
      'The National Library of India, Belvedere, Kolkata is the largest library in the country and serves as a permanent repository of all printed material produced in India under the Delivery of Books and Newspapers (Public Libraries) Act, 1954.',
      'Researchers, faculty, and students can search the NVLI National Library OPAC, access digitized rare manuscripts via Indian Culture, and explore subscribed online & foreign journals through Remote Access (Knimbus).',
    ],
    timings: [
      { label: 'Bhasha Bhavan & General Reading Rooms (Mon–Fri)', value: '08:00 AM – 08:00 PM' },
      { label: 'Reading Rooms (Sat, Sun & Holidays)', value: '09:30 AM – 06:00 PM' },
      { label: 'Specialized Divisions (Rare Books, Maps, Sci & Tech)', value: '10:00 AM – 05:00 PM (Mon–Fri)' },
      { label: 'Closed Holidays', value: '26 Jan, 15 Aug, 2 Oct' },
    ],
    collections: [
      'English & Foreign Languages Division',
      'Indian Vernacular Languages (18+ Scheduled Languages)',
      'Science & Technology Division',
      'Rare Books & Manuscripts',
      'Asutosh Collection',
      'Maps & Foreign Official Documents',
    ],
    eResources: eResources.length > 0 ? eResources : BASELINE_NATIONAL_LIBRARY_DATA.eResources,
    notices: notices.length > 0 ? notices : BASELINE_NATIONAL_LIBRARY_DATA.notices,
    syncedAt: new Date().toISOString(),
  };
}

export const BASELINE_NATIONAL_LIBRARY_DATA = {
  id: 'national-library-of-india',
  institution: 'National Library of India',
  ministry: 'Ministry of Culture, Government of India',
  portalUrl: NATIONAL_LIBRARY_URL,
  opacUrl: 'https://nationallibraryopac.nvli.in',
  remoteAccessUrl: 'https://nationallibrary.knimbus.com/',
  indianCultureUrl: 'https://indianculture.gov.in/MoCorganization/national-library',
  location: 'Belvedere Estate, Alipore, Kolkata, West Bengal – 700027',
  about: [
    'The National Library of India, Belvedere, Kolkata is the largest library in the country and serves as a permanent repository of all printed material produced in India under the Delivery of Books and Newspapers (Public Libraries) Act, 1954.',
    'Researchers, faculty, and students can search the NVLI National Library OPAC, access digitized rare manuscripts via Indian Culture, and explore subscribed online & foreign journals through Remote Access (Knimbus).',
  ],
  timings: [
    { label: 'Bhasha Bhavan & General Reading Rooms (Mon–Fri)', value: '08:00 AM – 08:00 PM' },
    { label: 'Reading Rooms (Sat, Sun & Holidays)', value: '09:30 AM – 06:00 PM' },
    { label: 'Specialized Divisions (Rare Books, Maps, Sci & Tech)', value: '10:00 AM – 05:00 PM (Mon–Fri)' },
    { label: 'Closed Holidays', value: '26 Jan, 15 Aug, 2 Oct' },
  ],
  collections: [
    'English & Foreign Languages Division',
    'Indian Vernacular Languages (18+ Scheduled Languages)',
    'Science & Technology Division',
    'Rare Books & Manuscripts',
    'Asutosh Collection',
    'Maps & Foreign Official Documents',
  ],
  eResources: [
    { title: 'Library Catalogue (NVLI OPAC)', url: 'https://nationallibraryopac.nvli.in', category: 'OPAC' },
    { title: 'Remote Access E-Resources (Knimbus)', url: 'https://nationallibrary.knimbus.com/', category: 'Remote Access' },
    { title: 'Digitized Books', url: 'https://nationallibrary.gov.in/home/digital_books', category: 'Digital Portal' },
    { title: 'Digitized Documents of National Library', url: 'https://indianculture.gov.in/MoCorganization/national-library', category: 'Digital Portal' },
    { title: 'Open Educational Resources', url: 'https://nationallibrary.gov.in/home/open_educational_resources', category: 'Digital Portal' },
    { title: 'Online Journals List', url: 'https://nationallibrary.gov.in/files/contents/online_journals_2022.pdf', category: 'Official PDF' },
    { title: 'Foreign Print Journals', url: 'https://nationallibrary.gov.in/files/contents/list_of_foreign_print_journals_2018.pdf', category: 'Official PDF' },
    { title: 'Journals & Newspapers Under DB Act', url: 'https://nationallibrary.gov.in/files/contents/newspaper.pdf', category: 'Official PDF' },
    { title: 'Online Collections Guide', url: 'https://nationallibrary.gov.in/files/contents/eresource2.pdf', category: 'Official PDF' },
    { title: 'How to Access Books', url: 'https://nationallibrary.gov.in/files/contents/how_to_access_books.pdf', category: 'Official PDF' },
  ],
  notices: [
    {
      title: 'Request for submitting proposals for Renewal of e-Journals and e-Database',
      url: 'https://nationallibrary.gov.in/',
    },
    {
      title: 'Request for submitting proposal of e-Books for procurement at National Library 2026',
      url: 'https://nationallibrary.gov.in/',
    },
  ],
  syncedAt: '2026-12-09T00:00:00.000Z',
};

export async function fetchNationalLibraryData() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(NATIONAL_LIBRARY_URL, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; KairoLibraryClient/1.0)',
        Accept: 'text/html,application/xhtml+xml',
      },
    });
    if (!res.ok) {
      throw new Error(`National Library portal responded with HTTP ${res.status}`);
    }
    const html = await res.text();
    return parseNationalLibraryHtml(html);
  } finally {
    clearTimeout(timer);
  }
}
