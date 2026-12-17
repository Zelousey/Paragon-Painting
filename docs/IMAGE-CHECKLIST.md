# Estimate pictures: checklist

Every estimate question that can use a picture, and whether it has one. The files live in
`public/estimate/`. To add a picture, put the file there and name it in that option's `images` entry in
`shared/estimateQuestions.ts`. Options without a picture show text only.

**What to aim for:** realistic photos with the same bright daylight look, no text in the picture, and
the subject (the surface, the condition) obvious even when small. Pictures display at 16:9 (choices)
or 4:3 (project types), about 600 px wide. Real Paragon job photos are best; anything else should look
real.

**Every choice has a picture now.** Pictures marked **AI** are AI-made placeholders (owner, 16 Dec 2026:
"fill them in with AI photos for now"), each checked so it shows what its answer means. Replace them
with real job photos whenever you can: keep the same file name, so nothing else needs changing. Real
photos of your own jobs are best; licensed stock (Unsplash or Pexels) is also fine.

## Project types (7/7 done; wallpaper is an AI placeholder)

| Option | File | Source |
|---|---|---|
| Interior | `types/interior.webp` | Owner (living room) |
| Exterior | `types/exterior.webp` | Owner (blue house) |
| Cabinets | `types/cabinets.webp` | Owner (white kitchen) |
| Trim & doors | `types/trim.webp` | Owner (doors and wainscoting) |
| Wallpaper removal | `types/wallpaper.webp` | ☐ AI placeholder (also `interior/wallpaper-yes.webp`) |
| Commercial | `types/commercial.webp` | Owner (pink office job) |
| Something else (fence) | `types/fence.webp` | Owner (cedar fence) |

## Interior (all cut from the owner's reference sheet)

| Question | Options with a picture | Missing |
|---|---|---|
| How many rooms? | floor plan (`rooms`) | – |
| Room size | Small, Medium, Large | – |
| Ceiling height | 8 ft, 9 ft, 10 ft or more (vaulted), Stairway or very tall | – |
| What should be painted? | Walls, Ceilings, Trim, Doors (surfaces shown in blue) | **Closets** (needs an open closet with the inside shown in blue) |
| Wall condition | all 5 | – |
| Color change | Same/similar (neutrals), Light to dark, Dark to light | "Not decided yet" (a picture isn't needed) |
| Furniture | all 3 | – |

## AI placeholders to replace with real photos

All files are in `public/estimate/`. A ☐ means it's still the AI placeholder.

| Branch | Question | Files (option → file) |
|---|---|---|
| Interior | What should be painted? | ☐ Closets → `interior/surf-closets.webp` |
| Interior / Wallpaper | Is there wallpaper? Yes · Wallpaper removal card | ☐ `interior/wallpaper-yes.webp` · ☐ `types/wallpaper.webp` (same picture, two crops) |
| Exterior | Which parts? | ☐ Siding `exterior/part-siding` · ☐ Trim `part-trim` · ☐ Doors `part-doors` · ☐ Shutters `part-shutters` · ☐ Windows `part-windows` · ☐ Railings `part-railings` · ☐ Garage door `part-garage` · ☐ Deck or porch `part-deck` |
| Exterior | Stories | ☐ 1 story `stories-1` · ☐ Cape `stories-cape` · ☐ 2 stories `stories-2` (also used for "Mostly fine") · ☐ 3+ `stories-3` |
| Exterior | Siding | ☐ Clapboard (uses `part-siding`) · ☐ Shingle `siding-shingle` · ☐ Vinyl `siding-vinyl` · ☐ Fiber cement `siding-fiber` · ☐ Stucco/brick `siding-stucco` |
| Exterior | Condition | ☐ Peeling `cond-peeling` · ☐ Chalky `cond-chalky` · ☐ Bare wood `cond-bare` · ☐ Rot `cond-rot` · ☐ Mildew `cond-mildew` |
| Cabinets | Current finish | ☐ Stained `cabinets/finish-stained` · ☐ Painted `finish-painted` (also "Good") · ☐ Laminate `finish-laminate` |
| Cabinets | Condition | ☐ Worn `cond-worn` · ☐ Damaged `cond-damaged` |
| Trim | Which trim? | ☐ Baseboards `trim/type-baseboards` · ☐ Door casings `type-casings` · ☐ Window trim `type-window` · ☐ Crown `type-crown` · ☐ Wainscoting `type-wainscoting` |
| Commercial | Property | ☐ Office `commercial/office` · ☐ Retail `retail` · ☐ Apartment `apartment` · ☐ Common areas `common` · ☐ Medical/school `medical` · ☐ Warehouse `warehouse` |
| Fence | Material | Wood uses the owner's cedar fence (`types/fence`) · ☐ Vinyl `fence/mat-vinyl` · ☐ Metal `mat-metal` · ☐ Brick or stone wall `mat-brick` |
| Fence | Condition | Good uses `types/fence` · ☐ Weathered `cond-weathered` · ☐ Peeling `cond-peeling` · ☐ Damaged `cond-damaged` |
| Fence | What look? | ☐ Natural wood look `fence/finish-semi` · ☐ Solid color `finish-solid` · ☐ Clear `finish-sealer` (`finish-paint` is kept but no longer shown) |

Questions without pictures, on purpose (quick text answers): house size, access, colors, how many,
inside/outside, finish sheen, hours, timing.

**How to replace one:** take a landscape photo (wider than tall), save it as `.webp` about 800 px wide
(or ask Claude to convert it), and put it in place of the file with the same name.

## Where each site photo is used (audit 2026-12-17)

| Page | Photos |
|---|---|
| Home | Hero painter (`home/hero-painter*`), "Our Work" row: office, boiler room, lakefront deck (`HOME_WORK_SLUGS`) |
| Services / one service | Project cards for that service; the interior hero is the office job |
| Areas / one town | Projects set to that town |
| Our Work (`/work`) | **Every** published project, including the living room and bay-window nook |
| Colour tool samples | Deck before photo, office ("Room") and the others in `ColorTool.tsx` |
| Estimate | Pictures under `public/estimate/` (list above) |
| About | No photos (owner's choice) |

The living room and bay-window nook (messy couch photo) is in `OUR_WORK_ONLY_SLUGS`
(`shared/projects.ts`): it appears only under Our Work, never on the home, services, areas or
colour-tool pages. Add a slug there to keep any other project to Our Work only.
