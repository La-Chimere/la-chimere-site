// Étapes du tutoriel de découverte. Chaque étape pointe un élément de la page
// via `target` (sélecteur CSS, en pratique un attribut data-tour) ; sans
// `target`, la bulle s'affiche au centre. Une étape dont l'élément est absent
// (ex. aucun évènement dans la semaine) est sautée, sauf si `centerFallback`
// est posé : la bulle s'affiche alors au centre.
// Les textes vivent dans les dictionnaires : `tour.<tourId>.<id>` = ligne en
// gras, `tour.<tourId>.<id>.b` = description (facultative).

export interface TourStep {
  id: string;
  target?: string;
  centerFallback?: boolean;
}

// Un parcours par écran (chemin à un seul segment : /programme, /admin…).
export const TOURS: Record<string, TourStep[]> = {
  programme: [
    { id: "welcome" },
    { id: "events", target: '[data-tour="events"]' },
    { id: "keyOk", target: ".day-head .tag.ok" },
    { id: "keyNo", target: ".day-head .tag.warn" },
    { id: "avail", target: '[data-tour="avail"]' },
    { id: "filters", target: '[data-tour="filters"]' },
    { id: "banner", target: ".announce", centerFallback: true },
  ],
  leaderboard: [
    { id: "intro", target: "[data-tour=\"lb-board\"]" },
    { id: "league", target: '[data-tour="lb-wh40k"]' },
  ],
  communities: [{ id: "intro", target: ".page" }],
  keys: [{ id: "intro", target: ".page" }],
  announcements: [
    { id: "announcements", target: '[data-tour="an-announcements"]' },
    { id: "notifications", target: '[data-tour="an-notifications"]' },
  ],
  admin: [
    { id: "keys", target: '[data-tour="admin-keys"]' },
    { id: "members", target: '[data-tour="admin-members"]' },
    { id: "communities", target: '[data-tour="admin-communities"]' },
  ],
};

// Message sur la cloche : affiché une fois, 5 s après la fin d'un parcours
// ou la fermeture d'un bandeau d'alerte.
export const BELL_TOUR: TourStep[] = [{ id: "bell", target: '[data-tour="bell"]' }];

// Bulles d'accueil avant connexion (page de création de compte).
export const SIGNUP_TOUR: TourStep[] = [{ id: "hello" }, { id: "perks" }, { id: "admins" }];

export const TOUR_STORAGE_PREFIX = "chimere-tour:";
export const TOUR_RESTART_EVENT = "chimere-tour-restart";
export const BANNER_DISMISSED_EVENT = "chimere-banner-dismissed";
