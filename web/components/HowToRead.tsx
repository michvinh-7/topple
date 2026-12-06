/** A short plain-language reading of the tower, folded away until wanted. */
export default function HowToRead() {
  return (
    <details className="how-to-read mt-4 rounded-lg border border-solid border-line bg-stage px-4 py-3 text-sm">
      <summary className="cursor-pointer text-[15px] font-semibold">How to read this tower</summary>
      <div className="mt-3 grid gap-3 text-muted [&_strong]:text-ink">
        <p className="m-0">
          <strong>Top to bottom.</strong> The top row is what the paper concludes. The middle row is the sentences that back those conclusions up, and the bottom row is the sources those sentences cite.
        </p>
        <p className="m-0">
          <strong>Colour is the answer to one question: does what this rests on hold up?</strong> Green holds. Yellow wobbles: a source behind it is weak or only partly supports it. Red has fallen: a source it needs was retracted or contradicts it. Purple means the source was found but its abstract couldn&apos;t confirm the sentence. Hatched grey means the source couldn&apos;t be found or looked up.
        </p>
        <p className="m-0">
          <strong>A claim is only as strong as its weakest main source.</strong> Background sources can dent a claim but never sink it alone.
        </p>
        <p className="m-0">
          <strong>Purple and grey are not failures.</strong> Missing evidence is left out of the score, so it never props a block up or knocks it down. Open a block to see what was read and why.
        </p>
        <p className="m-0">
          <strong>Try it.</strong> Double-click a source to pull it out and watch what depends on it.
        </p>
      </div>
    </details>
  );
}
