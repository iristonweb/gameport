import React from "react";
/** Минимальный безопасный markdown-рендерер: заголовки, списки, жирный, код, цитаты, абзацы. */
function inline(text: string, key: number): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((p, i) => {
    if (p.startsWith("**") && p.endsWith("**")) return <strong key={`${key}-${i}`}>{p.slice(2, -2)}</strong>;
    if (p.startsWith("`") && p.endsWith("`")) return <code key={`${key}-${i}`} className="rounded bg-[#161A17]/8 px-1.5 py-0.5 font-mono text-[0.85em]">{p.slice(1, -1)}</code>;
    return <React.Fragment key={`${key}-${i}`}>{p}</React.Fragment>;
  });
}
export default function Markdown({ content }: { content: string }) {
  const blocks = content.split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
  return (
    <div className="space-y-4 text-[15px] leading-relaxed text-[#2A312B]">
      {blocks.map((block, i) => {
        if (block.startsWith("### ")) return <h3 key={i} className="font-display pt-4 text-2xl font-bold">{inline(block.slice(4), i)}</h3>;
        if (block.startsWith("## ")) return <h2 key={i} className="font-display pt-4 text-3xl font-bold">{inline(block.slice(3), i)}</h2>;
        if (block.startsWith("# ")) return <h1 key={i} className="font-display pt-4 text-4xl font-bold">{inline(block.slice(2), i)}</h1>;
        if (block.startsWith("> ")) return <blockquote key={i} className="border-l-4 border-[#C9F24D] bg-[#F2F1EA] px-4 py-3 italic">{inline(block.replace(/^> /gm, ""), i)}</blockquote>;
        if (block.startsWith("- ")) {
          return (
            <ul key={i} className="space-y-1.5 pl-1">
              {block.split("\n").filter((l) => l.startsWith("- ")).map((l, j) => (
                <li key={j} className="flex gap-2.5">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#0E2A1F]" />
                  <span>{inline(l.slice(2), i * 100 + j)}</span>
                </li>
              ))}
            </ul>
          );
        }
        if (/^\d+\.\s/.test(block)) {
          return (
            <ol key={i} className="space-y-1.5 pl-1">
              {block.split("\n").map((l, j) => (
                <li key={j} className="flex gap-2.5">
                  <span className="font-mono text-sm font-bold text-[#0E2A1F]">{j + 1}.</span>
                  <span>{inline(l.replace(/^\d+\.\s/, ""), i * 100 + j)}</span>
                </li>
              ))}
            </ol>
          );
        }
        if (block.startsWith("```")) {
          return <pre key={i} className="overflow-x-auto rounded-lg bg-[#0E2A1F] p-4 font-mono text-sm text-[#F2F1EA]">{block.replace(/```\w*\n?/g, "").replace(/```$/, "")}</pre>;
        }
        return <p key={i}>{inline(block, i)}</p>;
      })}
    </div>
  );
}
