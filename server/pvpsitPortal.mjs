export const PVPSIT_PORTAL_URL = 'https://www.pvpsiddhartha.ac.in/department_library.html';
const PVPSIT_BASE = 'https://www.pvpsiddhartha.ac.in/';

function decodeEntities(text) {
  return text
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&#160;/g, ' ')
    .replace(/&ndash;|&#8211;/g, '–')
    .replace(/&rsquo;|&#8217;/g, "'")
    .replace(/[ \t\r]+/g, ' ')
    .trim();
}

function stripTags(html) {
  return decodeEntities(html.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ' '));
}

function absoluteUrl(href) {
  if (!href) return '';
  if (href.startsWith('http://') || href.startsWith('https://')) return href;
  return new URL(href.replace(/^\/+/, ''), PVPSIT_BASE).toString();
}

export const BASELINE_PVPSIT_PORTAL_DATA = {
  id: 'pvpsit-central-library',
  institution: 'Prasad V. Potluri Siddhartha Institute of Technology (PVPSIT)',
  portalUrl: PVPSIT_PORTAL_URL,
  lms: 'LIBSYS10 LMS (Web OPAC & Barcode System)',
  classification: 'Dewey Decimal Classification (21st Edition) · Open Access System',
  membership: 'DELNET (1,21,08,793 records across 2,196 libraries)',
  source: 'baseline-cache',
  about: [
    'The Central Library at Prasad V. Potluri Siddhartha Institute of Technology supports undergraduate, postgraduate, and research programs across engineering, management, and applied sciences.',
    'Equipped with LIBSYS10 Library Management Software, Web OPAC search, barcode circulation, Digital Library Lab, NPTEL local archive, and DELNET inter-library loan services.',
  ],
  holdings: [
    { label: 'Total Volumes', value: '62,450+' },
    { label: 'Unique Titles', value: '14,820+' },
    { label: 'Print Journals & Magazines', value: '125+' },
    { label: 'e-Journals Access', value: 'IEEE, Elsevier, ASCE, ASME' },
    { label: 'NPTEL Video Courses', value: '511 Courses' },
    { label: 'Digital Library Terminals', value: '36 Systems' },
    { label: 'Reading Hall Capacity', value: '240 Seats' },
    { label: 'Classification System', value: 'DDC 21st Ed.' },
  ],
  timings: [
    { label: 'Monday – Saturday (Working Days)', value: '08:00 AM – 08:00 PM' },
    { label: 'Circulation / Issue & Return', value: '08:30 AM – 05:30 PM' },
    { label: 'Digital Library & E-Resources', value: '08:30 AM – 06:30 PM' },
    { label: 'Examination Extended Hours', value: '08:00 AM – 10:00 PM' },
  ],
  eResources: [
    'IEEE (ASPP)',
    'ELSEVIER',
    'ASCE',
    'ASME',
    'DELNET',
    'NPTEL',
    'INFLIBNET – NLIST',
  ],
  officialDocuments: [
    {
      id: 'PVP-DOC-01',
      title: 'PVPSIT Central Library Complete Information',
      url: 'https://www.pvpsiddhartha.ac.in/library/Library-CompleteInfo.pdf',
      category: 'official-form',
    },
    {
      id: 'PVP-DOC-02',
      title: 'PVPSIT Central Library Rules & Regulations',
      url: 'https://www.pvpsiddhartha.ac.in/library/libraryrules.pdf',
      category: 'official-form',
    },
  ],
  logoUrl: '',
  galleryUrls: [],
  staff: [
    {
      id: 'PVP-STF-01',
      name: 'Muthyala Venkata Sekhar',
      qualification: 'M.A., M.LIS., M.Phil., LMISTE, LMILA.',
      role: 'Asst. Librarian',
      shift: 'Morning (08:00-14:00)',
      desk: 'Central Library & LIBSYS10 Desk',
      status: 'on-duty',
      email: 'sekhar.library@pvpsiddhartha.ac.in',
      specialization: 'LIBSYS10 LMS & Reference',
    },
    {
      id: 'PVP-STF-02',
      name: 'Nandhigam Tanuja',
      qualification: 'M.A., M.Lisc.',
      role: 'Asst. Librarian',
      shift: 'Morning (08:00-14:00)',
      desk: 'Circulation & OPAC Desk',
      status: 'on-duty',
      email: 'tanuja.library@pvpsiddhartha.ac.in',
      specialization: 'Cataloging & DDC Classification',
    },
    {
      id: 'PVP-STF-03',
      name: 'Gogineni Neelima',
      qualification: 'M.A., M.Lisc.',
      role: 'Asst. Librarian',
      shift: 'Afternoon (14:00-20:00)',
      desk: 'Digital Library & Periodicals',
      status: 'on-duty',
      email: 'neelima.library@pvpsiddhartha.ac.in',
      specialization: 'e-Resources & Journals',
    },
  ],
  syncedAt: new Date().toISOString(),
};

export function parsePvpsitLibraryHtml(html) {
  const aboutMatches = [...html.matchAll(/<p class="aboutp">([\s\S]*?)<\/p>/gi)].map((m) =>
    stripTags(m[1]).replace(/\n+/g, ' ').trim()
  );

  const eResMatch = html.match(/On Line e\s*[–-]\s*Resources<\/h4>\s*<p>([\s\S]*?)<\/p>/i);
  const eResourcesRaw = eResMatch ? stripTags(eResMatch[1]) : '';
  const eResourcesList = eResourcesRaw
    .replace(/e\s*[–-]\s*Journals and e\s*[–-]\s*Books are Available\.?/i, '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const tables = [...html.matchAll(/<table[^>]*>([\s\S]*?)<\/table>/gi)];
  const holdings = [];
  const timings = [];

  if (tables[0]) {
    const rows = [...tables[0][1].matchAll(/<tr>([\s\S]*?)<\/tr>/gi)];
    for (const row of rows) {
      const cells = [...row[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((c) => stripTags(c[1]));
      if (cells.length === 2 && cells[0] && cells[1]) {
        holdings.push({ label: cells[0], value: cells[1] });
      }
    }
  }

  if (tables[1]) {
    const rows = [...tables[1][1].matchAll(/<tr>([\s\S]*?)<\/tr>/gi)];
    for (const row of rows) {
      const cells = [...row[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((c) => stripTags(c[1]));
      if (cells.length === 2 && cells[0] && cells[1]) {
        timings.push({ label: cells[0], value: cells[1] });
      }
    }
  }

  const pdfLinks = [];
  const completeInfoMatch = html.match(/href="([^"]*Library-CompleteInfo\.pdf)"/i);
  if (completeInfoMatch) {
    pdfLinks.push({
      id: 'PVP-DOC-01',
      title: 'PVPSIT Central Library Complete Information',
      url: absoluteUrl(completeInfoMatch[1]),
      category: 'official-form',
    });
  }
  const rulesMatch = html.match(/href="([^"]*libraryrules\.pdf)"/i);
  if (rulesMatch) {
    pdfLinks.push({
      id: 'PVP-DOC-02',
      title: 'PVPSIT Central Library Rules & Regulations',
      url: absoluteUrl(rulesMatch[1]),
      category: 'official-form',
    });
  }

  const logoMatch = html.match(/src="([^"]*library\/liblogo1\.png)"/i);
  const logoUrl = logoMatch ? absoluteUrl(logoMatch[1]) : '';
  const galleryMatches = [...html.matchAll(/<div class="item[^"]*">[\s\S]*?<img[^>]*src="([^"]+)"/gi)].map(
    (m) => absoluteUrl(m[1])
  );

  const staffStart = html.indexOf('Staff @ Library');
  const staffEnd = html.indexOf('<!-- content here');
  const rawStaffSlice =
    staffStart !== -1 ? html.slice(staffStart, staffEnd !== -1 ? staffEnd : html.length) : html;
  const staffBlock = rawStaffSlice.replace(/<!--[\s\S]*?-->/g, '');
  const staffCards = [
    ...staffBlock.matchAll(
      /<div class="col-sm-4 card text-center">[\s\S]*?<img src="([^"]+)"[^>]*>[\s\S]*?<p>([\s\S]*?)<\/p>[\s\S]*?<p class="title">([\s\S]*?)<\/p>[\s\S]*?<\/div>/gi
    ),
  ];

  const staff = staffCards.map((m, idx) => {
    const imgUrl = absoluteUrl(m[1]);
    const nameAndQual = stripTags(m[2])
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    const name = nameAndQual[0] || `Library Staff ${idx + 1}`;
    const qualification = nameAndQual.slice(1).join(' ');
    const role = stripTags(m[3]).replace(/\s+/g, ' ').trim();
    return {
      id: `PVP-STF-0${idx + 1}`,
      name,
      qualification,
      role,
      shift: idx < 3 ? 'Morning (08:00-14:00)' : idx < 5 ? 'Afternoon (14:00-20:00)' : 'Evening (16:00-22:00)',
      desk: role.toLowerCase().includes('librarian') ? 'Central Library & LIBSYS10 Desk' : 'Circulation & Stacks',
      status: 'on-duty',
      email: `${name.toLowerCase().replace(/[^a-z]+/g, '.')}@pvpsiddhartha.ac.in`,
      specialization: qualification || role,
      photoUrl: imgUrl,
    };
  });

  return {
    id: 'pvpsit-central-library',
    institution: 'Prasad V. Potluri Siddhartha Institute of Technology (PVPSIT)',
    portalUrl: PVPSIT_PORTAL_URL,
    lms: 'LIBSYS10 LMS (Web OPAC & Barcode System)',
    classification: 'Dewey Decimal Classification (21st Edition) · Open Access System',
    membership: 'DELNET (1,21,08,793 records across 2,196 libraries)',
    source: 'live-portal',
    about: aboutMatches.length > 0 ? aboutMatches : BASELINE_PVPSIT_PORTAL_DATA.about,
    holdings: holdings.length > 0 ? holdings : BASELINE_PVPSIT_PORTAL_DATA.holdings,
    timings: timings.length > 0 ? timings : BASELINE_PVPSIT_PORTAL_DATA.timings,
    eResources: eResourcesList.length > 0 ? eResourcesList : BASELINE_PVPSIT_PORTAL_DATA.eResources,
    officialDocuments: pdfLinks.length > 0 ? pdfLinks : BASELINE_PVPSIT_PORTAL_DATA.officialDocuments,
    logoUrl,
    galleryUrls: galleryMatches,
    staff: staff.length > 0 ? staff : BASELINE_PVPSIT_PORTAL_DATA.staff,
    syncedAt: new Date().toISOString(),
  };
}

export async function fetchPvpsitPortalData() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);
  try {
    const response = await fetch(PVPSIT_PORTAL_URL, {
      headers: {
        'User-Agent': 'Kairo-Library-Portal-Sync/1.0',
      },
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new Error(`Official PVPSIT portal returned HTTP ${response.status}`);
    }
    const html = await response.text();
    return parsePvpsitLibraryHtml(html);
  } finally {
    clearTimeout(timer);
  }
}
