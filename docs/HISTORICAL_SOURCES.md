# Historical sources

## 1. Purpose and evidence rules

This document records evidence and decisions for Project Frontline's first historical scenario. It does not itself add scenario data to the application.

The physical map and committed province layer are modern geographic references. Natural Earth Admin-1 features describe present-day administrative divisions; they are not historical borders for 1914–1945. Every historical claim must be tied to a dated source and labelled either as a researched fact or a gameplay abstraction.

A source being listed here does not mean every page, map plate or underlying dataset has been inspected. Each entry records its actual review status.

## 2. Candidate openings

| Candidate | Proposed start | Map fit against the current viewport | Main research complication |
| --- | --- | --- | --- |
| Invasion of Poland | 1939-09-01 | The western campaign area fits, but Poland's eastern extent is beyond the current eastern map limit. | The 1939 frontier and later partition lines cut across modern administrative units; the Soviet Union enters the campaign later. |
| Western Campaign | 1940-05-10 | The Low Countries, northern France and the principal western opening operations lie within the current western/central Europe map. | Six distinct national identities are involved; operational fronts, state borders and occupation are different concepts. |
| Operation Barbarossa | 1941-06-22 | The main strategic depth towards Leningrad, Moscow and Kyiv lies beyond the current map extent. | A substantially larger eastern map and a different logistics scope would be required. |

This was a comparative first-scenario selection, not an exhaustive historical study of all possible openings.

## 3. Selected scenario

**Status: approved by the project owner on 2026-12-23 — scenario selection only.**

Western Campaign, beginning **10 May 1940**.

The date is supported by the historical sources below. The US Army University Press account identifies the opening of the German campaign in the West at 05:35 on 10 May 1940 and the invasions of the Netherlands, Belgium and Luxembourg. That historical time is evidence, not an approved in-game start hour: the owner has approved the date, not a scenario clock setting.

National identities to preserve in the historical model are Germany, France, Britain, Belgium, the Netherlands and Luxembourg. This is not approval of six equally playable factions or a decision about coalition mechanics. Belgium, the Netherlands and Luxembourg were attacked on 10 May; they must not be described as already members of the same pre-existing alliance structure as France and Britain. Keep national identity separate from future coalition relationships. Do not invent a major Luxembourg combat force.

The scenario selection does not approve any province ownership, border approximation, capital, start hour, faction colour, unit roster or equipment availability.

## 4. Source register

- **S1 — L. F. Ellis, _The War in France and Flanders 1939–1940_ (British official history; relevant chapter opened).** HyperWar reproduction: https://ibiblio.org/hyperwar/UN/UK/UK-NWE-Flanders/UK-NWE-Flanders-3.html . Useful narrative source for the British perspective on the opening campaign and Allied movements. Publication catalogues differ on whether the volume appeared in 1953 or 1954. This is an official history written from a British perspective, not a neutral substitute for sources from all participating countries.

- **S2 — US Army University Press, “Surprise: The XIX Panzer Corps’ Lightning Advance into France, May 1940,” in _Deep Maneuver: Historical Case Studies of Maneuver in Large-Scale Combat Operations_ (2018).** https://www.armyupress.army.mil/Journals/Military-Review/English-Edition-Archives/September-October-2018/Deep-Maneuver/ . The chapter states that the Western campaign began at 05:35 on 10 May 1940 and identifies the invasion of the Netherlands, Belgium and Luxembourg. It is a modern military-historical analysis, not a primary document. It also includes a campaign map for 10–16 May.

- **S3 — Air Ministry, _The Rise and Fall of the German Air Force (1933 to 1945)_, Map 4, “The Campaign for Holland, Belgium and France, 10th May, 1940.”** RAF Air Historical Branch reproduction: https://www.raf.mod.uk/what-we-do/our-history/air-historical-branch/second-world-war-thematic-studies/rise-and-fall-of-the-german-air-force-1933-1945/#page=88 . The map identifies German Army Group operational areas and initial/subsequent thrust directions. It is useful operational evidence, not a complete legal or political boundary map. Its legend and scope must be read before using it to make any province-level claim.

- **S4 — RAF Air Historical Branch, _Campaign in France and the Low Countries, September 1939–June 1940: Appendices and Maps_, Map 109.** https://www.raf.mod.uk/what-we-do/our-history/air-historical-branch/second-world-war-campaign-narratives/campaign-in-france-and-the-low-countries-sep-1939-jun-1940-appendices-and-maps/#page=55 . This is a dated operational/target map covering Holland, Belgium, Luxembourg, north-eastern France and western Germany for 10–14/15 May. It does not establish sovereignty or complete province ownership.

- **S5 — US Holocaust Memorial Museum, “Invasion of Poland, Fall 1939” and “German-Soviet Pact.”** https://encyclopedia.ushmm.org/content/en/article/invasion-of-poland-fall-1939 and https://encyclopedia.ushmm.org/content/en/article/german-soviet-pact . Background sources consulted at excerpt level for comparison with the Poland and Barbarossa candidates. They are not a substitute for a dated 1939 political-boundary source.

