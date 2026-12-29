import { Fragment } from "react";
import { descriptionBlocks } from "@/lib/listing-layout";

/** Opis oferty z ASARI jako akapity i listy (treść bez zmian). */
export function OfferDescription({ text }: { text: string }) {
  return (
    <div className="max-w-prose space-y-4 text-gray-700 leading-relaxed break-words">
      {descriptionBlocks(text).map((block, i) => {
        if (block.kind === "heading") {
          return (
            <h3 key={i} className="pt-2 font-semibold text-brand-navy">
              {block.text}
            </h3>
          );
        }
        if (block.kind === "list") {
          return (
            <ul key={i} className="list-disc space-y-1.5 pl-5 marker:text-brand-blue">
              {block.items.map((item, j) => (
                <li key={j}>{item}</li>
              ))}
            </ul>
          );
        }
        return (
          <p key={i}>
            {block.lines.map((line, j) => (
              <Fragment key={j}>
                {j > 0 && <br />}
                {line}
              </Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
}
