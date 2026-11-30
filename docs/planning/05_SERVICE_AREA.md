# Paragon Painting: Service Area (draft)

Base: **Holland, MA** (Hampden County, on the Connecticut line, beside Sturbridge and Brimfield).
Target: about **30–40 minutes' drive** (owner, 2026-11-29). Drive times below are my rough estimates, not measured; check them with a map before publishing. In the system, a town's tier sets travel pricing and the "we serve you" check on the estimate form.

| Tier | Approx. drive | Towns (MA) |
|---|---|---|
| **Core** | ≤ 20 min | Holland, Brimfield, Sturbridge, Wales, Monson, Southbridge, Charlton, Brookfield |
| **Standard** | 20–35 min | Palmer, Warren, West Brookfield, East Brookfield, Dudley, Webster, Spencer, Oxford, Hampden, Wilbraham, North Brookfield, Ware |
| **Extended** (travel charge, case by case) | 35–45 min | Auburn, Leicester, Worcester (south/west neighbourhoods), Millbury, Douglas, Ludlow, Belchertown, East Longmeadow, Springfield |

**Connecticut is next door** (Union, Stafford, Woodstock, Thompson, Somers are within range). **Don't accept CT jobs until we've checked CT requirements**: Connecticut has its own home improvement contractor registration through its Department of Consumer Protection, plus its own lead-safe and tax rules. Phase 1 serves Massachusetts only; the estimate form politely declines out-of-state addresses and records them as demand data, which shows whether CT is worth adding later.

**Marketing note:** "Central Mass" is how many customers there search, but Holland sits where Central Mass meets Western Mass and the Quiet Corner of CT. Town pages (`/areas/:town`) should name each town directly, so the regional label doesn't matter much for search.

**How the system uses this:** a `towns` collection with name, county, tier, centroid and active flag. Expanding = adding towns or raising tiers once a new crew exists (capacity rules in `03_GROWTH_MARKETING_OPERATIONS.md` §8).