- **S6 — Library of Congress, “The Nazi War Atlas of Operation Barbarossa” (2019).** https://blogs.loc.gov/loc/2019/12/the-nazi-war-atlas-of-operation-barbarossa/ . Located as a reference for surviving Barbarossa planning maps; it does not establish that the current game map can represent that campaign.

- **S7 — ETH Zurich, International Conflict Research group, CShapes 2.0 dataset page.** https://icr.ethz.ch/data/cshapes/ . The publisher's page describes borders and capitals of independent states and dependent territories from 1886 to 2019 (CShapes-Europe extends further back) and explicitly states CC BY-NC-SA 4.0. The dataset is a historical state/dependency geography resource, not a complete operational front or troop-control record. Its treatment of specific wartime occupations and the fit of its coding to this scenario have not been audited here.

### CShapes licence decision

**Decision: do not include CShapes geometry or derivatives in distributed Project Frontline data for now.**

The official ETH Zurich publisher page identifies CShapes as CC BY-NC-SA 4.0. The Library of Congress catalogue independently reports the same licence: https://www.loc.gov/item/2023592015/ . A separate CRAN page lists GPL for the `cshapes` R package: https://cran.r-project.org/web/packages/cshapes/index.html . That GPL label applies to the R package; it must not be mistaken for the licence of the underlying GIS dataset. A PRIO Grid source-catalogue issue reports CC BY 4.0 (https://github.com/prio-data/priogrid/issues/50), which conflicts with the publisher's stated licence; the publisher's own page is the controlling reference for this project decision unless the authors clarify otherwise.

Because CC BY-NC-SA restricts commercial use and requires share-alike for adaptations, keep this dataset out of distributed game assets unless the rights holders provide written permission or the project owner deliberately accepts the licence after legal review. No CShapes files have been downloaded into or committed to the repository.

## 5. Political geography and province mapping: not approved

Natural Earth Admin-1 units remain modern reference shapes. They are not being rewritten into historical borders. Any future scenario ownership would be a separate dated data layer and must be traceable to source evidence.

No proposed country-to-province mapping is approved. Earlier draft suggestions that assigned all modern units within present-day countries to the corresponding 1940 state are not implementation instructions. At least the following issues require evidence and review:

- Modern administrative divisions can post-date 1940, have changed boundaries, or cover land that did not yet exist in its current form.
- German territory and administration in 1940 cannot be inferred simply by assigning present-day German units. Annexed and occupied areas require date-specific treatment.
- Eupen-Malmedy, Austria, the former Czechoslovak lands and Polish territories require explicit historical research rather than blanket country-level assignment.
- The Netherlands' modern Flevoland land area is a notable physical-geography mismatch with 1940.
- The campaign's operational front and military control are not the same as state sovereignty. A single owner ID per province cannot by itself express both sovereign title and temporary occupation or contested control.

Natural Earth Admin-1 feature counts differ sharply between countries and therefore do not represent equal gameplay regions, combat units or force sizes. Before assigning scenario ownership, compare the current feature layer with a consistent gameplay-region scheme. Do not let the accidental granularity of modern administrative subdivisions determine game balance or troop scale.

The current scenario model stores one starting owner per province and allows unowned provinces by omission. Whether that is adequate for occupation, contested control and sovereignty must be decided before implementing this scenario.

## 6. Research gates before ownership

1. **2c-maps — dated maps.** Inspect dated 1940 political and operational maps. Record what each map shows, its date, viewpoint, scale, legend and limitations. The Ellis map reference is https://ibiblio.org/hyperwar/UN/UK/UK-NWE-Flanders/maps/UK-NWE-Flanders-ivm.jpg . Compare it with the RAF operational maps in S3 and S4. Map inspection remains a separate task; do not turn an operational arrow or front line into a sovereignty claim.
2. **2c-regions — gameplay regions.** Compare modern Natural Earth Admin-1 divisions with a coherent and reasonably consistent strategic-region scheme. Decide whether to keep Admin-1 as the clickable geography, add a distinct gameplay region layer, or use a hierarchy.
3. **2c-exceptions — annexed, occupied and disputed areas.** Verify the relevant cases with dated primary or high-quality historical sources. Record de jure status separately from military control where necessary.
4. **2c-ownership — scenario data.** Only after the previous gates are reviewed should any province-to-faction ownership data be proposed. Keep the mapping auditable and label gameplay abstractions explicitly.

## 7. Other unresolved scenario data

- Final playable roster and the relationship between national identities and coalitions.
- Capitals, including the distinction between a constitutional capital and seat of government where relevant.
- Stable country identifier scheme.
- Faction colours and period insignia.
- Scenario clock start hour.
- Orders of battle, formation scale and equipment availability.
- Province adjacency and movement graph.

No historical unit strength, equipment availability or order of battle has been researched sufficiently for implementation.

## 8. Implementation readiness

The scenario's title and start date are selected. The faction/scenario model exists as a reusable data contract, but it is not yet loaded by the app or connected to map ownership rendering.

