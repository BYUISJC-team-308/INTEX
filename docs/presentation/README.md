# INTEX Final Presentation Package — Team 3-08 (SR&C)

This folder contains the complete, repo-grounded presentation package for BYU IS Team 3-08's 20-minute final presentation + live tech demo and 5-minute judge Q&A for **Solomon Rise & Care Association (`SR&C`)**.

## Deliverables in This Folder

| File | Purpose |
|---|---|
| [`INTEX_Presentation.pptx`](./INTEX_Presentation.pptx) | 16:9 Google Slides-compatible presentation deck (**12 main slides + Appendix divider + A1–A9** = 23 slides total; includes speaker notes on every slide, alt text on every image, and hidden Q&A cheat sheet on A9). |
| [`INTEX_Presentation.pdf`](./INTEX_Presentation.pdf) | Offline presentation backup exported directly from PowerPoint (zero dependency on Wi-Fi or Google Slides). |
| [`DEMO_SCRIPT.md`](./DEMO_SCRIPT.md) | 9-minute minute-by-minute live tech demo script covering **Story A (Visitor)**, **Story B (SR&C Staff)**, and **Story C (Field Worker Offline)**, plus pre-demo checklist and fallback paths. |
| [`QA_PREP.md`](./QA_PREP.md) | 20 likely judge questions across pitch, technical handoff, security/privacy, AI, offline sync, and cost, with 2–4 sentence repo-grounded answers and file citations. |
| [`PLACEHOLDERS_CHECKLIST.md`](./PLACEHOLDERS_CHECKLIST.md) | Complete index of every yellow `[TEAM TO FILL: ...]` box, speaker assignment, and pre-presentation live-site check. |
| [`screens/`](./screens/) | Clean desktop (`1440px`) and mobile (`390px`) screenshots captured live from `https://intex.3-08.is404.net` (cookie banner dismissed except on `privacy-desktop.jpg`; zero credentials, secrets, or personal emails). |
| [`build_deck.mjs`](./build_deck.mjs) | Repeatable Node.js (`pptxgenjs`) script that builds `INTEX_Presentation.pptx` from repo assets and `screens/`. |

---

## Uploading to Google Slides (Recommended Workflow)

1. Upload `docs/presentation/INTEX_Presentation.pptx` to your shared Team 3-08 Google Drive folder.
2. Right-click the file in Google Drive → **Open with → Google Slides**.
3. Save as a Google Slides file (**File → Save as Google Slides**) so all four teammates can edit simultaneously.
4. **Font check:** To guarantee crisp, bug-free local PowerPoint rendering and PDF export on Windows, the deck uses the standard fallback pairing **Georgia** (headings) and **Arial** (body). Once inside Google Slides, you can either keep Georgia/Arial (100% consistent across every machine) or optionally swap headings to **Source Serif 4** and body to **Inter** in *Slide → Edit theme* to match the live website typography, then skim every slide once for line wrapping.
5. **Fill yellow placeholders:** Follow [`PLACEHOLDERS_CHECKLIST.md`](./PLACEHOLDERS_CHECKLIST.md) to replace each bright yellow `[TEAM TO FILL: ...]` box (presenter names, Lighthouse & axe scores, isolated monthly AWS cost range from Lot's R16 PDF, Bryce's full 3NF ERD PNG, 3 synthetic local Admin/Android screenshots, and Trello/burndown PNGs).
6. **Hide A9 before presenting:** Slide A9 (*Top 10 judge questions — rapid-fire answers*) is marked hidden in the `.pptx`; verify in Google Slides that Slide 23 (A9) still has the **Skip slide** icon enabled so judges never see it during the slideshow.
7. **Re-export a fresh final PDF** from Google Slides (**File → Download → PDF Document**) right before the presentation and save it locally on the presenter laptop as your offline backup.

---

## How to Rebuild `INTEX_Presentation.pptx` Locally

`build_deck.mjs` keeps the repository's `package.json` completely untouched. To regenerate the deck after editing `build_deck.mjs` or updating screenshots in `docs/presentation/screens/`:

```powershell
# 1. Install pptxgenjs in a temporary directory outside the repo
mkdir $env:TEMP\intex-deck-tools -Force
npm --prefix $env:TEMP\intex-deck-tools install pptxgenjs

# 2. Run the generator script from the repository root
$env:NODE_PATH = "$env:TEMP\intex-deck-tools\node_modules"
node docs/presentation/build_deck.mjs
```

The script writes `docs/presentation/INTEX_Presentation.pptx` directly. Re-export `docs/presentation/INTEX_Presentation.pdf` from Microsoft PowerPoint (or LibreOffice Impress / Google Slides) after any rebuild.
