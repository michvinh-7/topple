import type { GreyNote } from "../lib/greyNote";
import { Button } from "./ui/button";

/** Said above a paper's tower, so a reader knows what grey means before wondering. */
export default function GreyNotice({ note, onCheck }: { note: GreyNote; onCheck?: () => void }) {
  return (
    <div role="note" className="mb-3 flex flex-col items-start gap-2 rounded-lg border border-solid border-line bg-stage p-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <div className="min-w-0">
        <p className="m-0 font-semibold text-ink">{note.title}</p>
        <p className="m-0 mt-1 text-sm text-muted">{note.detail}</p>
      </div>
      {onCheck && <Button className="shrink-0" onClick={onCheck}>Check one by pasting from it</Button>}
    </div>
  );
}
