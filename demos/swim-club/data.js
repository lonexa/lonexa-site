// Made-up members of a made-up pool. Every name, number and address here is fictional.
// The "photos" are drawn SVG figures, not pictures of real people; in a real club the board (or the family)
// takes a phone photo from the member's pass screen.

export const CLUB = {
  name: "Bramble Creek Swim Club",
  short: "Bramble Creek",
  season: "2027",
  opens: "2027-05-29",
  closes: "2027-09-06",
  guestFee: 10,
  address: "100 Bramble Creek Way (fictional)",
};

const SKIN = ["#f2d3b1", "#e0ac7e", "#c68a5a", "#8d5a3b", "#5c3b28", "#f5dcc4"];
const SHIRT = ["#ef6f6c", "#2a9d8f", "#e9c46a", "#7b6cf6", "#f4a261", "#3d8bfd", "#e76fae", "#52b788"];
const BG = ["#d8f3f0", "#fde9d9", "#e7ecff", "#fff4cc", "#e6f6e6", "#fbe4ef"];

/** Draw a simple family "photo" as an SVG data URL: adults tall, kids short, consistent colors per family. */
export function familyArt(family) {
  const seed = [...family.name].reduce((n, c) => n + c.charCodeAt(0), family.number);
  const people = family.people;
  const w = 240, h = 180, step = w / (people.length + 1);
  const figs = people.map((p, i) => {
    const kid = p.kind === "child";
    const x = step * (i + 1), s = kid ? 0.72 : 1;
    const skin = SKIN[(seed + (kid ? 1 : 0) * 2 + i) % SKIN.length];
    const shirt = SHIRT[(seed + i * 3) % SHIRT.length];
    const headY = h - (kid ? 92 : 128), r = 17 * s;
    return `<g><rect x="${x - 22 * s}" y="${headY + r + 4}" width="${44 * s}" height="${h - headY}" rx="${18 * s}" fill="${shirt}"/>` +
      `<circle cx="${x}" cy="${headY}" r="${r}" fill="${skin}"/>` +
      `<circle cx="${x - 5 * s}" cy="${headY - 2}" r="1.8" fill="#333"/><circle cx="${x + 5 * s}" cy="${headY - 2}" r="1.8" fill="#333"/>` +
      `<path d="M${x - 6 * s} ${headY + 6 * s} q${6 * s} ${5 * s} ${12 * s} 0" stroke="#333" stroke-width="1.6" fill="none"/></g>`;
  }).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="${BG[seed % BG.length]}"/>` +
    `<path d="M0 ${h - 30} q60 -14 120 0 t120 0 V${h} H0z" fill="#9ad8f0" opacity=".7"/>${figs}</svg>`;
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}

const fam = (number, name, type, status, start, used, people) => ({
  id: `f${number}`, number, name, type, status, expires: CLUB.closes,
  guestPassesStart: start, guestPassesLeft: start - used, photo: null,
  people: people.map(([n, kind], i) => ({ id: `f${number}-${i}`, name: n, kind })),
});

export function seedState() {
  return {
    version: 1,
    families: [
      fam(1001, "Abernathy", "family", "paid", 10, 2, [["Dana", "adult"], ["Chris", "adult"], ["Milo", "child"], ["June", "child"]]),
      fam(1004, "Baptiste", "couple", "paid", 6, 0, [["Renee", "adult"], ["Marcus", "adult"]]),
      fam(1009, "Castellanos", "family", "paid", 10, 7, [["Ana", "adult"], ["Luis", "adult"], ["Sofia", "child"], ["Mateo", "child"], ["Elena", "child"]]),
      fam(1012, "Dempsey", "single", "paid", 4, 1, [["Grace", "adult"]]),
      fam(1017, "Eckert", "family", "unpaid", 10, 0, [["Paul", "adult"], ["Kim", "adult"], ["Ava", "child"]]),
      fam(1021, "Fairbanks", "family", "paid", 10, 10, [["Tom", "adult"], ["Rosa", "adult"], ["Eli", "child"], ["Nora", "child"]]),
      fam(1026, "Gutierrez", "family", "paid", 10, 3, [["Maria", "adult"], ["Ben", "child"], ["Lily", "child"]]),
      fam(1030, "Hollis", "senior", "paid", 4, 0, [["Walter", "adult"], ["June", "adult"]]),
      fam(1033, "Iverson", "family", "suspended", 10, 0, [["Kyle", "adult"], ["Tara", "adult"], ["Finn", "child"]]),
      fam(1038, "Jablonski", "family", "paid", 10, 4, [["Piotr", "adult"], ["Hannah", "adult"], ["Zoe", "child"], ["Max", "child"]]),
      fam(1042, "Kowalczyk", "couple", "paid", 6, 5, [["Adam", "adult"], ["Beth", "adult"]]),
      fam(1047, "Lindqvist", "family", "paid", 10, 1, [["Erik", "adult"], ["Maya", "adult"], ["Oskar", "child"], ["Ida", "child"], ["Leo", "child"]]),
    ],
    checkins: [],
    renewals: [],
    outbox: [],
    lastSync: null,
  };
}
