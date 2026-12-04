/**
 * Repeatable build script for the SR&C INTEX Presentation Deck.
 * Outputs: docs/presentation/INTEX_Presentation.pptx (16:9, Google Slides-compatible).
 *
 * Usage:
 *   NODE_PATH=/path/to/node_modules node docs/presentation/build_deck.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const PptxGenJS = require('pptxgenjs');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '../..');
const SCREENS_DIR = path.join(__dirname, 'screens');
const OUT_PPTX = path.join(__dirname, 'INTEX_Presentation.pptx');

// Brand palette (WCAG AA checked)
const C = {
  NAVY: '12284C',
  NAVY_MID: '1B3A6B',
  CREAM: 'F5F1E6',
  SAND: 'E6DFCC',
  WHITE: 'FFFEF9',
  PURE_WHITE: 'FFFFFF',
  GREEN: '2E7D4F',
  GREEN_DARK: '23633E',
  GREEN_SOFT: 'E3EFE8',
  GOLD: 'E2A82E',
  BLUE: '1B5FA8',
  BLUE_SOFT: 'E6EFF8',
  INK: '1B2433',
  MUTED: '4A5568',
  BORDER: 'D5CEBA',
  WARN_BG: 'FFF3A3',
  WARN_TXT: '4A3500',
  WARN_BORDER: 'D4A017',
};

const FONT_HEAD = 'Georgia';
const FONT_BODY = 'Arial';
const MARGIN = 0.65;
const SLIDE_W = 13.333;
const SLIDE_H = 7.5;

const ASSETS = {
  logoColor: path.join(REPO_ROOT, 'client/public/assets/brand/logo-color.png'),
  logoWhite: path.join(REPO_ROOT, 'client/public/assets/brand/logo-white.png'),
  washCrew: path.join(REPO_ROOT, 'client/public/assets/banners/wash-tank-884.jpg'),
  cafeTeam: path.join(REPO_ROOT, 'client/public/assets/banners/businesses-cafe-844.jpg'),
  jobCrew: path.join(REPO_ROOT, 'client/public/assets/home/job-crew-work.jpg'),
  jobsTraining: path.join(REPO_ROOT, 'client/public/assets/home/pillar-jobs-training.jpg'),
};

function screenPath(name) {
  return path.join(SCREENS_DIR, name);
}

function addFooter(slide, slideNum, dark = false) {
  const color = dark ? 'CBD5E1' : '64748B';
  slide.addText('Solomon Rise & Care Association  |  INTEX Fall 2026', {
    x: MARGIN,
    y: 7.05,
    w: 9.0,
    h: 0.3,
    fontFace: FONT_BODY,
    fontSize: 12,
    color,
    valign: 'middle',
  });
  slide.addText(String(slideNum), {
    x: SLIDE_W - MARGIN - 1.2,
    y: 7.05,
    w: 1.2,
    h: 0.3,
    fontFace: FONT_BODY,
    fontSize: 12,
    bold: true,
    color,
    align: 'right',
    valign: 'middle',
  });
}

function addHeader(slide, kicker, title, { dark = false, titleSize = 27 } = {}) {
  const kickerColor = dark ? C.GOLD : C.GREEN_DARK;
  const titleColor = dark ? C.PURE_WHITE : C.NAVY;
  slide.addText(kicker.toUpperCase(), {
    x: MARGIN,
    y: 0.34,
    w: 11.5,
    h: 0.26,
    fontFace: FONT_BODY,
    fontSize: 12,
    bold: true,
    color: kickerColor,
    charSpacing: 1.1,
  });
  slide.addText(title, {
    x: MARGIN,
    y: 0.62,
    w: SLIDE_W - MARGIN * 2,
    h: 0.68,
    fontFace: FONT_HEAD,
    fontSize: titleSize,
    bold: true,
    color: titleColor,
    valign: 'middle',
  });
  // Single subtle gold accent bar cleanly below 1-line title
  slide.addShape('rect', {
    x: MARGIN,
    y: 1.38,
    w: 1.1,
    h: 0.05,
    fill: { color: C.GOLD },
  });
}

function addPlaceholderBox(slide, x, y, w, h, text) {
  slide.addShape('roundRect', {
    x,
    y,
    w,
    h,
    rectRadius: 0.08,
    fill: { color: C.WARN_BG },
    line: { color: C.WARN_BORDER, pt: 1.5, dashType: 'dash' },
  });
  slide.addText(text, {
    x: x + 0.14,
    y: y + 0.08,
    w: w - 0.28,
    h: h - 0.16,
    fontFace: FONT_BODY,
    fontSize: 13,
    bold: true,
    color: C.WARN_TXT,
    valign: 'middle',
    align: 'center',
  });
}

function addNotes(slide, { presenter = '[TEAM TO FILL]', time, proves, points, ifAsked }) {
  const lines = [
    `Presenter: ${presenter}`,
    `Time budget: ${time}`,
    `Brief requirement proved: ${proves}`,
    '',
    'Key spoken points:',
    ...points.map((p) => `- ${p}`),
    '',
    `If asked: ${ifAsked}`,
  ];
  slide.addNotes(lines.join('\n'));
}

function addCard(slide, x, y, w, h, { fill = C.WHITE, border = C.BORDER, accentTop = null } = {}) {
  slide.addShape('roundRect', {
    x,
    y,
    w,
    h,
    rectRadius: 0.08,
    fill: { color: fill },
    line: { color: border, pt: 1 },
  });
  if (accentTop) {
    slide.addShape('rect', {
      x: x + 0.04,
      y,
      w: w - 0.08,
      h: 0.07,
      fill: { color: accentTop },
    });
  }
}

const pptx = new PptxGenJS();
pptx.layout = 'LAYOUT_WIDE'; // 13.333 x 7.5 in (16:9)
pptx.author = 'BYU IS Team 3-08';
pptx.company = 'Solomon Rise and Care Association';
pptx.subject = 'INTEX Fall 2026 Presentation and Technical Handoff';
pptx.title = 'Solomon Rise and Care Association — INTEX Presentation';

// ============================================================================
// SLIDE 1: TITLE SLIDE (0:15)
// ============================================================================
{
  const s = pptx.addSlide();
  s.background = { color: C.NAVY };

  // Right-half adult SR&C photo (no children)
  s.addImage({
    path: ASSETS.washCrew,
    x: 6.85,
    y: 0,
    w: 6.483,
    h: 7.5,
    sizing: { type: 'cover', w: 6.483, h: 7.5 },
    altText: 'Local Solomon Rise & Care crew members framing timber beside a home rainwater tank in Honiara',
  });
  // Clean gold vertical divider between navy panel and photo
  s.addShape('rect', {
    x: 6.79,
    y: 0,
    w: 0.07,
    h: 7.5,
    fill: { color: C.GOLD },
  });

  // White brand logo (native 410x456 aspect ratio -> 1.05 x 1.17 in)
  if (fs.existsSync(ASSETS.logoWhite)) {
    s.addImage({
      path: ASSETS.logoWhite,
      x: MARGIN,
      y: 0.45,
      w: 1.05,
      h: 1.17,
      sizing: { type: 'contain', w: 1.05, h: 1.17 },
      altText: 'Solomon Rise and Care Association white logo',
    });
  }

  s.addText('Solomon Rise & Care Association', {
    x: MARGIN,
    y: 1.85,
    w: 5.85,
    h: 1.5,
    fontFace: FONT_HEAD,
    fontSize: 38,
    bold: true,
    color: C.PURE_WHITE,
  });

  s.addText('A website that families, partners, and staff can all use.', {
    x: MARGIN,
    y: 3.5,
    w: 5.75,
    h: 1.0,
    fontFace: FONT_BODY,
    fontSize: 22,
    color: C.CREAM,
  });

  s.addText('INTEX Presentation & Technical Handoff  ·  Fall 2026\nLive site: https://intex.3-08.is404.net', {
    x: MARGIN,
    y: 4.85,
    w: 5.75,
    h: 0.8,
    fontFace: FONT_BODY,
    fontSize: 15,
    color: 'CBD5E1',
  });

  addPlaceholderBox(s, MARGIN, 6.05, 5.75, 0.72, '[TEAM TO FILL: Team 3-08 presenter names]');

  addNotes(s, {
    time: '0:15',
    proves: 'Client pitch opening & brand alignment',
    points: [
      'Thank the judges for stepping into the role of Solomon Rise & Care Association.',
      'In the next 20 minutes we will show why this system fits Honiara realities, walk through a 9-minute live demo, and hand over the architecture, costs, and open items honestly.',
    ],
    ifAsked: 'Why use the crew photo on the cover? It is a client-provided adult photo of local Honiara builders framing a home water station—reflecting dignity and real work rather than pity imagery.',
  });
}

// ============================================================================
// SLIDE 2: THE PROBLEM (0:45)
// ============================================================================
{
  const s = pptx.addSlide();
  s.background = { color: C.CREAM };
  addHeader(s, 'The Reality in the Solomon Islands', "SR&C's families face practical barriers, and too few jobs", { titleSize: 28 });

  const stats = [
    {
      num: '9,000 vs 2,100',
      label: 'Young people entering the job market each year vs. formal jobs created',
      source: 'World Bank, June 2026',
      accent: C.NAVY,
    },
    {
      num: '~29%',
      label: 'Of the ~840K population (~75% rural across ~1,000 islands) uses the internet',
      source: 'ITU 2024 · World Bank 2024',
      accent: C.GREEN_DARK,
    },
    {
      num: '17%',
      label: 'Connected to the national power grid across the archipelago',
      source: 'World Bank 2024',
      accent: C.BLUE,
    },
    {
      num: '977',
      label: 'Children and youth kept in school through school fees (plus 105 WASH stations, 110 employees)',
      source: 'As of Nov 2026 · SR&C program data',
      accent: C.GREEN_DARK,
    },
  ];

  const cardW = 2.86;
  const gap = 0.2;
  stats.forEach((st, i) => {
    const x = MARGIN + i * (cardW + gap);
    addCard(s, x, 1.85, cardW, 3.15, { accentTop: st.accent });
    s.addText(st.num, {
      x: x + 0.18,
      y: 2.08,
      w: cardW - 0.36,
      h: 0.72,
      fontFace: FONT_HEAD,
      fontSize: i === 0 ? 22 : 34,
      bold: true,
      color: st.accent,
      valign: 'middle',
    });
    s.addText(st.label, {
      x: x + 0.18,
      y: 2.85,
      w: cardW - 0.36,
      h: 1.45,
      fontFace: FONT_BODY,
      fontSize: 15,
      color: C.INK,
      valign: 'top',
    });
    s.addText(st.source, {
      x: x + 0.18,
      y: 4.42,
      w: cardW - 0.36,
      h: 0.45,
      fontFace: FONT_BODY,
      fontSize: 12,
      color: C.MUTED,
      valign: 'bottom',
    });
  });

  // Bottom callout band: "A job first, then a business"
  addCard(s, MARGIN, 5.25, SLIDE_W - MARGIN * 2, 1.55, { fill: C.NAVY, border: C.NAVY });
  s.addText('THE LESSON THAT SHAPED OUR SITE', {
    x: MARGIN + 0.28,
    y: 5.4,
    w: 11.4,
    h: 0.28,
    fontFace: FONT_BODY,
    fontSize: 12,
    bold: true,
    color: C.GOLD,
    charSpacing: 1.1,
  });
  s.addText(
    'After 600+ microloans showed most borrowers had never held a job, SR&C shifted to "a job first, then a business"—starting with two six-month pilots (a cafe and shave ice shop, and farming and gardens) alongside 65 widows and single mothers receiving food support.',
    {
      x: MARGIN + 0.28,
      y: 5.72,
      w: SLIDE_W - MARGIN * 2 - 0.56,
      h: 0.96,
      fontFace: FONT_BODY,
      fontSize: 16,
      color: C.PURE_WHITE,
      valign: 'middle',
    }
  );

  addFooter(s, 2);
  addNotes(s, {
    time: '0:45',
    proves: 'Client context, verified numbers, and dignity-first framing',
    points: [
      'SR&C was established in Honiara in 2025 with a clear mission: uplift families by bridging need and opportunity with dignity, faith, and self-reliance.',
      'Every number here comes straight from SR&C\'s November 2026 program data and World Bank / ITU country figures.',
      'Low internet (29%) and grid power (17%) mean a flashy, video-heavy website would fail the very team running the work in Honiara.',
      'And the job-first shift explains why the site highlights local work crews, pilot businesses, and university engineering help—not pity stories.',
    ],
    ifAsked: 'Where do these numbers come from? Country figures come from World Bank 2024/June 2026 and ITU 2024; SR&C figures (977 students, 105 WASH stations serving 450+, 110 employees, 65 widows/single mothers, 600+ microloans) are dated November 2026 SR&C program data.',
  });
}

// ============================================================================
// SLIDE 3: PROBLEM / SOLUTION MATRIX & REQUIREMENT CHANGES (1:15)
// ============================================================================
{
  const s = pptx.addSlide();
  s.background = { color: C.CREAM };
  addHeader(s, 'IS 401 Discovery & Requirement Decisions', 'We worked back from what SR&C asked for to what they need', { titleSize: 26 });

  const headerOpts = {
    fill: { color: C.NAVY },
    color: C.PURE_WHITE,
    bold: true,
    fontFace: FONT_BODY,
    fontSize: 14,
    valign: 'middle',
    margin: [6, 10, 6, 10],
  };
  const cellOpts = (alt) => ({
    fill: { color: alt ? C.WHITE : 'FBF8F0' },
    color: C.INK,
    fontFace: FONT_BODY,
    fontSize: 13.5,
    valign: 'middle',
    margin: [6, 10, 6, 10],
  });

  const rows = [
    [
      { text: 'Client asked for', options: headerOpts },
      { text: 'Problem underneath', options: headerOpts },
      { text: 'What we built & why it serves SR&C better', options: headerOpts },
    ],
    [
      { text: 'Public impact counters & map', options: { ...cellOpts(false), bold: true } },
      { text: 'Typed numbers go stale and lose funder trust', options: cellOpts(false) },
      { text: 'Computed from approved field reports at town level; dated baselines only when no reports exist', options: cellOpts(false) },
    ],
    [
      { text: 'A clear supporter / donor path', options: { ...cellOpts(true), bold: true } },
      { text: 'SR&C cannot solicit online donations directly', options: cellOpts(true) },
      { text: 'Zero donation buttons; every supporter path leads into a conversation via the Contact CRM form', options: cellOpts(true) },
    ],
    [
      { text: 'Rich visual storytelling', options: { ...cellOpts(false), bold: true } },
      { text: 'Slow 3G & costly data in Honiara (~29% online)', options: cellOpts(false) },
      { text: 'No video dependence (auto-skipped on slow 3G/Data Saver); lean JS/CSS (~145 KB gz) & text pages <1 MB', options: cellOpts(false) },
    ],
    [
      { text: 'Show future founders, partners, & reports', options: { ...cellOpts(true), bold: true } },
      { text: '"Coming soon" boxes look unfinished and hurt trust', options: cellOpts(true) },
      { text: 'Optional sections hide cleanly until staff publish real records; sample posts explicitly labeled', options: cellOpts(true) },
    ],
    [
      { text: 'Easy site updates without a developer', options: { ...cellOpts(false), bold: true } },
      { text: 'Live edits risk typos or unconsented photos', options: cellOpts(false) },
      { text: 'Named page drafts, side-by-side diffs, admin approval, 1-click rollback, and consent gates in PostgreSQL', options: cellOpts(false) },
    ],
  ];

  s.addTable(rows, {
    x: MARGIN,
    y: 1.75,
    w: SLIDE_W - MARGIN * 2,
    colW: [2.85, 3.35, 5.83],
    border: { type: 'solid', pt: 1, color: C.BORDER },
    rowH: [0.48, 0.92, 0.92, 0.92, 0.92, 0.92],
  });

  addFooter(s, 3);
  addNotes(s, {
    time: '1:15',
    proves: 'IS 401 problem/solution matrix & requirement pushback with rationale',
    points: [
      'A good firm does not blindly check boxes—it solves the root problem behind each request.',
      'Five changes made the biggest difference: tying public totals to approved field reports, keeping donors in a non-solicitation inquiry flow, disabling video on slow connections, hiding empty sections instead of showing placeholders, and gating edits with drafts, version history, and consent checks.',
      'Full 8-row matrix is in Appendix A2.',
    ],
    ifAsked: 'Which requirement change was hardest to defend? Hiding unfinished sections and removing online donation wording—some visitors expect a Donate button, but SR&C cannot solicit directly, so routing supporters into a warm Contact conversation keeps them compliant.',
  });
}

// ============================================================================
// SLIDE 4: FIVE USERS (0:45)
// ============================================================================
{
  const s = pptx.addSlide();
  s.background = { color: C.CREAM };
  addHeader(s, 'Who We Designed For', 'Five kinds of people use it, so it works for each', { titleSize: 34 });

  const users = [
    {
      role: 'Individual\ndonors',
      need: 'See real, dated results and start a conversation',
      context: 'Phone or desktop · Broadband',
      part: 'Public site',
      badgeColor: C.GREEN_DARK,
    },
    {
      role: 'Institutional\nfunders',
      need: 'Verify accountability, legal profile, and verified data',
      context: 'Desktop · Reviews PDFs & map',
      part: 'Public site',
      badgeColor: C.GREEN_DARK,
    },
    {
      role: 'Partners &\nuniversities',
      need: 'Browse local pilot businesses & apply to real problems',
      context: 'Laptop · Submits team proposals',
      part: 'Public site',
      badgeColor: C.GREEN_DARK,
    },
    {
      role: 'US board &\nstaff',
      need: 'Reply to inquiries, approve reports, update pages safely',
      context: 'Desktop · Cognito MFA + roles',
      part: 'Admin portal',
      badgeColor: C.NAVY,
    },
    {
      role: 'Honiara field\nstaff',
      need: 'Log visits, photos, & consent with no signal, then sync',
      context: 'Low-cost Android · Offline / 3G',
      part: 'Field app',
      badgeColor: C.BLUE,
    },
  ];

  const colW = 2.25;
  const colGap = 0.2;
  users.forEach((u, i) => {
    const x = MARGIN + i * (colW + colGap);
    // Top pill badge showing which part serves them
    s.addShape('roundRect', {
      x,
      y: 1.9,
      w: colW,
      h: 0.42,
      rectRadius: 0.2,
      fill: { color: u.badgeColor },
    });
    s.addText(u.part.toUpperCase(), {
      x,
      y: 1.9,
      w: colW,
      h: 0.42,
      fontFace: FONT_BODY,
      fontSize: 12,
      bold: true,
      color: C.PURE_WHITE,
      align: 'center',
      valign: 'middle',
    });

    // Subtle column rule (clean editorial columns, not heavy boxes)
    if (i > 0) {
      s.addShape('line', {
        x: x - colGap / 2,
        y: 2.55,
        w: 0,
        h: 3.9,
        line: { color: C.BORDER, pt: 1 },
      });
    }

    s.addText(u.role, {
      x,
      y: 2.55,
      w: colW,
      h: 0.85,
      fontFace: FONT_HEAD,
      fontSize: 21,
      bold: true,
      color: C.NAVY,
      valign: 'top',
    });

    s.addText('What they need', {
      x,
      y: 3.52,
      w: colW,
      h: 0.26,
      fontFace: FONT_BODY,
      fontSize: 12,
      bold: true,
      color: C.GREEN_DARK,
    });
    s.addText(u.need, {
      x,
      y: 3.8,
      w: colW,
      h: 1.25,
      fontFace: FONT_BODY,
      fontSize: 15,
      color: C.INK,
      valign: 'top',
    });

    s.addText('Where they use it', {
      x,
      y: 5.2,
      w: colW,
      h: 0.26,
      fontFace: FONT_BODY,
      fontSize: 12,
      bold: true,
      color: C.MUTED,
    });
    s.addText(u.context, {
      x,
      y: 5.48,
      w: colW,
      h: 0.9,
      fontFace: FONT_BODY,
      fontSize: 14,
      color: C.MUTED,
      valign: 'top',
    });
  });

  addFooter(s, 4);
  addNotes(s, {
    time: '0:45',
    proves: 'Five target user groups & device/connectivity constraints',
    points: [
      'Every decision maps to one of five concrete user groups.',
      'Donors, institutional funders, and university or business partners all share a calm, accessible public site with zero login friction.',
      'US and Honiara office staff use the MFA-protected Admin portal, separated completely from public navigation.',
      'Field staff in the Solomon Islands use a standalone offline-first Expo Android app built for low-cost phones and intermittent signal.',
    ],
    ifAsked: 'Why a native Android app instead of only a browser form for field workers? Our team retired the browser report form at /field/ into a clean APK download page because native SQLite on Android survives airplane mode, app restarts, and flaky 3G reliably.',
  });
}

// ============================================================================
// SLIDE 5: ONE SYSTEM, THREE PARTS, TRUSTED FLOW (1:00)
// ============================================================================
{
  const s = pptx.addSlide();
  s.background = { color: C.CREAM };
  addHeader(s, 'End-to-End Data Flow', 'One system, three parts, one flow of trusted data', { titleSize: 34 });

  const drawNode = (x, y, w, h, title, sub, fill, titleCol = C.PURE_WHITE, subCol = C.CREAM) => {
    s.addShape('roundRect', {
      x,
      y,
      w,
      h,
      rectRadius: 0.1,
      fill: { color: fill },
      line: { color: fill === C.WHITE ? C.BORDER : fill, pt: 1.2 },
    });
    s.addText(title, {
      x: x + 0.14,
      y: y + 0.14,
      w: w - 0.28,
      h: 0.45,
      fontFace: FONT_HEAD,
      fontSize: 18,
      bold: true,
      color: titleCol,
      align: 'center',
      valign: 'middle',
    });
    s.addText(sub, {
      x: x + 0.14,
      y: y + 0.62,
      w: w - 0.28,
      h: h - 0.74,
      fontFace: FONT_BODY,
      fontSize: 13.5,
      color: subCol,
      align: 'center',
      valign: 'top',
    });
  };

  const drawArrow = (x, y, w, label, color = C.NAVY) => {
    s.addShape('rightArrow', {
      x,
      y: y + 0.34,
      w,
      h: 0.32,
      fill: { color },
    });
    if (label) {
      s.addText(label, {
        x: x - 0.18,
        y: y - 0.08,
        w: w + 0.36,
        h: 0.38,
        fontFace: FONT_BODY,
        fontSize: 12,
        bold: true,
        color,
        align: 'center',
        valign: 'bottom',
      });
    }
  };

  // Flow 1 Label
  s.addText('1. FIELD-TO-PUBLIC IMPACT FLOW', {
    x: MARGIN,
    y: 1.75,
    w: 6,
    h: 0.3,
    fontFace: FONT_BODY,
    fontSize: 12,
    bold: true,
    color: C.GREEN_DARK,
  });

  drawNode(MARGIN, 2.1, 3.1, 1.85, 'Field App (Android)', 'Offline SQLite queue\nPhotos, GPS & consent\nUnique client report ID', C.BLUE);
  drawArrow(3.85, 2.58, 1.15, 'Idempotent\nHTTPS sync', C.NAVY);
  drawNode(5.1, 2.1, 3.25, 1.85, 'Admin Review', 'Cognito MFA + roles\nApprove / Reject / Conflicts\nTransactional audit log', C.NAVY);
  drawArrow(8.45, 2.58, 1.35, 'APPROVED\nDATA ONLY', C.GREEN_DARK);
  drawNode(9.9, 2.1, 2.78, 1.85, 'Public Site', 'Verified totals & dates\nTown-level impact map\nUpdates & stories', C.GREEN_DARK);

  // Flow 2 Label
  s.addText('2. SUPPORTER & PARTNER INQUIRY FLOW', {
    x: MARGIN,
    y: 4.35,
    w: 7,
    h: 0.3,
    fontFace: FONT_BODY,
    fontSize: 12,
    bold: true,
    color: C.NAVY,
  });

  drawNode(MARGIN, 4.7, 3.1, 1.8, 'Public Contact Form', 'Preselected context\nPrivacy consent + honeypot\nRate limit + retry key', C.WHITE, C.NAVY, C.INK);
  drawArrow(3.85, 5.15, 1.15, 'Deduped\nby email', C.NAVY);
  drawNode(5.1, 4.7, 3.25, 1.8, 'PostgreSQL CRM', 'One contact history\nOwner, status, notes\nAdmin-only CSV export', C.WHITE, C.NAVY, C.INK);
  drawArrow(8.45, 5.15, 1.35, 'Outbox\nworker', C.BLUE);
  drawNode(9.9, 4.7, 2.78, 1.8, 'SES Notifications', 'Submitter auto-reply\nAssigned staff alert\n(No private text sent)', C.WHITE, C.NAVY, C.INK);

  addFooter(s, 5);
  addNotes(s, {
    time: '1:00',
    proves: 'Three-part system boundary, approved-data rule, and inquiry flow',
    points: [
      'Everything runs on one PostgreSQL database with one strict rule: unapproved or unconsented data never crosses into public APIs.',
      'Top row: Field workers save reports offline on Android, sync over HTTPS with idempotent IDs, and admins review and approve before anything touches public results or the town-level map.',
      'Bottom row: Public inquiries pass rate-limit and retry checks into one email-deduplicated CRM, queuing safe SES acknowledgments and staff alerts.',
    ],
    ifAsked: 'Can a bug in the browser accidentally leak pending field reports? No—the public SQL query filters on approved status and active consent on the server, and strips private notes and raw GPS before sending JSON.',
  });
}

// ============================================================================
// SLIDE 6: DEMO ROADMAP DIVIDER (0:15 + 9:00 LIVE DEMO)
// ============================================================================
{
  const s = pptx.addSlide();
  s.background = { color: C.NAVY };

  s.addText('LIVE TECH DEMO  ·  9 MINUTES', {
    x: MARGIN,
    y: 0.85,
    w: 6,
    h: 0.35,
    fontFace: FONT_BODY,
    fontSize: 13,
    bold: true,
    color: C.GOLD,
    charSpacing: 1.4,
  });

  s.addText("Let's see it working", {
    x: MARGIN,
    y: 1.25,
    w: 11.5,
    h: 0.9,
    fontFace: FONT_HEAD,
    fontSize: 44,
    bold: true,
    color: C.PURE_WHITE,
  });

  s.addShape('rect', {
    x: MARGIN,
    y: 2.22,
    w: 1.4,
    h: 0.06,
    fill: { color: C.GOLD },
  });

  const stories = [
    {
      num: 'A',
      time: '3 min',
      title: 'A visitor',
      desc: 'Mobile Home & map, plain About & Accountability, Businesses & University board, Contact form consent, Slow-3G check.',
    },
    {
      num: 'B',
      time: '4 min',
      title: 'SR&C staff',
      desc: 'Cognito Email-OTP MFA, CRM inquiry follow-up, Website Content draft/diff/publish & rollback, Updates consent gate, audit log.',
    },
    {
      num: 'C',
      time: '2 min',
      title: 'A field worker with no signal',
      desc: 'Android app in airplane mode, offline photo + consent + GPS, reconnect deduplicated sync, Admin approval to live public map.',
    },
  ];

  const boxW = 3.8;
  const gap = 0.31;
  stories.forEach((st, i) => {
    const x = MARGIN + i * (boxW + gap);
    addCard(s, x, 2.7, boxW, 3.2, { fill: C.NAVY_MID, border: '2E4F87' });
    s.addShape('roundRect', {
      x: x + 0.22,
      y: 2.95,
      w: 0.56,
      h: 0.56,
      rectRadius: 0.28,
      fill: { color: C.GOLD },
    });
    s.addText(st.num, {
      x: x + 0.22,
      y: 2.95,
      w: 0.56,
      h: 0.56,
      fontFace: FONT_HEAD,
      fontSize: 22,
      bold: true,
      color: C.NAVY,
      align: 'center',
      valign: 'middle',
    });
    s.addText(st.time, {
      x: x + 2.45,
      y: 3.05,
      w: 1.15,
      h: 0.36,
      fontFace: FONT_BODY,
      fontSize: 14,
      bold: true,
      color: C.GOLD,
      align: 'right',
    });
    s.addText(st.title, {
      x: x + 0.22,
      y: 3.7,
      w: boxW - 0.44,
      h: 0.55,
      fontFace: FONT_HEAD,
      fontSize: 22,
      bold: true,
      color: C.PURE_WHITE,
    });
    s.addText(st.desc, {
      x: x + 0.22,
      y: 4.32,
      w: boxW - 0.44,
      h: 1.4,
      fontFace: FONT_BODY,
      fontSize: 14.5,
      color: C.CREAM,
      valign: 'top',
    });
  });

  s.addText('Live URL: https://intex.3-08.is404.net   ·   Backup screenshots are in Appendix A6.', {
    x: MARGIN,
    y: 6.45,
    w: SLIDE_W - MARGIN * 2,
    h: 0.4,
    fontFace: FONT_BODY,
    fontSize: 15,
    color: 'CBD5E1',
  });

  addNotes(s, {
    time: '0:15 intro + 9:00 live demo',
    proves: 'Full end-to-end showcase tied to every visitor and staff workflow',
    points: [
      'Switch to the live browser now following docs/presentation/DEMO_SCRIPT.md.',
      'Story A (3 min): Visitor on mobile & desktop. Story B (4 min): Staff with MFA. Story C (2 min): Field worker offline.',
      'If venue Wi-Fi or MFA stalls at any point, jump straight to Appendix A6 backup screenshots without losing pace.',
    ],
    ifAsked: 'Are we looking at the live production site? Yes—hosted at https://intex.3-08.is404.net on our multi-AZ Elastic Beanstalk environment in us-west-2, using clearly labeled test inquiries only.',
  });
}

// ============================================================================
// SLIDE 7: BUILT FOR SLOW DATA AND FOR TRUST (1:15)
// ============================================================================
{
  const s = pptx.addSlide();
  s.background = { color: C.CREAM };
  addHeader(s, 'Performance, Security & Privacy Evidence', 'Built for slow data and for trust', { titleSize: 34 });

  // Left card: Slow data
  addCard(s, MARGIN, 1.78, 5.85, 5.0, { accentTop: C.BLUE });
  s.addText('Designed for Solomon Islands connectivity', {
    x: MARGIN + 0.22,
    y: 1.98,
    w: 5.4,
    h: 0.45,
    fontFace: FONT_HEAD,
    fontSize: 20,
    bold: true,
    color: C.NAVY,
  });
  s.addText(
    [
      { text: 'Lean bundle: ', options: { bold: true } },
      { text: '~128 KB gz JS + ~17 KB gz CSS; no video dependence (auto-disabled on slow 3G & Data Saver).\n\n' },
      { text: 'Live page weights (measured Dec 4): ', options: { bold: true } },
      { text: 'Text pages stay <1 MB (/field/ 436 KB, /privacy 952 KB, /contact 953 KB, /university 953 KB; Contact Slow-3G cold load 21.9s).\n\n' },
      { text: 'Honest gap: ', options: { bold: true, color: '9B2C2C' } },
      { text: 'Photo pages (/ 1.7–2.6 MB, /about 1.2 MB) exceed 1 MB due to 425 KB PNG logo & full JPEGs—compressing them is our top quick fix.\n\n' },
      { text: 'Offline acceptance rehearsal: ', options: { bold: true } },
      { text: '10 synthetic reports + 10 photos replayed end to end in PostgreSQL—10 saved, 0 lost, 0 duplicated.' },
    ],
    {
      x: MARGIN + 0.22,
      y: 2.5,
      w: 5.4,
      h: 3.35,
      fontFace: FONT_BODY,
      fontSize: 13.5,
      color: C.INK,
      valign: 'top',
    }
  );
  addPlaceholderBox(s, MARGIN + 0.22, 5.95, 5.4, 0.62, '[TEAM TO FILL: Lighthouse mobile scores — Home / About / Contact]');

  // Right card: Trust
  const rx = MARGIN + 6.18;
  addCard(s, rx, 1.78, 5.85, 5.0, { accentTop: C.GREEN_DARK });
  s.addText('Security, privacy, & consent controls', {
    x: rx + 0.22,
    y: 1.98,
    w: 5.4,
    h: 0.45,
    fontFace: FONT_HEAD,
    fontSize: 20,
    bold: true,
    color: C.NAVY,
  });
  s.addText(
    [
      { text: 'Identity & MFA: ', options: { bold: true } },
      { text: 'HTTPS-only ALB (301 redirect), Amazon Cognito Email-OTP MFA, HttpOnly/Secure/SameSite=Strict cookies + CSRF.\n\n' },
      { text: 'Role boundaries: ', options: { bold: true } },
      { text: 'Server-enforced admin, editor, viewer (plus Super Admin); viewers blocked (403) from edits & exports.\n\n' },
      { text: 'Audit & consent: ', options: { bold: true } },
      { text: 'Transactional staff_audit_event (no PII/secrets); guardian consent required for minors; immediate withdrawal scrubbing.\n\n' },
      { text: 'Privacy, email, & a11y: ', options: { bold: true } },
      { text: 'Plain Privacy Policy + essential-only cookie notice; SES DKIM live (SPF/DMARC awaits SR&C domain); WCAG 2.2 AA tokens & keyboard nav.' },
    ],
    {
      x: rx + 0.22,
      y: 2.5,
      w: 5.4,
      h: 3.35,
      fontFace: FONT_BODY,
      fontSize: 13.5,
      color: C.INK,
      valign: 'top',
    }
  );
  addPlaceholderBox(s, rx + 0.22, 5.95, 5.4, 0.62, '[TEAM TO FILL: axe / WAVE WCAG 2.2 AA audit score]');

  addFooter(s, 7);
  addNotes(s, {
    time: '1:15',
    proves: 'Solomon Islands connectivity measurements, offline sync test, security/privacy/a11y/email auth',
    points: [
      'Every number on this slide is measured directly against our live site or verified in tests.',
      'We are upfront about our 1 MB budget: text pages and /field/ are well under 1 MB, while Home and About currently exceed 1 MB mainly because the new PNG logo alone is 425 KB—converting the logo and Home JPEGs to WebP brings them right back under budget.',
      'On trust: Cognito Email-OTP MFA, server-enforced roles, transactional audit logs, guardian consent checks, and HTTPS security headers are all live.',
    ],
    ifAsked: 'Why are SPF and DMARC not finished yet? Easy DKIM is verified on our temporary test domain (intex.lotholmstead.com), but SPF/DMARC alignment must be set on SR&C\'s own domain once they acquire one.',
  });
}

// ============================================================================
// SLIDE 8: AI FEATURES & HUMAN APPROVAL (0:45)
// ============================================================================
{
  const s = pptx.addSlide();
  s.background = { color: C.CREAM };
  addHeader(s, 'Human-in-the-Loop AI', 'AI saves staff time, and a person approves everything', { titleSize: 28 });

  // Left: Architecture & honest status
  addCard(s, MARGIN, 1.72, 6.25, 5.1, { accentTop: C.NAVY });
  s.addText('Three built features & strict guardrails', {
    x: MARGIN + 0.22,
    y: 1.9,
    w: 5.8,
    h: 0.38,
    fontFace: FONT_HEAD,
    fontSize: 19,
    bold: true,
    color: C.NAVY,
  });
  s.addText(
    [
      { text: '1. Inquiry triage (C4): ', options: { bold: true } },
      { text: 'Suggests type, pillar, queue, spam flag, & value hint.\n' },
      { text: '2. Reply drafting (C6): ', options: { bold: true } },
      { text: 'Unsent draft bound to (draft_id, revision, content_hash).\n' },
      { text: '3. Donor updates (C5): ', options: { bold: true } },
      { text: 'Admin-only drafts from approved field summaries.\n\n' },
      { text: 'Privacy boundary (S13): ', options: { bold: true } },
      { text: 'Amazon Bedrock (mistral.ministral-3-8b-instruct, us-west-2). Allowlisted labels only—zero names, emails, phones, free text, or unconsented photos.\n\n' },
      { text: 'Cost & fallback (C8): ', options: { bold: true } },
      { text: '~$0.08/mo (1,000 reqs). 8s timeout returns HTTP 503 manualFallback: true; manual CRM stays intact.' },
    ],
    {
      x: MARGIN + 0.22,
      y: 2.36,
      w: 5.8,
      h: 3.15,
      fontFace: FONT_BODY,
      fontSize: 13,
      color: C.INK,
      valign: 'top',
    }
  );
  // Honest production runtime callout
  s.addShape('roundRect', {
    x: MARGIN + 0.22,
    y: 5.74,
    w: 5.8,
    h: 0.9,
    rectRadius: 0.08,
    fill: { color: C.GREEN_SOFT },
    line: { color: C.GREEN_DARK, pt: 1 },
  });
  s.addText(
    'Production status (Dec 3 decision): Backend, approval locks, and 30-case evaluation are built & tested in repo; CRM AI panel was turned off in production UI to keep staff workflow simple.',
    {
      x: MARGIN + 0.34,
      y: 5.8,
      w: 5.56,
      h: 0.78,
      fontFace: FONT_BODY,
      fontSize: 12,
      bold: true,
      color: C.GREEN_DARK,
      valign: 'middle',
    }
  );

  // Right: 30-inquiry evaluation table
  const rx = MARGIN + 6.55;
  addCard(s, rx, 1.78, 5.48, 5.0, { accentTop: C.GREEN_DARK });
  s.addText('C9 30-Inquiry Bedrock Eval', {
    x: rx + 0.22,
    y: 1.94,
    w: 5.04,
    h: 0.42,
    fontFace: FONT_HEAD,
    fontSize: 19,
    bold: true,
    color: C.NAVY,
  });
  s.addText('30 synthetic, PII-free cases · 100% coverage · Dec 3, 2026', {
    x: rx + 0.22,
    y: 2.42,
    w: 5.04,
    h: 0.3,
    fontFace: FONT_BODY,
    fontSize: 12.5,
    color: C.MUTED,
  });

  const th = { fill: { color: C.NAVY }, color: C.PURE_WHITE, bold: true, fontFace: FONT_BODY, fontSize: 13, margin: [5, 8, 5, 8] };
  const td = (alt, bold = false) => ({ fill: { color: alt ? C.WHITE : 'FBF8F0' }, color: C.INK, bold, fontFace: FONT_BODY, fontSize: 13.5, margin: [5, 8, 5, 8] });

  s.addTable(
    [
      [{ text: 'Field evaluated', options: th }, { text: 'Correct', options: th }, { text: 'Accuracy', options: th }],
      [{ text: 'Spam detection', options: td(false, true) }, { text: '30 / 30', options: td(false) }, { text: '100.0%', options: { ...td(false, true), color: C.GREEN_DARK } }],
      [{ text: 'Pillar classification', options: td(true, true) }, { text: '28 / 30', options: td(true) }, { text: '93.3%', options: { ...td(true, true), color: C.GREEN_DARK } }],
      [{ text: 'Inquiry type', options: td(false, true) }, { text: '24 / 30', options: td(false) }, { text: '80.0%', options: td(false, true) }],
      [{ text: 'Owner queue', options: td(true, true) }, { text: '24 / 30', options: td(true) }, { text: '80.0%', options: td(true, true) }],
      [{ text: 'Value hint', options: td(false, true) }, { text: '17 / 30', options: td(false) }, { text: '56.7%', options: { ...td(false, true), color: '9B2C2C' } }],
    ],
    {
      x: rx + 0.22,
      y: 2.82,
      w: 5.04,
      colW: [2.44, 1.25, 1.35],
      border: { type: 'solid', pt: 1, color: C.BORDER },
      rowH: [0.42, 0.48, 0.48, 0.48, 0.48, 0.48],
    }
  );

  s.addText('Spam confusion: 2 TP, 28 TN, 0 FP, 0 FN.\n56.7% on value hint proves why human review before action is mandatory.', {
    x: rx + 0.22,
    y: 5.8,
    w: 5.04,
    h: 0.78,
    fontFace: FONT_BODY,
    fontSize: 13,
    color: C.MUTED,
    valign: 'middle',
  });

  addFooter(s, 8);
  addNotes(s, {
    time: '0:45',
    proves: 'AI guardrails, PII protection, 30-inquiry accuracy eval, cost, outage fallback, and honest runtime status',
    points: [
      'We built and tested all three AI features on Amazon Bedrock using Mistral 8B in us-west-2 at roughly 8 cents per month for 1,000 requests.',
      'Only sanitized labels leave our server—never names, emails, free text, or photos—and every draft requires human approval bound to its content hash.',
      'Our 30-inquiry test got 100% on spam and 93.3% on pillars, but only 56.7% on value hints—proving why a human must always decide.',
      'Honest status: the team disabled the CRM AI UI panel in production on December 3 to simplify the staff workflow, while keeping the tested API and approval tables ready to re-enable.',
    ],
    ifAsked: 'Why turn off the CRM AI panel in production? After testing the CRM workflow, staff preferred direct manual replies without extra clutter, and the brief allows disabling optional AI while preserving the verified evaluation and approval architecture.',
  });
}

// ============================================================================
// SLIDE 9: ARCHITECTURE & DATA DESIGN (1:30 — IS 404 & IS 402)
// ============================================================================
{
  const s = pptx.addSlide();
  s.background = { color: C.CREAM };
  addHeader(s, 'IS 404 Cloud Architecture & IS 402 Database', "How it's built and how it runs", { titleSize: 34 });

  // Left: Clean Multi-AZ AWS Architecture Diagram (native shapes)
  addCard(s, MARGIN, 1.78, 7.1, 5.0, { fill: C.WHITE, border: C.BORDER });
  s.addText('AWS us-west-2  ·  VPC 10.20.0.0/16 (vpc-…906e)', {
    x: MARGIN + 0.2,
    y: 1.9,
    w: 6.7,
    h: 0.3,
    fontFace: FONT_BODY,
    fontSize: 12.5,
    bold: true,
    color: C.NAVY,
  });

  // Top entry: Visitor -> DNS -> ALB
  s.addShape('roundRect', { x: MARGIN + 0.25, y: 2.28, w: 2.0, h: 0.65, rectRadius: 0.08, fill: { color: C.SAND }, line: { color: C.BORDER, pt: 1 } });
  s.addText('Visitors & Staff\nHTTPS 443 (80->301)', { x: MARGIN + 0.25, y: 2.28, w: 2.0, h: 0.65, fontFace: FONT_BODY, fontSize: 12, bold: true, color: C.NAVY, align: 'center', valign: 'middle' });

  s.addShape('rightArrow', { x: MARGIN + 2.32, y: 2.48, w: 0.32, h: 0.24, fill: { color: C.NAVY } });

  s.addShape('roundRect', { x: MARGIN + 2.7, y: 2.28, w: 4.15, h: 0.65, rectRadius: 0.08, fill: { color: C.NAVY } });
  s.addText('Application Load Balancer (ACM TLS)\nintex.3-08.is404.net · /api/health checks', { x: MARGIN + 2.7, y: 2.28, w: 4.15, h: 0.65, fontFace: FONT_BODY, fontSize: 12, bold: true, color: C.PURE_WHITE, align: 'center', valign: 'middle' });

  // AZ-A & AZ-B containers
  const drawAZ = (x, title, pubSub, privSub) => {
    s.addShape('roundRect', { x, y: 3.1, w: 3.22, h: 2.55, rectRadius: 0.08, fill: { color: 'F8FAFC' }, line: { color: C.BLUE, pt: 1, dashType: 'dash' } });
    s.addText(title, { x: x + 0.1, y: 3.16, w: 3.02, h: 0.26, fontFace: FONT_BODY, fontSize: 12, bold: true, color: C.BLUE });
    // Public subnet + EC2
    s.addShape('roundRect', { x: x + 0.14, y: 3.48, w: 2.94, h: 0.95, rectRadius: 0.06, fill: { color: C.GREEN_SOFT }, line: { color: C.GREEN_DARK, pt: 1 } });
    s.addText(`Public ${pubSub}\nBeanstalk EC2 (t3.micro)\nNode 22 · ALB SG port 80`, { x: x + 0.18, y: 3.5, w: 2.86, h: 0.9, fontFace: FONT_BODY, fontSize: 12, color: C.INK, align: 'center', valign: 'middle' });
    // Private DB subnet
    s.addShape('roundRect', { x: x + 0.14, y: 4.58, w: 2.94, h: 0.92, rectRadius: 0.06, fill: { color: C.BLUE_SOFT }, line: { color: C.BLUE, pt: 1 } });
    s.addText(`Private ${privSub}\nNo internet route\nPostgreSQL 5432 (App SG)`, { x: x + 0.18, y: 4.6, w: 2.86, h: 0.88, fontFace: FONT_BODY, fontSize: 12, color: C.NAVY, align: 'center', valign: 'middle' });
  };
  drawAZ(MARGIN + 0.22, 'AZ us-west-2a', '10.20.0.0/24', '10.20.10.0/24');
  drawAZ(MARGIN + 3.64, 'AZ us-west-2b', '10.20.1.0/24', '10.20.11.0/24');

  // Shared bottom AWS services strip
  const svcY = 5.8;
  const svcs = [
    ['Multi-AZ RDS', 'PostgreSQL (7-day backups)'],
    ['Secrets Manager', 'intex_app credentials'],
    ['Cognito MFA', 'Email-OTP staff auth'],
    ['GitHub OIDC', 'PR check -> EB deploy'],
  ];
  svcs.forEach(([t, sub], idx) => {
    const sx = MARGIN + 0.22 + idx * 1.68;
    s.addShape('roundRect', { x: sx, y: svcY, w: 1.58, h: 0.8, rectRadius: 0.06, fill: { color: C.NAVY } });
    s.addText(`${t}\n${sub}`, { x: sx + 0.05, y: svcY + 0.04, w: 1.48, h: 0.72, fontFace: FONT_BODY, fontSize: 12, color: C.PURE_WHITE, align: 'center', valign: 'middle' });
  });

  // Right: Security / Reliability / Scalability + 3NF Data Design
  const rx = MARGIN + 7.35;
  const rw = 4.68;
  addCard(s, rx, 1.78, rw, 5.0, { accentTop: C.GREEN_DARK });
  s.addText(
    [
      { text: 'Security\n', options: { bold: true, color: C.NAVY, fontSize: 15 } },
      { text: '• TLS at ALB; HTTP 80 redirects 301\n• Private RDS (no public IP); SG chaining\n• Secrets Manager + GitHub OIDC (no static keys)\n\n', options: { fontSize: 12.5 } },
      { text: 'Reliability\n', options: { bold: true, color: C.NAVY, fontSize: 15 } },
      { text: '• 2 Beanstalk targets across us-west-2a & 2b\n• Multi-AZ RDS + 7-day automated backups\n• /api/health & /api/db-health target checks\n\n', options: { fontSize: 12.5 } },
      { text: 'Scalability\n', options: { bold: true, color: C.NAVY, fontSize: 15 } },
      { text: '• Load-balanced Beanstalk spreads requests\n• PostgreSQL-backed sessions & rate limits (no sticky state)\n\n', options: { fontSize: 12.5 } },
      { text: '3NF Data Design (IS 402)\n', options: { bold: true, color: C.GREEN_DARK, fontSize: 15 } },
      { text: '• 22 core 3NF tables + 43 additive migration tables = 65 tables total (full ERD in Appendix A1)\n• Separate roles: intexadmin (DDL) vs. least-privilege intex_app (DML only)', options: { fontSize: 12.5 } },
    ],
    {
      x: rx + 0.2,
      y: 1.94,
      w: rw - 0.4,
      h: 4.72,
      fontFace: FONT_BODY,
      color: C.INK,
      valign: 'top',
    }
  );

  addFooter(s, 9);
  addNotes(s, {
    time: '1:30',
    proves: 'IS 404 Multi-AZ VPC/ALB/Beanstalk/RDS architecture, security/reliability/scalability, and IS 402 3NF schema & DB roles',
    points: [
      'We moved out of the excluded 10.10.0.0/16 lab VPC into a clean 10.20.0.0/16 VPC spanning two Availability Zones.',
      'Public HTTPS terminates on our ALB with an ACM certificate and 301 redirect; two t3.micro Beanstalk instances sit behind it and talk to a private Multi-AZ PostgreSQL instance on port 5432.',
      'Sessions, rate limits, and notification outbox live in PostgreSQL so instances stay stateless.',
      'Our 3NF database starts with 22 core base tables and grows cleanly through 38 additive migrations to 65 tables, using intexadmin for migrations and least-privilege intex_app for runtime queries.',
    ],
    ifAsked: 'Have you load-tested scaling? No—our scalability statement describes the stateless load-balanced topology, not a formal load test.',
  });
}

// ============================================================================
// SLIDE 10: OWNERSHIP, BUILD VS BUY, & COSTS (1:00)
// ============================================================================
{
  const s = pptx.addSlide();
  s.background = { color: C.CREAM };
  addHeader(s, 'Operations, Costs & Ownership', 'What SR&C owns and what it costs to run', { titleSize: 34 });

  const th = { fill: { color: C.NAVY }, color: C.PURE_WHITE, bold: true, fontFace: FONT_BODY, fontSize: 13.5, margin: [6, 10, 6, 10] };
  const td = (alt, bold = false) => ({ fill: { color: alt ? C.WHITE : 'FBF8F0' }, color: C.INK, bold, fontFace: FONT_BODY, fontSize: 13.5, margin: [6, 10, 6, 10] });

  s.addTable(
    [
      [
        { text: 'Capability', options: th },
        { text: 'Options compared', options: th },
        { text: 'Chosen approach', options: th },
        { text: 'Why', options: th },
      ],
      [
        { text: 'CRM', options: td(false, true) },
        { text: 'Build in PERN vs. SuiteCRM vs. HubSpot ($60/mo / 3 seats)', options: td(false) },
        { text: 'Build in PERN', options: { ...td(false, true), color: C.GREEN_DARK } },
        { text: 'Zero extra SaaS fee; one audit & consent boundary in PostgreSQL', options: td(false) },
      ],
      [
        { text: 'Site management', options: td(true, true) },
        { text: 'Build in PERN vs. Strapi ($45/mo) vs. Contentful ($300+/mo)', options: td(true) },
        { text: 'Build in PERN', options: { ...td(true, true), color: C.GREEN_DARK } },
        { text: 'Keeps approved-field-data rules & 3-role drafts inside one DB', options: td(true) },
      ],
      [
        { text: 'Transactional email', options: td(false, true) },
        { text: 'Build MTA vs. Amazon SES ($0.32 / 2k msgs) vs. SendGrid ($19.95/mo)', options: td(false) },
        { text: 'Configure SES', options: { ...td(false, true), color: C.BLUE } },
        { text: 'Lowest cost, native AWS IAM, avoids operating an outbound mail server', options: td(false) },
      ],
    ],
    {
      x: MARGIN,
      y: 1.75,
      w: SLIDE_W - MARGIN * 2,
      colW: [1.9, 3.6, 1.85, 4.68],
      border: { type: 'solid', pt: 1, color: C.BORDER },
      rowH: [0.46, 0.72, 0.72, 0.72],
    }
  );

  // Bottom left: Cost & Ownership
  addCard(s, MARGIN, 4.55, 6.45, 2.28, { accentTop: C.NAVY });
  s.addText('Monthly AWS cost & account ownership', {
    x: MARGIN + 0.2,
    y: 4.72,
    w: 6.05,
    h: 0.36,
    fontFace: FONT_HEAD,
    fontSize: 18,
    bold: true,
    color: C.NAVY,
  });
  s.addText(
    '• Drivers: 2× t3.micro EC2, ALB, Multi-AZ RDS, Secrets, Cognito, SES; Nov shared student acct was $25.99 (incl. CougarCalc).\n• Ownership: Lot owns AWS acct; is404.net is class-owned; SR&C needs its own domain (~$16/yr), AWS acct, & budget.',
    {
      x: MARGIN + 0.2,
      y: 5.1,
      w: 6.05,
      h: 0.96,
      fontFace: FONT_BODY,
      fontSize: 12.2,
      color: C.INK,
      valign: 'top',
    }
  );
  addPlaceholderBox(s, MARGIN + 0.2, 6.18, 6.05, 0.5, '[TEAM TO FILL: Final isolated monthly AWS cost range ($X–$Y/mo)]');

  // Bottom right: Backups & Tested Restore
  const rx = MARGIN + 6.72;
  addCard(s, rx, 4.55, 5.31, 2.28, { accentTop: C.GREEN_DARK });
  s.addText('Daily backups & tested restore (S15)', {
    x: rx + 0.2,
    y: 4.72,
    w: 4.91,
    h: 0.36,
    fontFace: FONT_HEAD,
    fontSize: 18,
    bold: true,
    color: C.NAVY,
  });
  s.addText(
    '• Automated daily RDS backups with 7-day retention (13:29–13:59 UTC).\n• Verified Dec 2 (PR #72): restored snapshot intex-r12-s15-verify-20261202 into isolated private RDS instance.\n• Confirmed 39 tables, 39 intex_app grants, 3 pillars, and 5 support types matched, then deleted the temporary recovery DB.',
    {
      x: rx + 0.2,
      y: 5.14,
      w: 4.91,
      h: 1.55,
      fontFace: FONT_BODY,
      fontSize: 13,
      color: C.INK,
      valign: 'top',
    }
  );

  addFooter(s, 10);
  addNotes(s, {
    time: '1:00',
    proves: 'Build vs. buy analysis, AWS monthly cost drivers & ownership, and S15 tested backup restore',
    points: [
      'Building our focused CRM and site editor inside PERN saves over $360/month in HubSpot and Contentful licenses while keeping one consent and audit boundary.',
      'For email, configuring Amazon SES avoids running our own mail server at about 32 cents per 2,000 messages.',
      'We are clear on ownership: SR&C does not yet own an AWS account, domain, or approved monthly budget—those are handoff prerequisites rather than hidden assumptions.',
      'And backups are not just turned on—we proved recovery on December 2 by restoring a snapshot into an isolated RDS instance, verifying tables and grants, and cleaning it up.',
    ],
    ifAsked: 'Why is the $15 AWS budget alert not our budget target? Because that is an automated alert on Lot\'s shared student account (which also runs CougarCalc), not an operating budget approved by SR&C.',
  });
}

// ============================================================================
// SLIDE 11: HONEST STATUS & HANDOFF (1:15)
// ============================================================================
{
  const s = pptx.addSlide();
  s.background = { color: C.CREAM };
  addHeader(s, 'Honest Readiness & Handoff', "What's finished, what's waiting on SR&C, and what's rough", { titleSize: 27 });

  const cols = [
    {
      title: 'Finished & verified',
      accent: C.GREEN_DARK,
      items: [
        'Public site live over HTTPS at intex.3-08.is404.net (Home, About, Businesses, University, Updates, Contact, Accountability, Privacy)',
        'Cognito Email-OTP MFA, 3 roles + Super Admin, CSRF, transactional audit log',
        'CRM, named Website drafts + rollback, Businesses, University rubrics/milestones, Updates',
        'Android offline SQLite sync, S11 conflict queue, Multi-AZ R12 & S15 backup restore',
      ],
    },
    {
      title: 'Built, waiting on SR&C',
      accent: C.GOLD,
      items: [
        'SR&C-owned domain, AWS account, & confirmed monthly budget',
        'Founder/board bios, confirmed partners, named staff contact, & legal/annual reports',
        'Real business launch dates, headcounts, & financials (currently honest nulls)',
        'Real university problems (samples hidden in prod), funding range/deadlines, & replacing 4 labeled sample updates',
      ],
    },
    {
      title: 'Known rough edges & next steps',
      accent: C.NAVY,
      items: [
        'Compress 425 KB PNG logo & Home JPEGs so photo pages drop below 1 MB on 3G',
        'Complete SES SPF & DMARC alignment once SR&C acquires its sender domain',
        'Retire legacy parallel AWS stack after cutover & verify migrations 034–038 in prod',
        'Run real-device Android 10-report photo soak (M23); resumable S3 photo upload (M21) deferred',
      ],
    },
  ];

  const cw = 3.84;
  const cgap = 0.25;
  cols.forEach((col, i) => {
    const x = MARGIN + i * (cw + cgap);
    addCard(s, x, 1.75, cw, 4.18, { accentTop: col.accent });
    s.addText(col.title, {
      x: x + 0.18,
      y: 1.94,
      w: cw - 0.36,
      h: 0.42,
      fontFace: FONT_HEAD,
      fontSize: 19,
      bold: true,
      color: C.NAVY,
    });
    s.addText(col.items.map((it) => `• ${it}`).join('\n\n'), {
      x: x + 0.18,
      y: 2.42,
      w: cw - 0.36,
      h: 3.38,
      fontFace: FONT_BODY,
      fontSize: 12.8,
      color: C.INK,
      valign: 'top',
    });
  });

  // Bottom handoff sign-off strip
  addCard(s, MARGIN, 6.1, SLIDE_W - MARGIN * 2, 0.82, { fill: C.NAVY, border: C.NAVY });
  s.addText(
    'Handoff docs ready (README.md · docs/RUNBOOK.md · Admin guide)   |   Sign-off test: an SR&C staff member publishes an update, approves a field entry, and exports the CRM with zero developer help.',
    {
      x: MARGIN + 0.24,
      y: 6.16,
      w: SLIDE_W - MARGIN * 2 - 0.48,
      h: 0.7,
      fontFace: FONT_BODY,
      fontSize: 14,
      bold: true,
      color: C.PURE_WHITE,
      valign: 'middle',
    }
  );

  addFooter(s, 11);
  addNotes(s, {
    time: '1:15',
    proves: 'Honest status separation (finished vs waiting on client vs known issues) & handoff sign-off test',
    points: [
      'We separate what is finished in code from what waits on SR&C decisions and what still needs engineering polish.',
      'Zero sample records pose as real: sample university problems are excluded automatically in production, and the 4 sample updates have a one-click Admin removal button.',
      'Handoff is not done when we hand over a README—it is done when an SR&C staff member publishes an update, approves a field entry, and exports the CRM without calling a developer.',
    ],
    ifAsked: 'Which migrations are still pending on production? Migrations through 037 (including offline conflicts) were applied during sprint cutovers; migration 034 (Businesses/Rubrics/Updates tables) and 035/038 have clean fallbacks and should be confirmed on intex-postgres-r12 at release.',
  });
}

// ============================================================================
// SLIDE 12: AI DISCLOSURE & CLOSE (0:45)
// ============================================================================
{
  const s = pptx.addSlide();
  s.background = { color: C.CREAM };
  addHeader(s, 'Transparency & Closing', 'How we used AI, and how we checked the result', { titleSize: 34 });

  // Left card: What AI did
  addCard(s, MARGIN, 1.78, 5.85, 3.35, { accentTop: C.BLUE });
  s.addText('What AI tools helped with', {
    x: MARGIN + 0.22,
    y: 1.98,
    w: 5.4,
    h: 0.4,
    fontFace: FONT_HEAD,
    fontSize: 20,
    bold: true,
    color: C.NAVY,
  });
  s.addText(
    '• Antigravity (coding agent): scaffolded UI components, Express routes, SQL migrations, tests, and presentation build scripts from our specifications.\n• Claude: drafted structured prompts, edited public copy for plain tone, explored logo concepts, and helped troubleshoot Git merges.\n• No private beneficiary data, secrets, or unconsented photos were ever shared with AI tools.',
    {
      x: MARGIN + 0.22,
      y: 2.45,
      w: 5.4,
      h: 2.0,
      fontFace: FONT_BODY,
      fontSize: 13.5,
      color: C.INK,
      valign: 'top',
    }
  );
  addPlaceholderBox(s, MARGIN + 0.22, 4.48, 5.4, 0.5, '[TEAM TO FILL: Confirm & adjust per-member AI tool list]');

  // Right card: What we did & how we verified
  const rx = MARGIN + 6.18;
  addCard(s, rx, 1.78, 5.85, 3.35, { accentTop: C.GREEN_DARK });
  s.addText('What our team owned & verified', {
    x: rx + 0.22,
    y: 1.98,
    w: 5.4,
    h: 0.4,
    fontFace: FONT_HEAD,
    fontSize: 20,
    bold: true,
    color: C.NAVY,
  });
  s.addText(
    '• Owned every requirement decision, 3NF database design, AWS VPC/Beanstalk/RDS/Cognito topology, security boundary, and live demo.\n• Verified every change with 136+ automated unit/route tests, 154 disposable PostgreSQL tests, PR diff inspection, live HTTPS/header probes, and mobile/desktop browser audits.\n• Treated AI output as draft code—never as proof of correctness or human review.',
    {
      x: rx + 0.22,
      y: 2.45,
      w: 5.4,
      h: 2.5,
      fontFace: FONT_BODY,
      fontSize: 13.5,
      color: C.INK,
      valign: 'top',
    }
  );

  // Warm navy closing band with adult cafe team photo (native 844x540 -> 2.35 x 1.50 in)
  addCard(s, MARGIN, 5.3, SLIDE_W - MARGIN * 2, 1.58, { fill: C.NAVY, border: C.NAVY });
  s.addImage({
    path: ASSETS.cafeTeam,
    x: MARGIN + 9.55,
    y: 5.34,
    w: 2.35,
    h: 1.5,
    sizing: { type: 'cover', w: 2.35, h: 1.5 },
    altText: 'Solomon Rise and Care adult team members meeting around a wooden table in Honiara',
  });
  s.addText('Thank you — we welcome your questions.', {
    x: MARGIN + 0.3,
    y: 5.48,
    w: 9.0,
    h: 0.58,
    fontFace: FONT_HEAD,
    fontSize: 27,
    bold: true,
    color: C.PURE_WHITE,
  });
  s.addText(
    '"Uplift families in the Solomon Islands by bridging the gap between need and opportunity, with dignity, faith and self-reliance."  — Solomon Rise & Care Association',
    {
      x: MARGIN + 0.3,
      y: 6.1,
      w: 9.0,
      h: 0.64,
      fontFace: FONT_BODY,
      fontSize: 13.5,
      italic: true,
      color: C.CREAM,
    }
  );

  addFooter(s, 12);
  addNotes(s, {
    time: '0:45',
    proves: 'Required AI-use disclosure and warm client-focused close',
    points: [
      'We used AI deliberately as an accelerator—not a shortcut around engineering judgment.',
      'We defined the requirements, database normalization, AWS security boundaries, and acceptance tests ourselves, and verified everything with 154 PostgreSQL tests and live production checks.',
      'Thank you for your time—any member of our team is ready to answer your questions on any part of the system.',
    ],
    ifAsked: 'Did AI catch bugs or introduce them? Both—AI accelerated boilerplate and tests, and our human code reviews and live probes caught real issues like PNG asset weight, migration numbering collisions, and missing CSP/header guards.',
  });
}

// ============================================================================
// APPENDIX DIVIDER
// ============================================================================
{
  const s = pptx.addSlide();
  s.background = { color: C.NAVY };
  s.addText('TECHNICAL HANDOFF & BACKUP EVIDENCE', {
    x: MARGIN,
    y: 2.45,
    w: 11,
    h: 0.38,
    fontFace: FONT_BODY,
    fontSize: 14,
    bold: true,
    color: C.GOLD,
    charSpacing: 1.4,
  });
  s.addText('Appendix (A1 – A9)', {
    x: MARGIN,
    y: 2.9,
    w: 11,
    h: 1.0,
    fontFace: FONT_HEAD,
    fontSize: 44,
    bold: true,
    color: C.PURE_WHITE,
  });
  s.addText('A1 ERD & 3NF Schema  ·  A2 Full Problem/Solution Matrix  ·  A3 DB Roles & Grants  ·  A4 Monthly Costs\nA5 Test & Page-Weight Evidence  ·  A6 Live Demo Backup Screenshots  ·  A7 Traffic & Runbook  ·  A8 Scrum  ·  A9 Q&A Cheat Sheet', {
    x: MARGIN,
    y: 4.1,
    w: 11.8,
    h: 1.1,
    fontFace: FONT_BODY,
    fontSize: 16,
    color: C.CREAM,
  });
  addNotes(s, {
    time: 'Reference only (Q&A)',
    proves: 'Organized technical appendix for judge Q&A and demo fallback',
    points: ['Jump to any appendix slide during Q&A or if venue Wi-Fi fails during the demo.'],
    ifAsked: 'Is every appendix figure backed by repo evidence? Yes—any unmeasured figure is explicitly flagged in bright yellow.',
  });
}

// ============================================================================
// A1: FULL ERD & 3NF SCHEMA
// ============================================================================
{
  const s = pptx.addSlide();
  s.background = { color: C.CREAM };
  addHeader(s, 'Appendix A1 · IS 402 Data Model', 'Normalized 3NF schema (65 tables, 5 domains)', { titleSize: 28 });

  // Left: Domain summary
  addCard(s, MARGIN, 1.75, 5.15, 5.05, { accentTop: C.NAVY });
  s.addText(
    [
      { text: '1. Reference & Staff (9 tables)\n', options: { bold: true, color: C.NAVY } },
      { text: 'pillar, support_type, country_state, organization, staff_user (+ super_admin), staff_session, staff_oauth_attempt, staff_login_rate_attempt, staff_audit_event\n\n' },
      { text: '2. CRM & Inquiries (12 tables)\n', options: { bold: true, color: C.NAVY } },
      { text: 'supporter, inquiry, supporter_note, supporter_contact, inquiry_pillar, inquiry_support_type, inquiry_donor_detail, inquiry_university_detail, inquiry_rate_attempt, crm_note_draft, inquiry_notification_outbox, ai_triage_proposal / ai_draft / ai_approval\n\n' },
      { text: '3. Field Reports & Offline Sync (14 tables)\n', options: { bold: true, color: C.NAVY } },
      { text: 'project_or_business, field_entry, metric_type, entry_type_metric, field_entry_metric, entry_photo, entry_person_consent, field_entry_review, field_entry_pillar, mobile_field_reports, mobile_field_report_audit, mobile_report_photo, mobile_field_report_conflict, mobile_field_report_edit_receipt\n\n' },
      { text: '4. Businesses, University & Website (27 tables)\n', options: { bold: true, color: C.NAVY } },
      { text: 'business*, university_problem*, university_application*, review_rubric*, website_page_*, website_story, website_update*' },
    ],
    {
      x: MARGIN + 0.18,
      y: 1.9,
      w: 4.8,
      h: 4.8,
      fontFace: FONT_BODY,
      fontSize: 12,
      color: C.INK,
      valign: 'top',
    }
  );

  // Right: Placeholder for Bryce's full ERD PNG
  addPlaceholderBox(
    s,
    MARGIN + 5.4,
    1.75,
    6.63,
    5.05,
    "[TEAM TO FILL: Insert high-resolution PNG of Bryce's full 3NF ERD\nfrom Google Drive / R6-R7 normalization workbook\n(link in db/bootstrap/README.md)\n\nKey 3NF constraints verified in db/bootstrap/verify.sql:\n• Duplicate offline report IDs rejected\n• Consent attached to wrong report photo rejected\n• Minor consent without guardian rejected\n• Incompatible entry-type/metric pair rejected]"
  );

  addFooter(s, 'A1');
  addNotes(s, {
    time: 'Q&A reference',
    proves: 'IS 402 3NF normalization & ERD',
    points: ['22 core base tables in db/bootstrap/create.sql plus 43 additive tables across migrations 001–038 = 65 tables total. Replace the yellow box with Bryce\'s exported ERD PNG before presenting.'],
    ifAsked: 'How do you enforce 3NF and data integrity in SQL? Surrogate identity PKs, explicit foreign keys, lookup tables (pillar, business_status, metric_type), junction tables (inquiry_pillar, university_problem_skill), and CHECK constraints for guardian consent.',
  });
}

// ============================================================================
// A2: FULL PROBLEM / SOLUTION MATRIX
// ============================================================================
{
  const s = pptx.addSlide();
  s.background = { color: C.CREAM };
  addHeader(s, 'Appendix A2 · IS 401 Discovery', 'Full problem / solution matrix & scope discipline', { titleSize: 30 });

  const th = { fill: { color: C.NAVY }, color: C.PURE_WHITE, bold: true, fontFace: FONT_BODY, fontSize: 12.5, margin: [4, 8, 4, 8] };
  const td = (alt, bold = false) => ({ fill: { color: alt ? C.WHITE : 'FBF8F0' }, color: C.INK, bold, fontFace: FONT_BODY, fontSize: 12, margin: [4, 8, 4, 8] });

  s.addTable(
    [
      [{ text: 'Problem / Request', options: th }, { text: 'Built solution', options: th }, { text: 'Status / Scope decision', options: th }],
      [{ text: 'Unverified public numbers', options: td(false, true) }, { text: 'Approved-only PostgreSQL projections + town-level Leaflet map', options: td(false) }, { text: 'Shipped (M6, M22)', options: td(false) }],
      [{ text: 'No online donation solicitation', options: td(true, true) }, { text: 'Conversation-first Contact form with rate limits & retry key', options: td(true) }, { text: 'Shipped (M12, S6)', options: td(true) }],
      [{ text: 'Slow 3G & costly mobile data', options: td(false, true) }, { text: 'Progressive video off on 3G/Save-Data; lean React bundle', options: td(false) }, { text: 'Core shipped; logo/photo compress open', options: td(false) }],
      [{ text: 'Offline rural field capture', options: td(true, true) }, { text: 'Expo Android SQLite queue + idempotent sync + S11 conflicts', options: td(true) }, { text: 'Core + S11 shipped; M23 soak open', options: td(true) }],
      [{ text: 'Non-developer site updates', options: td(false, true) }, { text: 'Named page drafts, diff preview, 1-click rollback, Updates/Biz/Uni tabs', options: td(false) }, { text: 'Shipped (M15, M16, 029, 034, 035)', options: td(false) }],
      [{ text: 'Slow supporter follow-up', options: td(true, true) }, { text: 'PERN CRM + overdue tracker + SES outbox acknowledgments', options: td(true) }, { text: 'CRM live; SES awaits SR&C domain', options: td(true) }],
      [{ text: 'Staff time on inquiry triage', options: td(false, true) }, { text: 'Bedrock AI triage/drafts with PII allowlist & human approval', options: td(false) }, { text: 'Tested (C9); UI disabled in prod', options: td(false) }],
      [{ text: 'Resumable photo transfer / Excel import', options: td(true, true) }, { text: 'Evaluated effort & maintenance risk in C11 PO review', options: td(true) }, { text: 'Explicitly deferred post-handoff', options: td(true) }],
    ],
    {
      x: MARGIN,
      y: 1.72,
      w: SLIDE_W - MARGIN * 2,
      colW: [3.1, 5.5, 3.43],
      border: { type: 'solid', pt: 1, color: C.BORDER },
      rowH: [0.4, 0.56, 0.56, 0.56, 0.56, 0.56, 0.56, 0.56, 0.56],
    }
  );

  addFooter(s, 'A2');
  addNotes(s, {
    time: 'Q&A reference',
    proves: 'Full IS 401 problem/solution matrix & C11 PO scope discipline',
    points: ['Pulls directly from DECISIONS.md and docs/C11_IMPROVEMENTS_AND_PRODUCT_GOAL_DRAFT.md.'],
    ifAsked: 'Why defer resumable S3 photo transfer (M21) and Excel import? PO scope review on Dec 3 kept stability and security ahead of high-maintenance features right before handoff.',
  });
}

// ============================================================================
// A3: DATABASE ROLES & GRANTS
// ============================================================================
{
  const s = pptx.addSlide();
  s.background = { color: C.CREAM };
  addHeader(s, 'Appendix A3 · IS 404 & IS 402 Security', 'Database roles and least-privilege PostgreSQL grants', { titleSize: 30 });

  addCard(s, MARGIN, 1.8, 5.85, 4.9, { accentTop: C.NAVY });
  s.addText('Role 1: intexadmin (Administrative DDL)', {
    x: MARGIN + 0.22,
    y: 2.0,
    w: 5.4,
    h: 0.45,
    fontFace: FONT_HEAD,
    fontSize: 20,
    bold: true,
    color: C.NAVY,
  });
  s.addText(
    '• Purpose: Controlled schema bootstrap (create.sql, reference.sql) and numbered migrations (001–038) via AWS SSM / authorized operator connection.\n\n• Privileges: Owns public schema objects, tables, sequences, constraints, and default grant statements.\n\n• Boundary: Never used by the Elastic Beanstalk runtime web server; credentials managed in AWS RDS Secrets Manager.',
    {
      x: MARGIN + 0.22,
      y: 2.55,
      w: 5.4,
      h: 3.9,
      fontFace: FONT_BODY,
      fontSize: 15,
      color: C.INK,
      valign: 'top',
    }
  );

  const rx = MARGIN + 6.18;
  addCard(s, rx, 1.8, 5.85, 4.9, { accentTop: C.GREEN_DARK });
  s.addText('Role 2: intex_app (Runtime Least Privilege)', {
    x: rx + 0.22,
    y: 2.0,
    w: 5.4,
    h: 0.45,
    fontFace: FONT_HEAD,
    fontSize: 20,
    bold: true,
    color: C.GREEN_DARK,
  });
  s.addText(
    '• Purpose: Exclusive runtime database role used by intex-r12-production Elastic Beanstalk Node.js instances.\n\n• Grants: Explicit DML only (SELECT, INSERT, UPDATE, DELETE) on application tables plus USAGE/SELECT on identity sequences.\n\n• Restrictions: No schema CREATE, no DROP/ALTER DDL, no superuser access; credentials injected via AWS Secrets Manager (intex/r12/app-db-secret-…).\n\n• Verified in PR #72 & S15 restore (39 granted tables at R12 baseline; per-migration grants documented for 037/038).',
    {
      x: rx + 0.22,
      y: 2.55,
      w: 5.4,
      h: 3.9,
      fontFace: FONT_BODY,
      fontSize: 14.5,
      color: C.INK,
      valign: 'top',
    }
  );

  addFooter(s, 'A3');
  addNotes(s, {
    time: 'Q&A reference',
    proves: 'IS 404 database role separation and least-privilege grants',
    points: ['Separation ensures even a compromised web process cannot drop tables or alter schema.'],
    ifAsked: 'How do new migrations get granted to intex_app? Operator applies migrations as intexadmin and verifies default privileges or explicit GRANT SELECT, INSERT, UPDATE, DELETE to intex_app (as documented for migrations 037 and 038).',
  });
}

// ============================================================================
// A4: MONTHLY COST BREAKDOWN & ASSUMPTIONS
// ============================================================================
{
  const s = pptx.addSlide();
  s.background = { color: C.CREAM };
  addHeader(s, 'Appendix A4 · M24 & S14 Economics', 'Monthly AWS cost drivers & observed spend', { titleSize: 30 });

  const th = { fill: { color: C.NAVY }, color: C.PURE_WHITE, bold: true, fontFace: FONT_BODY, fontSize: 13, margin: [5, 8, 5, 8] };
  const td = (alt, bold = false) => ({ fill: { color: alt ? C.WHITE : 'FBF8F0' }, color: C.INK, bold, fontFace: FONT_BODY, fontSize: 12.5, margin: [5, 8, 5, 8] });

  s.addTable(
    [
      [{ text: 'Service / Resource', options: th }, { text: 'Verified R12 Configuration', options: th }, { text: 'Cost Driver / Published Rate', options: th }],
      [{ text: 'Elastic Beanstalk + EC2', options: td(false, true) }, { text: 'intex-r12-production · 2× t3.micro across 2 AZs + 2× 8 GB gp3 EBS', options: td(false) }, { text: 'EB $0 fee; EC2 hours, EBS GB-mo, public IPv4 hours', options: td(false) }],
      [{ text: 'Application Load Balancer', options: td(true, true) }, { text: 'Public ALB across 2 subnets + free us-west-2 ACM TLS cert', options: td(true) }, { text: 'ALB hourly rate + LCU usage; ACM cert $0', options: td(true) }],
      [{ text: 'RDS PostgreSQL (Multi-AZ)', options: td(false, true) }, { text: 'intex-postgres-r12 · private Multi-AZ db.t4g.micro · 7-day backups', options: td(false) }, { text: '2× Single-AZ compute hours + storage + CloudWatch logs', options: td(false) }],
      [{ text: 'Secrets Manager + Cognito', options: td(true, true) }, { text: 'RDS-managed secret + intex_app secret; Cognito Essentials pool', options: td(true) }, { text: 'Per-secret/month + Cognito MAU free tier for small staff', options: td(true) }],
      [{ text: 'Amazon SES + Bedrock (opt)', options: td(false, true) }, { text: 'SES Essentials outbound; Bedrock Mistral 8B (us-west-2)', options: td(false) }, { text: 'SES $0.32/mo (2k msgs); Bedrock ~$0.08/mo (1k reqs, if enabled)', options: td(false) }],
      [{ text: 'Domain & Route 53 (future)', options: td(true, true) }, { text: 'Currently free class hostname intex.3-08.is404.net', options: td(true) }, { text: '~$16/year .org registration + $0.50/mo Route 53 hosted zone', options: td(true) }],
    ],
    {
      x: MARGIN,
      y: 1.72,
      w: SLIDE_W - MARGIN * 2,
      colW: [2.85, 4.9, 4.28],
      border: { type: 'solid', pt: 1, color: C.BORDER },
      rowH: [0.42, 0.56, 0.56, 0.56, 0.56, 0.56, 0.56],
    }
  );

  s.addText(
    'Observed Nov 2026 shared student account spend: $25.99 gross (includes separate CougarCalc lab—not an INTEX-only total). Retiring the legacy rollback stack removes duplicate EC2/RDS billing.',
    {
      x: MARGIN,
      y: 5.62,
      w: SLIDE_W - MARGIN * 2,
      h: 0.52,
      fontFace: FONT_BODY,
      fontSize: 13,
      color: C.MUTED,
    }
  );
  addPlaceholderBox(s, MARGIN, 6.22, SLIDE_W - MARGIN * 2, 0.62, '[TEAM TO FILL: Final isolated SR&C monthly cost range (low–high USD/mo) & AWS Pricing Calculator assumptions from Lot R16 PDF]');

  addFooter(s, 'A4');
  addNotes(s, {
    time: 'Q&A reference',
    proves: 'IS 404 monthly cost breakdown and transparent assumptions',
    points: ['All rates come from docs/COSTS_AND_OWNERSHIP.md, docs/BUILD_CONFIGURE_BUY.md, and docs/AI_SERVICE_AND_APPROVAL_DRAFT.md.'],
    ifAsked: 'How could SR&C lower monthly AWS cost? After cutover, retire the legacy stack; if budget is tight, drop Beanstalk minimum instances to 1 (still ALB-fronted across 2 AZs) or Single-AZ RDS with 7-day automated backups.',
  });
}

// ============================================================================
// A5: TEST RESULTS & LIVE PAGE WEIGHTS
// ============================================================================
{
  const s = pptx.addSlide();
  s.background = { color: C.CREAM };
  addHeader(s, 'Appendix A5 · Verification Evidence', 'Automated test coverage, offline sync, and live page weights', { titleSize: 25 });

  // Left: Automated test & offline summary
  addCard(s, MARGIN, 1.75, 5.55, 5.05, { accentTop: C.GREEN_DARK });
  s.addText('Verified test suites (STATUS.md)', {
    x: MARGIN + 0.2,
    y: 1.94,
    w: 5.15,
    h: 0.4,
    fontFace: FONT_HEAD,
    fontSize: 19,
    bold: true,
    color: C.NAVY,
  });
  s.addText(
    '• Unit & route suite (npm test): 136 runnable tests passing (auth, CSRF, role denials, audit rollback, inquiry rate limits, updates, rubrics, businesses, security headers).\n• Disposable PostgreSQL suite: 154 tests passing on Windows (incl. revision-aware Android edit sync & S11 conflicts).\n• Offline 10-report rehearsal: 10 synthetic reports + 10 photos submitted and replayed—10 reports & 10 attachments visible to staff, 0 lost, 0 duplicated.\n• C9 Bedrock 30-case eval: 100% spam, 93.3% pillar, 80% type/queue, 56.7% value hint.\n• Expo Android app: ESLint, TypeScript --noEmit, and web export passing.',
    {
      x: MARGIN + 0.2,
      y: 2.4,
      w: 5.15,
      h: 3.3,
      fontFace: FONT_BODY,
      fontSize: 13,
      color: C.INK,
      valign: 'top',
    }
  );
  addPlaceholderBox(s, MARGIN + 0.2, 5.82, 5.15, 0.8, '[TEAM TO FILL: Lighthouse mobile Perf/A11y/Best Practices/SEO scores & axe check summary]');

  // Right: Live measured page weights table (Dec 4, 2026)
  const rx = MARGIN + 5.8;
  addCard(s, rx, 1.75, 6.23, 5.05, { accentTop: C.BLUE });
  s.addText('Live transfer weights (Dec 4, 2026)', {
    x: rx + 0.2,
    y: 1.94,
    w: 5.83,
    h: 0.4,
    fontFace: FONT_HEAD,
    fontSize: 18,
    bold: true,
    color: C.NAVY,
  });

  const th = { fill: { color: C.NAVY }, color: C.PURE_WHITE, bold: true, fontFace: FONT_BODY, fontSize: 12.5, margin: [4, 7, 4, 7] };
  const td = (alt, color = C.INK, bold = false) => ({ fill: { color: alt ? C.WHITE : 'FBF8F0' }, color, bold, fontFace: FONT_BODY, fontSize: 12.5, margin: [4, 7, 4, 7] });

  s.addTable(
    [
      [{ text: 'Route', options: th }, { text: 'Mobile 390px', options: th }, { text: 'Desktop 1440px', options: th }, { text: '<1 MB?', options: th }],
      [{ text: '/field/', options: td(false, C.INK, true) }, { text: '436 KB', options: td(false) }, { text: '436 KB', options: td(false) }, { text: 'Yes', options: td(false, C.GREEN_DARK, true) }],
      [{ text: '/privacy & /accountability', options: td(true, C.INK, true) }, { text: '952 KB', options: td(true) }, { text: '952 KB', options: td(true) }, { text: 'Yes', options: td(true, C.GREEN_DARK, true) }],
      [{ text: '/contact (Slow 3G: 21.9s)', options: td(false, C.INK, true) }, { text: '953 KB', options: td(false) }, { text: '953 KB', options: td(false) }, { text: 'Yes', options: td(false, C.GREEN_DARK, true) }],
      [{ text: '/university-projects', options: td(true, C.INK, true) }, { text: '953 KB', options: td(true) }, { text: '953 KB', options: td(true) }, { text: 'Yes', options: td(true, C.GREEN_DARK, true) }],
      [{ text: '/businesses', options: td(false, C.INK, true) }, { text: '1,058 KB', options: td(false) }, { text: '1,069 KB', options: td(false) }, { text: 'Over', options: td(false, '9B2C2C', true) }],
      [{ text: '/about (Slow 3G: 32.3s)', options: td(true, C.INK, true) }, { text: '1,229 KB', options: td(true) }, { text: '1,243 KB', options: td(true) }, { text: 'Over', options: td(true, '9B2C2C', true) }],
      [{ text: '/ (Home + OSM tiles)', options: td(false, C.INK, true) }, { text: '1,739 KB', options: td(false) }, { text: '2,622 KB', options: td(false) }, { text: 'Over', options: td(false, '9B2C2C', true) }],
    ],
    {
      x: rx + 0.2,
      y: 2.42,
      w: 5.83,
      colW: [2.33, 1.25, 1.35, 0.9],
      border: { type: 'solid', pt: 1, color: C.BORDER },
      rowH: [0.4, 0.42, 0.42, 0.42, 0.42, 0.42, 0.42, 0.42],
    }
  );

  s.addText('Note: 425 KB logo-color.png accounts for ~45% of text-page weight; compressing it to SVG/WebP drops /businesses & /about under 1 MB immediately.', {
    x: rx + 0.2,
    y: 5.9,
    w: 5.83,
    h: 0.72,
    fontFace: FONT_BODY,
    fontSize: 12,
    color: C.MUTED,
  });

  addFooter(s, 'A5');
  addNotes(s, {
    time: 'Q&A reference',
    proves: 'Measured live transfer weights and automated test results',
    points: ['All weights measured cold-cache over HTTPS on intex.3-08.is404.net on December 4, 2026 via Chromium DevTools Protocol.'],
    ifAsked: 'Why did Home transfer 2.6 MB on desktop? Full-res JPEG photos (~1.4 MB), OpenStreetMap tiles, and the 425 KB PNG logo; responsive WebP conversion fixes that quickly.',
  });
}

// ============================================================================
// A6a: BACKUP DEMO SCREENSHOTS — STORY A (PUBLIC SITE)
// ============================================================================
{
  const s = pptx.addSlide();
  s.background = { color: C.CREAM };
  addHeader(s, 'Appendix A6a · Demo Backup (Story A)', 'Live public site screenshots (https://intex.3-08.is404.net)', { titleSize: 28 });

  const shots = [
    { file: 'home-desktop.jpg', label: 'A6-1: Home (1440px)', x: MARGIN, y: 1.72, w: 3.75, h: 2.25 },
    { file: 'about-desktop.jpg', label: 'A6-2: About & Three Pillars', x: MARGIN + 4.14, y: 1.72, w: 3.75, h: 2.25 },
    { file: 'businesses-desktop.jpg', label: 'A6-3a: Our Businesses', x: MARGIN + 8.28, y: 1.72, w: 3.75, h: 2.25 },
    { file: 'university-desktop.jpg', label: 'A6-3b: University Projects', x: MARGIN, y: 4.38, w: 3.75, h: 2.25 },
    { file: 'contact-desktop.jpg', label: 'A6-4: Contact Form & Consent', x: MARGIN + 4.14, y: 4.38, w: 3.75, h: 2.25 },
    { file: 'home-map-desktop.jpg', label: 'A6-5: Verified Town-Level Map', x: MARGIN + 8.28, y: 4.38, w: 3.75, h: 2.25 },
  ];

  shots.forEach((sh) => {
    const p = screenPath(sh.file);
    if (fs.existsSync(p)) {
      s.addShape('rect', { x: sh.x - 0.02, y: sh.y - 0.02, w: sh.w + 0.04, h: sh.h + 0.04, fill: { color: C.WHITE }, line: { color: C.BORDER, pt: 1 } });
      s.addImage({ path: p, x: sh.x, y: sh.y, w: sh.w, h: sh.h, sizing: { type: 'contain', w: sh.w, h: sh.h }, altText: sh.label });
    }
    s.addText(sh.label, { x: sh.x, y: sh.y + sh.h + 0.05, w: sh.w, h: 0.28, fontFace: FONT_BODY, fontSize: 12, bold: true, color: C.NAVY });
  });

  addFooter(s, 'A6a');
  addNotes(s, {
    time: 'Backup for Story A',
    proves: 'Live public site visual proof in case venue Wi-Fi drops',
    points: ['All 6 screenshots captured directly from https://intex.3-08.is404.net at 1440px desktop (2x DPR).'],
    ifAsked: 'Do we have mobile screenshots too? Yes—390px mobile screenshots for all 8 public routes are saved in docs/presentation/screens/.',
  });
}

// ============================================================================
// A6b: BACKUP DEMO SCREENSHOTS — STORIES B & C (ADMIN & FIELD)
// ============================================================================
{
  const s = pptx.addSlide();
  s.background = { color: C.CREAM };
  addHeader(s, 'Appendix A6b · Demo Backup (Stories B & C)', 'Public governance pages, staff sign-in, and field backups', { titleSize: 28 });

  // Top row: 3 real public live screenshots (zero personal emails or PII)
  const liveShots = [
    { file: 'privacy-desktop.jpg', label: 'A6-5b: Privacy & Essential Cookie Notice', x: MARGIN, y: 1.72, w: 3.75, h: 2.25 },
    { file: 'accountability-desktop.jpg', label: 'A6-2b: Accountability & Company Profile', x: MARGIN + 4.14, y: 1.72, w: 3.75, h: 2.25 },
    { file: 'field-desktop.jpg', label: 'A6-9a: Field Notes Android Download (/field/)', x: MARGIN + 8.28, y: 1.72, w: 3.75, h: 2.25 },
  ];
  liveShots.forEach((sh) => {
    const p = screenPath(sh.file);
    if (fs.existsSync(p)) {
      s.addShape('rect', { x: sh.x - 0.02, y: sh.y - 0.02, w: sh.w + 0.04, h: sh.h + 0.04, fill: { color: C.WHITE }, line: { color: C.BORDER, pt: 1 } });
      s.addImage({ path: p, x: sh.x, y: sh.y, w: sh.w, h: sh.h, sizing: { type: 'contain', w: sh.w, h: sh.h }, altText: sh.label });
    }
    s.addText(sh.label, { x: sh.x, y: sh.y + sh.h + 0.05, w: sh.w, h: 0.28, fontFace: FONT_BODY, fontSize: 12, bold: true, color: C.NAVY });
  });

  // Bottom row: Safe placeholders for authenticated Admin & Android screens (never capture prod PII)
  addPlaceholderBox(s, MARGIN, 4.42, 3.75, 2.3, '[TEAM TO FILL: A6-7\nLocal/rehearsal Admin CRM screenshot\n(synthetic example.test inquiry only)]');
  addPlaceholderBox(s, MARGIN + 4.14, 4.42, 3.75, 2.3, '[TEAM TO FILL: A6-8\nLocal/rehearsal Website Content\ndraft diff & Updates consent gate]');
  addPlaceholderBox(s, MARGIN + 8.28, 4.42, 3.75, 2.3, '[TEAM TO FILL: A6-9b & A6-10\nExpo Android offline queue &\nAdmin Field Reports approval screen]');

  addFooter(s, 'A6b');
  addNotes(s, {
    time: 'Backup for Stories B & C',
    proves: 'Zero real credentials/PII captured; safe staging backup slots ready for team screenshots',
    points: ['Replace the three yellow boxes with synthetic-data screenshots from local rehearsal before presenting so Stories B and C have full offline backups too.'],
    ifAsked: 'Why are the signed-in admin frames placeholders? We never log into production or capture real inquiry data for slides—only synthetic local rehearsal screenshots belong here.',
  });
}

// ============================================================================
// A7: TRAFFIC FLOW, HEALTH CHECKS, & TROUBLESHOOTING
// ============================================================================
{
  const s = pptx.addSlide();
  s.background = { color: C.CREAM };
  addHeader(s, 'Appendix A7 · IS 404 Runbook', 'Traffic flow, health checks, & runbook', { titleSize: 30 });

  addCard(s, MARGIN, 1.78, 5.85, 5.0, { accentTop: C.NAVY });
  s.addText('Request path & health endpoints', {
    x: MARGIN + 0.2,
    y: 1.96,
    w: 5.45,
    h: 0.4,
    fontFace: FONT_HEAD,
    fontSize: 19,
    bold: true,
    color: C.NAVY,
  });
  s.addText(
    '1. Visitor/staff hits https://intex.3-08.is404.net (HTTP 80 redirects 301 at ALB).\n2. ALB terminates TLS (ACM us-west-2 cert) and routes to healthy EC2 targets on port 80.\n3. Express serves static React build + /api/*; verifies Cognito session cookie & CSRF on protected routes.\n4. Express queries private Multi-AZ RDS on 5432 as intex_app.\n\nHealth endpoints:\n• GET /api/health -> 200 {"status":"ok"} (ALB target check)\n• GET /api/db-health -> 200 SELECT 1 as intex_app (503 if DB down)',
    {
      x: MARGIN + 0.2,
      y: 2.45,
      w: 5.45,
      h: 4.15,
      fontFace: FONT_BODY,
      fontSize: 13.5,
      color: C.INK,
      valign: 'top',
    }
  );

  const rx = MARGIN + 6.18;
  addCard(s, rx, 1.78, 5.85, 5.0, { accentTop: C.GREEN_DARK });
  s.addText('First-response runbook (RUNBOOK.md)', {
    x: rx + 0.2,
    y: 1.96,
    w: 5.45,
    h: 0.4,
    fontFace: FONT_HEAD,
    fontSize: 18.5,
    bold: true,
    color: C.NAVY,
  });
  s.addText(
    '• /api/health fails: Check GitHub Actions deploy log & EB intex-r12-production events before debugging DB.\n• /api/db-health returns 503: Verify RDS status, Secrets Manager access, & app->DB port 5432 security group.\n• New commit not live: Confirm EB deployed application version matches GitHub main commit SHA.\n• Public impact empty: Expected when 0 approved, consent-active field entries exist—approve in /admin#field-reports.\n• HTTPS cert/DNS error: Verify class DNS CNAME -> intex-r12-production.us-west-2.elasticbeanstalk.com.',
    {
      x: rx + 0.2,
      y: 2.45,
      w: 5.45,
      h: 4.15,
      fontFace: FONT_BODY,
      fontSize: 13.5,
      color: C.INK,
      valign: 'top',
    }
  );

  addFooter(s, 'A7');
  addNotes(s, {
    time: 'Q&A reference',
    proves: 'IS 404 traffic flow, health checks, and runbook troubleshooting',
    points: ['Every step comes verbatim from docs/RUNBOOK.md and docs/R12_DEPLOYMENT.md.'],
    ifAsked: 'How do deployments happen? Merging a PR with a passing check job triggers GitHub Actions OIDC deploy to intex-r12-production and automatically probes /api/health and /api/db-health over HTTPS.',
  });
}

// ============================================================================
// A8: SCRUM & TRELLO EVIDENCE
// ============================================================================
{
  const s = pptx.addSlide();
  s.background = { color: C.CREAM };
  addHeader(s, 'Appendix A8 · IS 401 Scrum Process', 'Four daily sprints, ownership, & scope control', { titleSize: 29 });

  addCard(s, MARGIN, 1.78, 4.9, 5.0, { accentTop: C.NAVY });
  s.addText('How Team 3-08 worked', {
    x: MARGIN + 0.2,
    y: 1.96,
    w: 4.5,
    h: 0.4,
    fontFace: FONT_HEAD,
    fontSize: 19,
    bold: true,
    color: C.NAVY,
  });
  s.addText(
    '• Product Goal: One trustworthy path from an offline field visit or inquiry to a reviewed PostgreSQL record, showing the public only approved, consent-safe results.\n• Cadence: 4 daily sprints tracked on Intex 3-08 Trello with 1 card owner per card, daily retrospectives, and PR-based integration (~200 PRs merged cleanly).\n• Scope discipline (C11): High-maintenance items (resumable S3 upload M21, Excel import) explicitly deferred to post-handoff backlog to protect reliability.',
    {
      x: MARGIN + 0.2,
      y: 2.45,
      w: 4.5,
      h: 4.15,
      fontFace: FONT_BODY,
      fontSize: 13.5,
      color: C.INK,
      valign: 'top',
    }
  );

  addPlaceholderBox(s, MARGIN + 5.15, 1.78, 6.88, 2.38, '[TEAM TO FILL: Insert Intex 3-08 Trello Board final snapshot PNG]');
  addPlaceholderBox(s, MARGIN + 5.15, 4.4, 6.88, 2.38, '[TEAM TO FILL: Insert Sprint 1–4 Burndown Chart PNG / FigJam export]');

  addFooter(s, 'A8');
  addNotes(s, {
    time: 'Q&A reference',
    proves: 'IS 401 Scrum artifacts, Product Goal, and backlog discipline',
    points: ['Paste the exported Trello board and burndown chart PNGs into the two yellow slots before presenting.'],
    ifAsked: 'How did you keep four developers from breaking each other\'s work? Branch protection with automated docs:check, docs:policy, npm test, and vite build on every PR, plus numbered additive SQL migrations.',
  });
}

// ============================================================================
// A9: PRESENTER-ONLY Q&A CHEAT SHEET (HIDDEN SLIDE)
// ============================================================================
{
  const s = pptx.addSlide();
  s.hidden = true;
  s.background = { color: C.CREAM };
  addHeader(s, 'Appendix A9 · Hidden Presenter-Only Slide', 'Top 10 judge questions — rapid-fire answers', { titleSize: 30 });

  const qa = [
    ['1. Why change client requests?', 'Protected trust & compliance: approved-only data, no donation solicitation, hidden empty sections, progressive video.'],
    ['2. Trustworthy public results?', 'Server SQL queries only approved + consent-active entries; town-level map coords; dated baselines when empty.'],
    ['3. Offline sync & conflicts?', 'Android SQLite + unique client report ID (10-report replay verified) + S11 409 admin side-by-side conflict UI.'],
    ['4. AI outage & live status?', '8s timeout -> 503 manualFallback: true (manual CRM untouched); tested on Bedrock C9, UI turned off in prod Dec 3.'],
    ['5. Viewer blocked from edits?', 'Server-side Cognito MFA cookie + CSRF + PostgreSQL staff_user.access_role -> 403 on edits/CSV export.'],
    ['6. Consent & child photos?', 'Separate report/photo consent, SQL CHECK requires guardian for minors, withdrawal scrubs public + drafts + history.'],
    ['7. Monthly cost & ownership?', 'Built CRM/CMS ($0 license) + SES ($0.32/2k); Nov shared AWS $25.99; SR&C needs own AWS acct, domain, & budget.'],
    ['8. Backup & restore tested?', '7-day automated RDS backups; Dec 2 S15 snapshot restored into isolated RDS, 39 tables/grants verified, cleaned up.'],
    ['9. Why >1 MB on Home/About?', 'Text pages are 436–953 KB; 425 KB PNG logo + full Home JPEGs push photo pages over 1 MB—quick WebP fix.'],
    ['10. Biggest post-handoff risk?', 'Ownership transfer (AWS acct, domain, budget, SPF/DMARC) and retiring the parallel legacy AWS rollback stack.'],
  ];

  const th = { fill: { color: C.NAVY }, color: C.PURE_WHITE, bold: true, fontFace: FONT_BODY, fontSize: 12, margin: [3, 6, 3, 6] };
  const td = (alt, bold = false) => ({ fill: { color: alt ? C.WHITE : 'FBF8F0' }, color: C.INK, bold, fontFace: FONT_BODY, fontSize: 12, margin: [3, 6, 3, 6] });

  s.addTable(
    [
      [{ text: 'Likely Judge Question', options: th }, { text: 'Short, Honest, Repo-Grounded Answer (Full 20 Q&As in QA_PREP.md)', options: th }],
      ...qa.map(([q, a], idx) => [{ text: q, options: td(idx % 2 === 1, true) }, { text: a, options: td(idx % 2 === 1) }]),
    ],
    {
      x: MARGIN,
      y: 1.65,
      w: SLIDE_W - MARGIN * 2,
      colW: [3.2, 8.83],
      border: { type: 'solid', pt: 0.75, color: C.BORDER },
      rowH: [0.36, 0.48, 0.48, 0.48, 0.48, 0.48, 0.48, 0.48, 0.48, 0.48, 0.48],
    }
  );

  addFooter(s, 'A9 (Hidden)');
  addNotes(s, {
    time: 'Hidden presenter cheat sheet',
    proves: 'Rapid reference for all team members during 5-minute Q&A',
    points: ['See docs/presentation/QA_PREP.md for all 20 questions, detailed citations, and presenter assignments.'],
    ifAsked: 'Keep this slide hidden in Google Slides (Skip slide) so it never shows during normal click-through.',
  });
}

await pptx.writeFile({ fileName: OUT_PPTX });
const sizeMB = (fs.statSync(OUT_PPTX).size / (1024 * 1024)).toFixed(2);
console.log(`Built ${OUT_PPTX} (${sizeMB} MB) successfully!`);
