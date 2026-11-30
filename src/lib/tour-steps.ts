// Étapes du tutoriel de découverte. Chaque étape pointe un élément de la page
// via `target` (sélecteur CSS, en pratique un attribut data-tour) ; sans
// `target`, la bulle s'affiche au centre. Une étape dont l'élément est absent
// (ex. aucun évènement dans la semaine) est simplement sautée.
// Les textes vivent dans les dictionnaires, clés `tour.<tourId>.<id>`.

export interface TourStep {
  id: string;
  target?: string;
  adminOnly?: boolean;
}

export const TOURS: Record<string, TourStep[]> = {
  programme: [
    { id: "welcome" },
    { id: "dates", target: '[data-tour="dates"]' },
    { id: "avail", target: '[data-tour="avail"]' },
    { id: "filters", target: '[data-tour="filters"]' },
    { id: "event", target: ".event-card:not(.avail-card)" },
    { id: "key", target: ".day-head .tag" },
    { id: "fab", target: '[data-tour="fab"]' },
    { id: "bell", target: '[data-tour="bell"]' },
    { id: "avatar", target: '[data-tour="avatar"]' },
    { id: "navLeaderboard", target: '[data-tour="nav-leaderboard"]' },
    { id: "navCommunities", target: '[data-tour="nav-communities"]' },
    { id: "navAdmin", target: '[data-tour="nav-admin"]', adminOnly: true },
  ],
  leaderboard: [{ id: "intro", target: ".page-title" }],
  communities: [{ id: "intro", target: ".page-title" }],
  keys: [{ id: "intro", target: ".page-title" }],
  admin: [{ id: "intro" }],
};

// Bulles d'accueil avant connexion (page de création de compte).
export const SIGNUP_TOUR: TourStep[] = [{ id: "hello" }, { id: "perks" }, { id: "admins" }];

export const TOUR_STORAGE_PREFIX = "chimere-tour:";
export const TOUR_RESTART_EVENT = "chimere-tour-restart";
