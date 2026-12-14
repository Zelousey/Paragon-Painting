# Paragon Painting

> **Starting a new session? Read [`docs/HANDOFF.md`](docs/HANDOFF.md) first.** It describes the current
> code, how everything works and the owner's outstanding priorities.

Website, photo-based estimate system and business dashboard for Paragon Painting (Holland, MA).

**Status: rough draft.** Pages and flows are built with placeholder photos, sample projects and sample
reviews. Nothing is saved or sent yet: there is no backend. Firebase (Auth, Firestore, Storage, Functions)
is connected in Milestone 1. The site is set to `noindex` while it is a draft.

## Run it
```bash
npm install
npm run dev        # http://localhost:3000
npm run check      # type check + production build (same as CI)
```
Node 22+.

## What's here
| Path | What |
|---|---|
| `/` | Home: hero, services, before/after, project map, how it works, reviews |
| `/estimate` | 5-step photo estimate (project → photos → details → contact → review). Questions change with the project type. `?type=` pre-selects a type; `?src=` records a campaign code |
| `/services`, `/services/:slug` | 9 service pages |
| `/work`, `/work/:slug` | Portfolio with type and town filters; before/after slider |
| `/areas`, `/areas/:town` | Service-area map (schematic draft) and one page per town |
| `/about`, `/careers`, `/contact` | Company, employment application (draft), contact |
| `/admin` | Dashboard **preview** with sample data (leads, capacity) |

Content lives in `src/content/` (`site.ts` has the placeholders to replace: phone, email, HIC, lead-safe licence, insurance).

## Docs
- `docs/planning/`: foundation plan, legal research (unverified), growth and operations, Zelos audit, service area
- `docs/DECISIONS.md`: decisions log
- `docs/PROJECT_STATE.md`: where things stand and what's next
