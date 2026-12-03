// Builds one SVG card per recently pushed public repository and rewrites the
// block between the RECENT_PROJECTS markers in README.md to show them.
import { readFileSync, writeFileSync, mkdirSync, readdirSync, rmSync } from "node:fs";

const USER = process.env.GITHUB_REPOSITORY_OWNER || "Timttbe";
const LIMIT = 6;
const CARD_DIR = "assets/projects";

const LANGUAGE_COLORS = {
  "C++": "#f34b7d",
  C: "#a8b9cc",
  "C#": "#178600",
  TypeScript: "#3178c6",
  JavaScript: "#f1e05a",
  Python: "#3572a5",
  HTML: "#e34c26",
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const escapeXml = (text) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// Splits a description into at most two lines that fit the card.
function wrap(text, maxChars = 50, maxLines = 2) {
  const lines = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    if ((line + " " + word).trim().length <= maxChars) {
      line = (line + " " + word).trim();
    } else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) {
    lines.length = maxLines;
    lines[maxLines - 1] = lines[maxLines - 1].replace(/\s*\S*$/, "") + "…";
  }
  return lines;
}

function card(repo) {
  const date = new Date(repo.pushed_at);
  const updated = `Updated ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
  const language = repo.language || "Code";
  const color = LANGUAGE_COLORS[language] || "#8b949e";
  const lines = wrap(repo.description || "");
  const font = "-apple-system,BlinkMacSystemFont,Segoe UI,Helvetica,Arial,sans-serif";

  const description = lines
    .map((l, i) => `<text x="20" y="${62 + i * 19}" fill="#FFFFFF" fill-opacity="0.8" font-family="${font}" font-size="13">${escapeXml(l)}</text>`)
    .join("\n  ");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="420" height="130" viewBox="0 0 420 130">
  <title>${escapeXml(repo.name)}</title>
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#0D1117"/>
      <stop offset="1" stop-color="#0E3B4D"/>
    </linearGradient>
    <clipPath id="card"><rect x="1" y="1" width="418" height="128" rx="10"/></clipPath>
  </defs>
  <g clip-path="url(#card)">
    <rect width="420" height="130" fill="url(#bg)"/>
    <path d="M0 118 Q52 110 105 118 T210 118 T315 118 T420 118 V130 H0 Z" fill="#0096C7" fill-opacity="0.35"/>
  </g>
  <rect x="1" y="1" width="418" height="128" rx="10" fill="none" stroke="#00B4D8" stroke-opacity="0.45"/>
  <g transform="translate(386 34) scale(0.8)">
    <path d="M-15 -7 L-23 -14 L-12 -11 Z" fill="#F2B705"/>
    <ellipse cx="0" cy="-4" rx="15" ry="9" fill="#FFD23F"/>
    <ellipse cx="-2" cy="-6" rx="7" ry="4" fill="#F2B705"/>
    <circle cx="9" cy="-17" r="7" fill="#FFD23F"/>
    <path d="M15 -19 L23 -16.5 L15 -14 Z" fill="#FF8C1A"/>
    <circle cx="11" cy="-19" r="1.4" fill="#1A1A1A"/>
  </g>
  <text x="20" y="36" fill="#FFFFFF" font-family="${font}" font-size="17" font-weight="700">${escapeXml(repo.name)}</text>
  ${description}
  <circle cx="26" cy="104" r="5" fill="${color}"/>
  <text x="37" y="108" fill="#FFFFFF" fill-opacity="0.85" font-family="${font}" font-size="12">${escapeXml(language)}</text>
  <text x="400" y="108" text-anchor="end" fill="#FFFFFF" fill-opacity="0.6" font-family="${font}" font-size="12">${updated}</text>
</svg>
`;
}

const headers = { Accept: "application/vnd.github+json" };
if (process.env.GH_TOKEN) headers.Authorization = `Bearer ${process.env.GH_TOKEN}`;

const response = await fetch(`https://api.github.com/users/${USER}/repos?per_page=100&sort=pushed`, { headers });
if (!response.ok) throw new Error(`GitHub API answered ${response.status}`);

const repos = (await response.json())
  .filter((r) => !r.fork && !r.private && r.name !== USER)
  .slice(0, LIMIT);

mkdirSync(CARD_DIR, { recursive: true });
for (const file of readdirSync(CARD_DIR)) rmSync(`${CARD_DIR}/${file}`);
for (const repo of repos) writeFileSync(`${CARD_DIR}/${repo.name}.svg`, card(repo));

const block = [
  "<p align=\"center\">",
  ...repos.map((r) => `  <a href="${r.html_url}"><img src="${CARD_DIR}/${r.name}.svg" alt="${escapeXml(r.name)}" width="49%" /></a>`),
  "</p>",
].join("\n");

const readme = readFileSync("README.md", "utf8");
const updated = readme.replace(
  /(<!-- RECENT_PROJECTS:START -->)[\s\S]*?(<!-- RECENT_PROJECTS:END -->)/,
  `$1\n${block}\n$2`,
);
writeFileSync("README.md", updated);
