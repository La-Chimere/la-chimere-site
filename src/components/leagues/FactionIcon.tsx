import { factionIconUrl, findFactionByName } from "@/lib/warhammer-factions";

interface FactionIconProps {
  army: string | null;
  size?: number;
}

// N'affiche une icône que si `army` correspond exactement à une faction
// connue (voir lib/warhammer-factions.ts) — une valeur libre saisie avant
// l'introduction de la liste figée reste affichée en texte seul, sans icône.
export function FactionIcon({ army, size = 20 }: FactionIconProps) {
  const faction = findFactionByName(army);
  if (!faction) return null;

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={factionIconUrl(faction.slug)}
      alt=""
      width={size}
      height={size}
      style={{ display: "inline-block", verticalAlign: "middle", opacity: 0.85 }}
    />
  );
}
