"""Build a second, fresh citation set, separate from eval/citations.jsonl.

    python eval/expand_citations.py [--retracted 400]

Same method as topple_pipeline.eval_candidates, with rules fixed before the run:
- nothing already in eval/citations.jsonl is reused;
- rows whose title starts with "retract" or "withdraw" are skipped. In the 6 Dec 2026 run, titles that
  open with an HTML tag slipped past this: 35 of the 400 retracted rows start that way. The verdict comes
  from the DOI, not the title, and the set was kept as built;
- at most 40 retracted papers per publication year;
- the made-up references below were written by Claude, and each is kept only if no registry knows it.
Rows are written as they are found, so a stopped run can be started again.
"""

import argparse
import asyncio
import json
import random
import re
from pathlib import Path

from topple_pipeline import eval_candidates as ec
from topple_pipeline.http import UpstreamError, make_client, polite_params

OLD = Path("eval/citations.jsonl")
OUT = Path("eval/citations-fresh.jsonl")
PER_YEAR = 40
NOTICE = re.compile(r"(?i)^\W*(retract|withdr)")

# journal -> (full name, DOI pattern with {y}=year and {n}=number). The DOIs are invented.
J = {
    "J Hydrol": ("Journal of Hydrology", "10.1016/j.jhydrol.{y}.9{n}7"),
    "Appl Energy": ("Applied Energy", "10.1016/j.apenergy.{y}.9{n}3"),
    "Comput Educ": ("Computers & Education", "10.1016/j.compedu.{y}.9{n}1"),
    "Food Chem": ("Food Chemistry", "10.1016/j.foodchem.{y}.9{n}9"),
    "Sci Total Environ": ("Science of the Total Environment", "10.1016/j.scitotenv.{y}.9{n}4"),
    "PLoS ONE": ("PLoS ONE", "10.1371/journal.pone.9{n}"),
    "Sci Rep": ("Scientific Reports", "10.1038/s41598-0{yy}-9{n}-8"),
    "Sensors": ("Sensors", "10.3390/s{yy}9{n}"),
    "Sustainability": ("Sustainability", "10.3390/su{yy}9{n}"),
}

