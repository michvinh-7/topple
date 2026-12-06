# Who Topple Live is for: user stories

Written 5 Dec 2026 to decide what to add to Topple Live (the Chrome extension) before and after the 7 Dec deadline. The paper-tower stories are in [user-stories.md](user-stories.md). These are hypotheses from how people use text and chatbots, not interview findings; nobody outside the team has used Topple Live on their own work yet.

## What Topple Live does today (so stories can be judged against it)

- Select text on any page (or paste it into the side panel), then right-click or press Ctrl/Cmd+Shift+Y.
- Reads **up to 5,000 characters** and picks out **up to 6 claims**. Each claim gets a verdict (supported, shaky, unsupported, couldn't verify), the deciding quote from each abstract, and a mini tower you can pull sources from.
- A source the text names is looked up and checked for retraction. A claim that names no source gets the top 3 related papers from OpenAlex, which can make it wobble but not fall.
- A figure such as "45%" that no backing abstract contains is flagged.
- Highlights each claim on the page in its verdict colour. Never writes into editors or text boxes.
- Keeps the last 20 checks. Own Anthropic or Gemini key in Settings. 30 checks per hour per visitor on the shared server.
- Grades from abstracts only. Shows what the evidence supports, not whether a claim is true.

**Two things that decide who can use it at all:**

1. **Installing it takes a developer's setup.** It isn't on the Chrome Web Store. Anyone who wants it must clone the repo, run `npm ci` and a build, then load the `dist` folder.
2. **It points at `http://localhost:8000` by default.** A freshly loaded copy does nothing useful until the user runs their own server or changes Settings. "Try a sample" works with no server, but is a saved demo.

## Stories

### 1. People checking what a chatbot told them

| # | Story | Today | Gap |
|---|---|---|---|
| C1 | As someone who asked **ChatGPT or Claude for sources**, I want to know if the cited studies exist and say what the answer claims, so that I don't repeat an invented citation. | Works. Select the answer; pasted markdown and link chips are cleaned. Named sources are looked up, so a made-up DOI shows as not found. | Needs installing (above). |
| C2 | As a **student writing an essay with AI help**, I want to check my draft before I hand it in, so that I'm not caught citing something that isn't real. | Partly. Works 5,000 characters and 6 claims at a time. | Longer drafts need several checks; no "check the rest". |
| C3 | As a **heavy chatbot user**, I want a check right under each answer, so that I don't have to select and copy. | No. | A button on chat pages. Needs broad site access and is the most invasive change. |

### 2. Writers

| # | Story | Today | Gap |
|---|---|---|---|
| W1 | As a **writer drafting a literature review in Google Docs**, I want my paragraph's claims checked against the papers I cite, so that I find the weak ones early. | Works on a selected paragraph. Highlights never alter the editor. | Highlights can't appear inside editors by design, so results live in the side panel only. |
| W2 | As a **science journalist**, I want to check a claim in a press release or article, so that I know whether the study behind it says that. | Works if the text names the study. If not, Topple finds related papers, and says they are "found by Topple", not cited. | Clear in the panel; a claim with no named source is only a loose check. |
| W3 | As a **health or policy writer**, I want to check a statistic, so that I don't print a wrong number. | The figure check does this: it warns when no backing abstract contains the figure. | Abstracts often leave numbers out, so "unconfirmed" is common. Say that plainly. |

### 3. Reviewers and teachers

| # | Story | Today | Gap |
|---|---|---|---|
| V1 | As a **peer reviewer**, I want to check a paragraph of a manuscript's introduction, so that I can say which citations don't say what is claimed. | Works on selected text. | Results can't be attached to a review: no copy or export from the panel. |
| V2 | As a **teacher**, I want to show a class how a claim falls when its source is retracted, so that they learn to check. | The mini tower with "pull a source" does it. | A ready example without a server: "Try a sample" exists but is illustrative. |
| V3 | As a **supervisor**, I want a student to send me what they checked, so that I can see the evidence. | History is local to the browser. | No share or copy of a result. |

## Ranking what to add

"Reach" is how many of the people above could use it at all.

| Feature | Serves | Value | Effort | Risk | Call |
|---|---|---|---|---|---|
| **A ready-to-install download**: a built zip on the site, pointing at the hosted server by default, with a three-step install | everyone; judges | Highest: today almost nobody can try it | Small to medium: zip the build, change the default server, update the Install section | Low, but the shared server's 30 per hour limit and daily spend cap apply | Do before Monday |
| **Copy results** from the side panel (plain text or Markdown: claim, verdict, quote, source, DOI) | V1 V3 W1 W2 | High: the answer people take away | Small: the web report builder already does this | Low | Do before Monday |
| Clear message when the hourly limit or spend cap is hit, with how to add an own key | all | Medium | Small | Low | Do with the first item |
| Check text longer than 5,000 characters in several passes | C2 W1 V1 | Medium | Medium: split on paragraphs, run in turn, merge; each pass costs | Medium: cost and the hourly limit | After the hackathon |
| "Check this citation": select a reference and see if it exists and is retracted | C1 V1 | Medium | Medium: reuses the reference-list check, needs a synchronous route | Medium | After the hackathon |
| Open a result as a full tower on the website | V3 | Low to medium | Medium: needs storage | Medium | After the hackathon |
| A check button on chat pages | C3 | High for chatbot users | Large; needs permission to act on those sites | High: review, privacy, page changes | After the hackathon, if ever |
| Chrome Web Store listing | everyone | High long term | Medium: store review, privacy policy | Medium: review time | After the hackathon |
| Firefox or Safari | a few | Low | Large | Medium | No |

Edge and Brave run Chrome extensions, so they should work; this hasn't been tested.

## Suggested next steps

1. Before Monday: the ready-to-install download (default server, zip, Install section), plus copy results and a friendlier limit message.
2. Put a three-line install on the video and in the submission, so a judge can try it in a minute.
3. After the deadline: put Topple Live in front of two or three people who use chatbots for sources, and let what they hit decide the order of the rest.
