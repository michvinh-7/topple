/** Site-wide copy in one place, so a rename or a new link is a one-line change. */
export const WORDMARK = "Topple";
export const TAGLINE =
  "Topple turns a paper's citations into a tower and shows which sources are really holding it up.";
/** The hero's "Watch the demo" button renders only when this is non-empty. */
export const DEMO_VIDEO_URL = "";

/** Topple Live (the Chrome extension) and the pitch deck: who built them and where the files are. */
export const LIVE_CREDIT = { name: "Kishan Rishik Kota", what: "built Topple Live, the Chrome extension, and the pitch deck" };
/** Empty until the deck's blank slide is filled; then "/live/topple-pitch.pdf". The link renders only when set. */
export const LIVE_DECK_URL: string = "";
/** The built extension, zipped by `npm run pack -w extension`. A test holds it to the current source. */
export const LIVE_ZIP_URL = "/live/topple-live.zip";
export const REPO_URL = "https://github.com/michvinh-7/topple";

/** Credit and context for the real paper behind public/papers/demo.json. Update both together. */
export const DEMO_PAPER = {
  tab: "Retraction topples it",
  url: "https://doi.org/10.1186/s12967-023-04582-w",
  credit: "Zhou et al., J Transl Med 2023",
  license: { name: "CC BY 4.0", url: "https://creativecommons.org/licenses/by/4.0/" },
  note: "It relies on data from a study that was retracted after this paper was published.",
  /** The one-sentence result shown above the tower. test/firstVisit.test.tsx holds it to demo.json. */
  finding: "After this paper was published, a study it relies on was retracted. All 3 conclusions fall.",
  checked: "Checked 5 Dec 2026 with Claude Sonnet 5.5, from abstracts.",
};

/** The paper behind public/papers/hcq.json, the second example. test/examples.test.tsx holds the finding to it. */
export const SECOND_PAPER = {
  tab: "Retraction, still standing",
  url: "https://doi.org/10.1371/journal.pone.0261980",
  credit: "Rojas-Serrano et al., PLOS ONE 2022",
  license: { name: "CC BY 4.0", url: "https://creativecommons.org/licenses/by/4.0/" },
  note: "It cites a study that was later retracted, and says so.",
  finding: "It cites a retracted study only as background, so its conclusion holds. Pull the trial's own result and it falls.",
  checked: "Checked 5 Dec 2026 with Claude Sonnet 5.5, from abstracts.",
};