# title | journal | year. Every title is invented. Even-numbered rows get a DOI, odd ones do not.
FAKE = """
Seasonal baseflow memory in gravel-bed headwater catchments|J Hydrol|2018
Rooftop array soiling losses under intermittent monsoon rainfall|Appl Energy|2019
Handwritten annotation habits and delayed recall in lecture courses|Comput Educ|2020
Polyphenol retention in vacuum-dried blackcurrant pomace powders|Food Chem|2017
Road-salt pulses and amphibian larval survival in retention ponds|Sci Total Environ|2021
Neighbourhood tree canopy and evening walking among retired adults|PLoS ONE|2019
Circadian timing of wound closure in cultured keratinocyte sheets|Sci Rep|2020
Drift compensation for low-cost soil moisture probes in orchards|Sensors|2021
Repair cafe attendance and household appliance replacement rates|Sustainability|2022
Groundwater recharge lags beneath terraced vineyards in dry summers|J Hydrol|2020
Demand response fatigue among small commercial refrigeration users|Appl Energy|2021
Peer-written hint banks in introductory programming laboratories|Comput Educ|2018
Lipid oxidation markers during chilled storage of smoked trout|Food Chem|2019
Tyre-wear particle settling in stormwater bioretention soils|Sci Total Environ|2022
Bicycle commuting and self-reported concentration at morning work|PLoS ONE|2018
Substrate stiffness shifts spreading speed in migrating fibroblasts|Sci Rep|2021
Acoustic leak localisation in ageing polyethylene water mains|Sensors|2019
Community seed libraries and backyard crop diversity over five years|Sustainability|2020
Snowmelt isotope signatures in small alpine tributary networks|J Hydrol|2017
Thermal storage sizing for greenhouse heating in cold inland valleys|Appl Energy|2018
Captioned video pacing and comprehension among second language learners|Comput Educ|2021
Enzymatic browning delay in apple slices using rhubarb extracts|Food Chem|2020
Artificial light spill and moth visitation on suburban hedgerows|Sci Total Environ|2019
Public library opening hours and adolescent study routines|PLoS ONE|2021
Leaf wetting duration alters spore germination on strawberry foliage|Sci Rep|2019
Wearable strain sensing for posture feedback during warehouse lifting|Sensors|2020
Shared tool lockers and renovation waste in apartment buildings|Sustainability|2021
Evaporation suppression by floating covers on farm reservoirs|J Hydrol|2022
Voltage clustering in feeders with mixed vehicle charging schedules|Appl Energy|2020
Spaced quizzing frequency in undergraduate anatomy modules|Comput Educ|2019
Acrylamide precursors in home-roasted chickpea snack varieties|Food Chem|2021
Microbial recolonisation of urban stream gravels after dredging|Sci Total Environ|2018
Pet ownership and weekend sleep timing in shift-working households|PLoS ONE|2020
Magnetotactic response thresholds in sediment bacterial isolates|Sci Rep|2018
Vibration-based looseness detection for playground equipment joints|Sensors|2022
Farmers market access and vegetable waste in peri-urban districts|Sustainability|2019
Hyporheic exchange variability around engineered log jams|J Hydrol|2019
Heat pump defrost scheduling using humidity forecast ensembles|Appl Energy|2022
Notification muting and sustained attention during online seminars|Comput Educ|2022
Volatile compound profiles of sourdough fermented with rye bran|Food Chem|2018
Green wall irrigation runoff chemistry across four planting media|Sci Total Environ|2020
Volunteer tenure and retention in food rescue organisations|PLoS ONE|2022
Temperature ramps and nest relocation decisions in ant colonies|Sci Rep|2022
Optical turbidity sensing with ambient light rejection for hatcheries|Sensors|2018
Second-hand school uniform exchanges and family spending patterns|Sustainability|2018
Sediment connectivity after culvert removal in forest road networks|J Hydrol|2021
Biogas upgrading losses at intermittently operated dairy digesters|Appl Energy|2017
Typing speed and written exam length in computer-based assessment|Comput Educ|2017
Anthocyanin stability in purple maize beverages under light exposure|Food Chem|2022
Playground surface materials and summer heat storage in schoolyards|Sci Total Environ|2017
Commute noise exposure and afternoon fatigue in call centre staff|PLoS ONE|2017
Feather microstructure and water shedding in urban pigeon plumage|Sci Rep|2017
Bluetooth proximity drift in crowded museum visitor tracking|Sensors|2017
Rental clothing uptake and wardrobe turnover among young professionals|Sustainability|2023
Antecedent moisture controls on nitrate flushing in tile drains|J Hydrol|2016
Facade shading control preferences in open-plan office retrofits|Appl Energy|2023
Collaborative debugging roles in secondary school robotics clubs|Comput Educ|2023
Salt reduction in fermented cabbage using seaweed mineral blends|Food Chem|2023
Compost amendment effects on metal mobility in allotment gardens|Sci Total Environ|2023
Daylight saving transitions and gym attendance in university students|PLoS ONE|2016
Surface roughness and biofilm shear resistance in aquarium tubing|Sci Rep|2023
Capacitive fill-level monitoring for municipal glass recycling bins|Sensors|2023
Workplace mending workshops and employee attitudes to reuse|Sustainability|2017
Ice jam timing under altered reservoir release schedules|J Hydrol|2023
Kitchen extractor standby draw across older rental housing stock|Appl Energy|2016
Margin comment tone and revision depth in peer review exercises|Comput Educ|2016
Pectin yield from discarded quince cores by mild acid extraction|Food Chem|2016
Windbreak spacing and pesticide drift capture along orchard edges|Sci Total Environ|2016
Choir participation and name recall among newly arrived residents|PLoS ONE|2023
Pollen grain adhesion to charged polymer mesh under crosswinds|Sci Rep|2016
Inertial detection of door slamming events in student housing|Sensors|2016
Cargo trike delivery adoption by independent neighbourhood florists|Sustainability|2016
Dry-well infiltration decline after a decade of roof runoff|J Hydrol|2015
Elevator regenerative braking recovery in mid-rise residential blocks|Appl Energy|2015
Seating rotation and question asking in large first-year lectures|Comput Educ|2015
Crust colour prediction in flatbreads from flour ash content|Food Chem|2015
Ash deposition on rooftop rainwater tanks after prescribed burns|Sci Total Environ|2015
Shared meal frequency and flatmate conflict in student households|PLoS ONE|2015
Knot tightening hysteresis in braided biodegradable fishing line|Sci Rep|2015
Thermal imaging of overheated bearings on small conveyor lines|Sensors|2015
Reusable cup deposit schemes at weekend outdoor sporting events|Sustainability|2015
""".strip().splitlines()

