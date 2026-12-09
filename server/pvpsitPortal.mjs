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

export function parsePvpsitLibraryHtml(html) {
  // 1. Extract About paragraphs
  const aboutMatches = [...html.matchAll(/<p class="aboutp">([\s\S]*?)<\/p>/gi)].map((m) =>
    stripTags(m[1]).replace(/\n+/g, ' ').trim()
  );

  // 2. Extract On Line e-Resources paragraph
  const eResMatch = html.match(/On Line e\s*[–-]\s*Resources<\/h4>\s*<p>([\s\S]*?)<\/p>/i);
  const eResourcesRaw = eResMatch ? stripTags(eResMatch[1]) : '';
  const eResourcesList = eResourcesRaw
    .replace(/e\s*[–-]\s*Journals and e\s*[–-]\s*Books are Available\.?/i, '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  // 3. Extract Tables (Holdings & Timings)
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

  // 4. Extract Official PDFs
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

  // 4b. Extract Official Logo and Carousel Gallery images
  const logoMatch = html.match(/src="([^"]*library\/liblogo1\.png)"/i);
  const logoUrl = logoMatch ? absoluteUrl(logoMatch[1]) : '';
  const galleryMatches = [...html.matchAll(/<div class="item[^"]*">[\s\S]*?<img[^>]*src="([^"]+)"/gi)].map(
    (m) => absoluteUrl(m[1])
  );
  // 5. Extract Staff @ Library cards (both rows, skipping commented-out legacy markup)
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
    about: aboutMatches,
    holdings,
    timings,
    eResources: eResourcesList,
    officialDocuments: pdfLinks,
    logoUrl,
    galleryUrls: galleryMatches,
    staff,
    syncedAt: new Date().toISOString(),
  };
}

export async function fetchPvpsitPortalData() {
  const response = await fetch(PVPSIT_PORTAL_URL, {
    headers: {
      'User-Agent': 'Kairo-Library-Portal-Sync/1.0',
    },
  });
  if (!response.ok) {
    throw new Error(`Official PVPSIT portal returned HTTP ${response.status}`);
  }
  const html = await response.text();
  return parsePvpsitLibraryHtml(html);
}
