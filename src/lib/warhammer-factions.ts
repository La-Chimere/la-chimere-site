// Liste figée des factions Warhammer 40,000 jouables en liste standard
// (matched play), proposée dans le sélecteur d'armée d'une ligue. Volontai-
// rement réduite par rapport à la liste complète d'un site de référence
// (ex. 40k.app) : pas de sous-factions/thèmes cosmétiques (septs T'au,
// dynasties Necron...), et côté Imperium seulement ce qui a son propre
// codex/detachment en jeu standard (ni Imperial Agents — une liste d'alliés
// multi-corps, pas une armée à part —, ni Titan Legions — réservé à
// l'Apocalypse —, ni les chapitres Space Marines "successeurs" qui jouent
// avec les règles de base Space Marines sans codex propre).
//
// Les icônes sont hébergées dans le bucket Storage public "faction-icons"
// (voir migration 0020) plutôt que commitées dans ce dépôt (public sur
// GitHub) — dessins originaux d'un site tiers (40k.app), repris pour un
// usage interne à un petit club, pas republiés dans le code source.
export interface WarhammerFaction {
  slug: string;
  name: string;
  group: "imperium" | "spaceMarines" | "chaos" | "xenos";
}

export const WARHAMMER_40K_FACTIONS: WarhammerFaction[] = [
  { slug: "adepta-sororitas", name: "Adepta Sororitas", group: "imperium" },
  { slug: "adeptus-custodes", name: "Adeptus Custodes", group: "imperium" },
  { slug: "adeptus-mechanicus", name: "Adeptus Mechanicus", group: "imperium" },
  { slug: "astra-militarum", name: "Astra Militarum", group: "imperium" },
  { slug: "imperial-knights", name: "Imperial Knights", group: "imperium" },

  { slug: "space-marines", name: "Space Marines", group: "spaceMarines" },
  { slug: "black-templars", name: "Black Templars", group: "spaceMarines" },
  { slug: "blood-angels", name: "Blood Angels", group: "spaceMarines" },
  { slug: "dark-angels", name: "Dark Angels", group: "spaceMarines" },
  { slug: "deathwatch", name: "Deathwatch", group: "spaceMarines" },
  { slug: "grey-knights", name: "Grey Knights", group: "spaceMarines" },
  { slug: "space-wolves", name: "Space Wolves", group: "spaceMarines" },

  { slug: "chaos-daemons", name: "Chaos Daemons", group: "chaos" },
  { slug: "chaos-knights", name: "Chaos Knights", group: "chaos" },
  { slug: "chaos-space-marines", name: "Chaos Space Marines", group: "chaos" },
  { slug: "chaos-titan-legions", name: "Chaos Titan Legions", group: "chaos" },
  { slug: "death-guard", name: "Death Guard", group: "chaos" },
  { slug: "emperors-children", name: "Emperor's Children", group: "chaos" },
  { slug: "thousand-sons", name: "Thousand Sons", group: "chaos" },
  { slug: "world-eaters", name: "World Eaters", group: "chaos" },

  { slug: "aeldari", name: "Aeldari", group: "xenos" },
  { slug: "drukhari", name: "Drukhari", group: "xenos" },
  { slug: "genestealer-cults", name: "Genestealer Cults", group: "xenos" },
  { slug: "leagues-of-votann", name: "Leagues of Votann", group: "xenos" },
  { slug: "necrons", name: "Necrons", group: "xenos" },
  { slug: "orks", name: "Orks", group: "xenos" },
  { slug: "tyranids", name: "Tyranids", group: "xenos" },
  { slug: "tau-empire", name: "T'au Empire", group: "xenos" },
];

const factionByName = new Map(WARHAMMER_40K_FACTIONS.map((f) => [f.name, f]));

export function findFactionByName(name: string | null): WarhammerFaction | null {
  if (!name) return null;
  return factionByName.get(name.trim()) ?? null;
}

export function factionIconUrl(slug: string): string {
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/faction-icons/${slug}.svg`;
}