**Not ready:** historical ownership, reconstructed borders, occupied/annexed territory, capitals, final playable roster, faction colours, equipment, orders of battle or movement routes.

The next approved research task is 2c-maps. It must not add ownership data or alter the map geometry.

## 9. 2c-maps inspection record (incomplete)

**Status, 2026-12-23: in progress.** One map has been visually inspected. No political map has been inspected. S3 and S4 map descriptions in section 4 were recorded by an earlier session and were not re-verified here.

| Map | Review status | Outstanding |
| --- | --- | --- |
| M1 — Ellis sketch map | Visually inspected (owner-attached image, 256×336 px) | Check fine frontier detail on the full-size plate |
| M2 — Army University Press Figure 1.1 | Caption and extracted text only; graphic **not seen** | Visual inspection |
| M3 — Air Ministry Map 4 (S3) | **Not opened** | Whole map |
| M4 — RAF AHB Map 109 (S4) | **Not opened** | Whole map |

### M1 — "German Dispositions on 10th May 1940"

- **Publication:** L. F. Ellis, _The War in France and Flanders 1939–1940_, HMSO; sketch map, p. 45. The HyperWar index gives 1954. Embedded in chapter III.
- **Links:** embedded image https://ibiblio.org/hyperwar/UN/UK/UK-NWE-Flanders/maps/UK-NWE-Flanders-ivm.jpg ; the index links a separate file, `UK-NWE-Flanders-iv.jpg`, in the same folder (not opened).
- **Date and viewpoint:** dispositions on one day, 10 May 1940; a British official history's later depiction of German forces.
- **Coverage and scale:** Holland, Belgium, Luxembourg, part of northern and eastern France, and western Germany. Scale bar in miles (marked to 80).
- **Legend:** letters = Army Groups; figures = Armies; dash-dot lines = Army Group boundaries; divisions are listed in the book's Supplement. **The legend does not define the solid lines.**
- **Shown:** Army Group B (28 divisions, 3 armoured; Armies 18, 6), A (44, 7 armoured; Armies 4, 2, 12, 16), C (17, none armoured; Armies 1, 7). Labels: the five territory names above; Amsterdam, Antwerp, Brussels, Liège, Namur, Cambrai, Sedan, Reims, Metz, Cologne, Frankfurt; "Maginot Line". The chapter III text gives the same divisional totals (S1).
- **Not shown:** advance arrows, routes, objectives, a front line, Allied forces, Britain, occupied or annexed status, capital symbols.

### M2 — "Campaign in the West, 10–16 May 1940"

- **Publication:** Army University Press, _Deep Maneuver_ (2018), Figure 1.1, p. 3. PDF: https://www.armyupress.army.mil/Portals/7/combat-studies-institute/csi-books/deep-maneuver-lsco-volume-5.pdf . The publisher created the map.
- **Legend, from extracted text:** international boundary, canal, French cavalry screen, Ardennes Forest, marsh; scale bar to 50 miles.
- **Labels, from extracted text:** France, Belgium, Netherlands, Germany, Luxembourg; Army Groups A, B, C; German and Allied commanders and armies.
- **Ambiguity:** the extracted labels include 17, 21 and 26 May and "Dutch surrendered", although the caption ends at 16 May. Without the graphic it is unknown whether these belong to the figure or to nearby text.
- **Not established:** arrows, positions and boundary courses were not observed.

### Evidence table

| Claim | Source | Evidence class | Concept |
| --- | --- | --- | --- |
| German forces were organised in Army Groups B, A and C, north to south, on 10 May | M1; S1 chapter III text | Direct map evidence, matching text | Military position |
| Divisional totals were 28, 44 and 17 (3, 7 and 0 armoured) | M1; S1 chapter III text | Direct map evidence, matching text (one work, not independent) | Military disposition |
| Holland, Belgium, Luxembourg, France and Germany are labelled as separate territories | M1 | Direct map evidence of labels | Not proof of legal status |
| The solid lines represent state frontiers | M1 | Interpretation: unkeyed cartographic convention | International border |
| Army Group boundaries crossing Belgium, Luxembourg and France are operational sector divisions, not territory held | M1 | Interpretation of a keyed symbol | Operational, not control |
| M2 distinguishes an international boundary from other features | M2 text | Extracted legend only | International border |
| Sovereignty, annexation or occupation status of any area on 10 May | None inspected | **Unresolved** | Legal status |
| Course of the frontier at Eupen-Malmedy or around any modern Admin-1 unit | None (M1 is too small to judge) | **Unresolved** | International border |

### Comparison and open questions

- M1 and M2 cannot yet be compared visually. Both label Army Groups A, B and C; no conflict between them can be confirmed or ruled out.
- A dated political map is still needed. HyperWar's index lists a sketch map "Europe in 1939 and 1940" (p. 329, `UK-NWE-Flanders-xv.jpg`), a lead that has not been inspected. It also lists "Forward German Divisions disposed for attack on 10th May, 1940" (p. 345, `-xvii.jpg`).
- Nothing here supports assigning a province, border or capital.
