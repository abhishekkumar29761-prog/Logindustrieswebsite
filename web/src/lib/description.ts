export type DescriptionBlock = { type: "heading" | "text"; text: string } | { type: "list"; items: string[] };

const heading = /^#{1,3}\s+/;
const bullet = /^[-*•]\s+/;

/** Lines starting with "## " are headings, "- " are bullet points, everything else is text. */
export function parseDescription(description: string): DescriptionBlock[] {
  const blocks: DescriptionBlock[] = [];
  let open: DescriptionBlock | null = null;
  for (const raw of description.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) { open = null; continue; }
    if (heading.test(line)) {
      blocks.push({ type: "heading", text: line.replace(heading, "") });
      open = null;
    } else if (bullet.test(line)) {
      if (open?.type !== "list") { open = { type: "list", items: [] }; blocks.push(open); }
      open.items.push(line.replace(bullet, ""));
    } else if (open?.type === "text") {
      open.text += `\n${line}`;
    } else {
      open = { type: "text", text: line };
      blocks.push(open);
    }
  }
  return blocks;
}

/** The description without its heading and bullet markers, for search engines. */
export function plainDescription(description: string) {
  return description.split(/\r?\n/).map((line) => line.trim().replace(heading, "").replace(bullet, "")).join("\n").trim();
}
