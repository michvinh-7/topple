"use client";

import { useState, type ReactNode } from "react";
import type { Graph } from "@topple/core";
import ExampleTabs from "./ExampleTabs";
import PaperView from "./PaperView";

export interface Example {
  tab: string;
  graph: Graph;
  headline: string;
  caption: ReactNode;
}

/** The home page's example papers, one tower at a time. Each switch starts that paper's tower afresh. */
export default function Examples({ examples }: { examples: Example[] }) {
  const [selected, setSelected] = useState(0);
  // Switching rebuilds the whole view, tabs included, so the new tab has to take focus back.
  const [switched, setSwitched] = useState(false);
  const { graph, headline, caption } = examples[selected];
  return (
    <PaperView
      key={selected}
      graph={graph}
      headline={headline}
      caption={caption}
      compact
      replay
      tabs={
        <ExampleTabs
          names={examples.map((e) => e.tab)}
          selected={selected}
          takeFocus={switched}
          onSelect={(i) => {
            setSelected(i);
            setSwitched(true);
          }}
        />
      }
    />
  );
}
