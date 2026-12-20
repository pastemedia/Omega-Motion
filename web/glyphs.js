// Original toolbar glyphs • GPL-3.0-or-later
for (const [key, path] of Object.entries({
  layout:
    "M3 5Q3 3 5 3H19Q21 3 21 5V19Q21 21 19 21H5Q3 21 3 19ZM3 15H21M8 3V15M16 3V15",
  film: "M6 4H18Q21 4 21 7V17Q21 20 18 20H6Q3 20 3 17V7Q3 4 6 4ZM10 8L16 12L10 16Z",
  type: "M4 8V4H20V8M12 4V20M8 20H16",
  folders:
    "M3 18V7Q3 5 5 5H10L13 8H19Q21 8 21 10V18Q21 20 19 20H5Q3 20 3 18ZM7 12H17M7 16H13",
  share: "M5 11V18Q5 21 8 21H16Q19 21 19 18V11M12 15V3M7 8L12 3L17 8",
  package: "M3 7L12 3L21 7V17L12 21L3 17ZM3 7L12 11L21 7M12 11V21M8 5L16 9",
  music: "M3 9V15M7 5V19M11 8V16M15 3V21M19 7V17M22 11V13",
  sparkles: "M10 3Q11 12 19 13Q11 14 10 22Q9 14 2 13Q9 12 10 3ZM19 2V8M16 5H22",
  upload: "M3 14V18Q3 21 6 21H18Q21 21 21 18V14M12 16V3M7 8L12 3L17 8",
  maximize:
    "M3 9V5Q3 3 5 3H9M15 3H19Q21 3 21 5V9M21 15V19Q21 21 19 21H15M9 21H5Q3 21 3 19V15",
}))
  symbols[key] =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="' +
    path +
    '"/></svg>';
