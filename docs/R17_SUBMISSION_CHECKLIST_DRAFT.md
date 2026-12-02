# R17 submission and AI disclosure — working checklist

Owner: Lot. Prepared December 2, 2026 from the dated [Lot workflow](LOT-WORKFLOW.txt), [dependency list](LOT-DEPENDENCIES.txt), and [channel guidance](SLACK_PARAMETERS.md). The [R17 card](https://trello.com/c/BpcBj15K) reports Thursday, December 3 at 11:59 p.m. MST; **confirm the live portal deadline and upload fields** before submission. This checklist does not establish that an item has been submitted.

## Collect and verify

| Item | Expected source / owner | Final check |
| --- | --- | --- |
| FigJam Thursday PNG and feature/problem/solution matrix | Bryce plus team design inputs; Matthew's R4 alternatives | Export current required section; open PNG; check legibility and all required columns |
| Four daily sprints, full-week Product Backlog/burndown, retrospectives | Bryce/team Trello and FigJam evidence | Check live board, exactly one card member, timing of before-work screenshots, one active time log |
| Normalization workbook and ERD | Bryce R6/R7 | Open files/links; confirm version matches submitted SQL |
| PostgreSQL create/populate SQL and working SQL URL | Jacob R8 | Link [checked-in bootstrap](../db/bootstrap/README.md); verify exact portal format and safe production/sample separation |
| Working page, database persistence, and screenshots | Lot R9/team | Capture page before/after plus updated DB row with sensitive fields redacted |
| Public landing page and cookie behavior | Matthew R10 | Verify deployed version and capture required evidence |
| Authenticated metrics/external API/code comments | Bryce R11 | Verify actual requirement and screenshots against current code |
| Infrastructure handoff PDF | Lot R16 | Finish [R16 draft](R16_INFRASTRUCTURE_HANDOFF_DRAFT.md), attach live outputs, open rendered PDF |
| Source ZIP and GitHub URL | Team repository | Zip the correct release commit without `.env`, secrets, `node_modules`, private data, or unrelated local work; open archive |
| AI-use disclosure | Every teammate | Collect tools, purpose, inputs, outputs used, human edits/reviews, citations if required; see form below |
| Portal confirmation | Lot/team | Reopen each uploaded item/link and save final portal confirmation/screenshot |

The R17 dependency chain includes R5–R16 across the team. A green CI run, Trello movement, or this checklist alone is not submission proof. Resolve missing teammate evidence directly with its owner before marking a row done.

## AI-use disclosure worksheet

For each AI-assisted artifact, record: **artifact/PR**, **person responsible**, **tool/model**, **specific use** (brainstorm, design, code, test, review, text), **inputs supplied** (state whether any personal/client material was involved), **what was retained or changed by a human**, **verification performed**, and **source/citation or prompt log** if the portal requests one. Include rejected suggestions when they materially shaped a design decision. Do not claim an AI review was a human teammate review. Do not paste passwords, AWS keys, raw beneficiary records, or unconsented photos into the disclosure.

| Artifact / PR | Responsible person | Tool and specific use | Human review / changes | Verification / evidence |
| --- | --- | --- | --- | --- |
| _Fill from each teammate's actual work_ | _Name_ | _Tool + action_ | _What the person decided/edited_ | _Test, screenshot, source_ |

## Submission sequence

1. Open the live portal and R17 card; copy the exact field names, accepted file types, and deadline into this checklist.
2. Collect the latest approved artifacts and verify that every link opens for the intended instructor account.
3. Compare code ZIP commit, infrastructure PDF, screenshots, and SQL/ERD version; label any remaining demo-only behavior honestly.
4. Obtain each teammate's AI-use entry and human review evidence.
5. Upload, reopen each uploaded artifact, and save the portal confirmation and time. Only then mark R17 done on Trello.
