import type { Block } from "@/lib/content";

function One({ block }: { block: Block }) {
  switch (block.type) {
    case "heading":
      return block.level === 3 ? (
        <h3 className="mt-6 text-xl font-semibold text-zinc-900 dark:text-zinc-50">{block.text}</h3>
      ) : (
        <h2 className="mt-8 text-2xl font-bold text-zinc-900 dark:text-zinc-50">{block.text}</h2>
      );
    case "list":
      return (
        <ul className="mt-4 list-disc space-y-1 pl-6 text-zinc-700 dark:text-zinc-300">
          {block.items.map((it, i) => (
            <li key={i}>{it}</li>
          ))}
        </ul>
      );
    case "paragraph":
    default:
      return <p className="mt-4 leading-8 text-zinc-700 dark:text-zinc-300">{block.text}</p>;
  }
}

export default function ContentBlocks({ blocks }: { blocks: Block[] }) {
  return (
    <>
      {blocks.map((b, i) => (
        <One key={i} block={b} />
      ))}
    </>
  );
}