FIRST = ["Arvelle", "Boateng", "Corrin", "Dahlqvist", "Esparza", "Faroukh", "Gillanders", "Hovsepian"]
SECOND = ["Ibekwe", "Jorvik", "Kalnins", "Lourenço", "Matsuoka", "Nwachukwu", "Ostrander"]


def made_up() -> list[tuple]:
    out = []
    for i, line in enumerate(FAKE):
        title, short, year = line.split("|")
        full, pattern = J[short]
        y = int(year)
        doi = pattern.format(y=y, yy=y % 100, n=4100 + i * 37) if i % 2 == 0 else None
        who = f"{FIRST[i % len(FIRST)]} R, {SECOND[i % len(SECOND)]} T"
        out.append((f"{who}. {title}. {short} {y}.", doi, title, y, full))
    return out


def read(path: Path) -> list[dict]:
    if not path.exists():
        return []
    return [json.loads(x) for x in path.read_text(encoding="utf-8").splitlines() if x.strip()]


async def build(want: int) -> None:
    done = read(OUT)
    seen = {r["doi"].lower() for r in read(OLD) + done if r.get("doi")}
    titles = {r["title"].lower() for r in read(OLD) + done if r.get("title")}
    per_year: dict[int, int] = {}
    have = 0
    for r in done:
        if r["label"] == "retracted":
            have += 1
            per_year[r["year"]] = per_year.get(r["year"], 0) + 1

    def save(row: dict) -> None:
        seen.add((row.get("doi") or "").lower())
        titles.add(row["title"].lower())
        with OUT.open("a", encoding="utf-8") as f:
            f.write(json.dumps({k: v for k, v in row.items() if not k.startswith("_")}, ensure_ascii=False) + "\n")

    async with make_client() as client:
        print("checking the made-up references ...", flush=True)
        for raw, doi, title, year, venue in made_up():
            if title.lower() in titles:
                continue
            if await ec.really_absent(client, doi, title):
                save({"raw": raw, "doi": doi, "title": title, "year": year, "venue": venue,
                      "kind": "journal_article", "label": "fabricated"})
            else:
                print("  dropped (a registry knows it, or could not be checked):", title, flush=True)

        tried: set[str] = set()
        empty = 0
        while have < want and empty < 5:
            try:
                data = await ec._get(client, ec.CROSSREF, polite_params({
                    "filter": "update-type:retraction,from-pub-date:2008-01-01", "sample": 100,
                    "select": "DOI,update-to"}))
            except UpstreamError:
                empty += 1
                continue
            batch = []
            for item in ((data or {}).get("message") or {}).get("items") or []:
                for u in item.get("update-to") or []:
                    d = str(u.get("DOI") or "").lower()
                    if d and str(u.get("type", "")).lower() == "retraction" and d not in seen and d not in tried:
                        tried.add(d)
                        batch.append(d)
            random.shuffle(batch)
            before = have
            for d in batch:
                if have >= want:
                    break
                try:
                    data = await ec._get(client, f"{ec.CROSSREF}/{d}", polite_params())
                except UpstreamError:
                    continue
                row = ec.work_row((data or {}).get("message") or {})
                if not row or row["doi"] in seen or NOTICE.match(row["title"]) or per_year.get(row["year"], 0) >= PER_YEAR:
                    continue
                per_year[row["year"]] = per_year.get(row["year"], 0) + 1
                control = await ec.control_for(client, row)
                save({**row, "label": "retracted"})
                have += 1
                if control and control["doi"] not in seen and not NOTICE.match(control["title"]):
                    save(control)
                if have % 20 == 0:
                    print(f"  {have} of {want} retracted papers", flush=True)
            empty = 0 if have > before else empty + 1

    rows = read(OUT)
    print({label: sum(r["label"] == label for r in rows) for label in ("retracted", "ok", "fabricated")}, "->", OUT)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--retracted", type=int, default=400)
    asyncio.run(build(ap.parse_args().retracted))


if __name__ == "__main__":
    main()
