"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useT } from "@/components/i18n/LocaleProvider";
import { createClient } from "@/lib/supabase/client";
import {
  BANNER_DISMISSED_EVENT,
  BELL_TOUR,
  SIGNUP_TOUR,
  TOURS,
  TOUR_RESTART_EVENT,
  TOUR_STORAGE_PREFIX,
  type TourStep,
} from "@/lib/tour-steps";

interface StoredState {
  skipped: boolean;
  seen: string[];
}

// Mémoire du tutoriel : localStorage (immédiat) + métadonnées du compte
// Supabase (user_metadata.tour), pour que le tutoriel ne se rejoue pas sur un
// autre appareil. `serverTour` = état venu du serveur pour l'utilisateur connecté.
let serverTour: StoredState | null = null;

function parseState(raw: unknown): StoredState {
  const p = (raw ?? {}) as Partial<StoredState>;
  return { skipped: !!p.skipped, seen: Array.isArray(p.seen) ? p.seen.filter((x) => typeof x === "string") : [] };
}

function readState(storageKey: string, withServer: boolean): StoredState {
  let local: StoredState = { skipped: false, seen: [] };
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (raw) local = parseState(JSON.parse(raw));
  } catch {
    // localStorage indisponible (navigation privée…) : on se fie au serveur.
  }
  if (!withServer || !serverTour) return local;
  return {
    skipped: local.skipped || serverTour.skipped,
    seen: Array.from(new Set([...local.seen, ...serverTour.seen])),
  };
}

function writeState(storageKey: string, state: StoredState, persist: boolean) {
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(state));
  } catch {
    // ignoré
  }
  if (persist) {
    serverTour = state;
    void createClient().auth.updateUser({ data: { tour: state } });
  }
}

// Efface la mémoire du tutoriel de l'appli (tous les écrans) pour le revoir.
export function restartTour() {
  try {
    Object.keys(window.localStorage)
      .filter((k) => k.startsWith(TOUR_STORAGE_PREFIX) && !k.endsWith("signup"))
      .forEach((k) => window.localStorage.removeItem(k));
  } catch {
    // ignoré
  }
  serverTour = { skipped: false, seen: [] };
  void createClient().auth.updateUser({ data: { tour: serverTour } });
  window.dispatchEvent(new Event(TOUR_RESTART_EVENT));
}

function visibleTarget(step: TourStep): HTMLElement | null {
  if (!step.target) return null;
  const el = document.querySelector<HTMLElement>(step.target);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 ? el : null;
}

// Une étape reste affichable si son élément existe, ou si elle accepte d'être centrée.
function usableStep(step: TourStep): boolean {
  return !step.target || !!step.centerFallback || !!visibleTarget(step);
}

interface EngineProps {
  tourId: string;
  steps: TourStep[];
  storageKey: string;
  i18nPrefix: string;
  restartable?: boolean;
  delay?: number;
  enabled?: boolean;
  persist?: boolean;
  onComplete?: () => void;
}

// Moteur : affiche les étapes une à une (OK = suivante, Ignorer = tout arrêter).
function TourEngine({
  tourId,
  steps,
  storageKey,
  i18nPrefix,
  restartable,
  delay = 700,
  enabled = true,
  persist = false,
  onComplete,
}: EngineProps) {
  const { t } = useT();
  const [active, setActive] = useState<TourStep[] | null>(null);
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const [tick, setTick] = useState(0);
  const popRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!restartable) return;
    const onRestart = () => setTick((n) => n + 1);
    window.addEventListener(TOUR_RESTART_EVENT, onRestart);
    return () => window.removeEventListener(TOUR_RESTART_EVENT, onRestart);
  }, [restartable]);

  // Démarrage : seulement si jamais vu, pas ignoré, et après le rendu de la page.
  useEffect(() => {
    if (!enabled) return;
    const state = readState(storageKey, persist);
    if (state.skipped || state.seen.includes(tourId)) return;
    const timer = window.setTimeout(() => {
      const usable = steps.filter(usableStep);
      if (usable.length > 0) {
        setIndex(0);
        setActive(usable);
      }
    }, delay);
    return () => window.clearTimeout(timer);
  }, [tourId, steps, storageKey, tick, delay, enabled, persist]);

  const step = active?.[index] ?? null;

  const place = useCallback(() => {
    if (!step) return;
    const el = visibleTarget(step);
    const r = el ? el.getBoundingClientRect() : null;
    setRect(r);
    const pop = popRef.current;
    if (!pop) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const w = pop.offsetWidth;
    const h = pop.offsetHeight;
    if (!r) {
      setPos({ top: Math.max(12, (vh - h) / 2), left: Math.max(12, (vw - w) / 2) });
      return;
    }
    const left = Math.min(Math.max(12, r.left + r.width / 2 - w / 2), vw - w - 12);
    const below = r.bottom + 14;
    const above = r.top - 14 - h;
    let top: number;
    if (below + h <= vh - 8) top = below;
    else if (above >= 8) top = above;
    else top = Math.max(8, vh - h - 90);
    setPos({ top, left });
  }, [step]);

  useLayoutEffect(() => {
    if (!step) return;
    const el = visibleTarget(step);
    if (el) el.scrollIntoView({ block: "center", behavior: "instant" as ScrollBehavior });
    const raf = window.requestAnimationFrame(place);
    const t1 = window.setTimeout(place, 120);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(t1);
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [step, place]);

  const finish = useCallback(
    (skipped: boolean) => {
      const state = readState(storageKey, persist);
      writeState(
        storageKey,
        {
          skipped: state.skipped || skipped,
          seen: state.seen.includes(tourId) ? state.seen : [...state.seen, tourId],
        },
        persist,
      );
      setActive(null);
      if (!skipped) onComplete?.();
    },
    [storageKey, tourId, persist, onComplete],
  );

  const next = useCallback(() => {
    if (!active) return;
    // Saute les étapes dont l'élément a disparu entre-temps.
    let i = index + 1;
    while (i < active.length && !usableStep(active[i])) i++;
    if (i >= active.length) finish(false);
    else setIndex(i);
  }, [active, index, finish]);

  useEffect(() => {
    if (!step) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") finish(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step, finish]);

  if (!active || !step) return null;

  const last = index === active.length - 1;
  const PAD = 6;
  const bodyKey = `${i18nPrefix}.${step.id}.b`;
  const body = t(bodyKey);
  const hasBody = body !== bodyKey;

  return (
    <div className="tour-layer" role="dialog" aria-modal="true">
      {rect ? (
        <div
          className="tour-spot"
          style={{
            top: rect.top - PAD,
            left: rect.left - PAD,
            width: rect.width + PAD * 2,
            height: rect.height + PAD * 2,
          }}
        />
      ) : (
        <div className="tour-dim" />
      )}
      <div
        ref={popRef}
        className="tour-pop"
        style={{ top: pos?.top ?? 0, left: pos?.left ?? 0, visibility: pos ? "visible" : "hidden" }}
      >
        <p className="tour-text">
          <strong>{t(`${i18nPrefix}.${step.id}`)}</strong>
          {hasBody && <span>{body}</span>}
        </p>
        <div className="tour-actions">
          <button type="button" className="tour-skip" onClick={() => finish(true)}>
            {t("tour.skip")}
          </button>
          <span className="tour-count">
            {index + 1}/{active.length}
          </span>
          <button type="button" className="tour-ok" onClick={next} autoFocus>
            {last ? t("tour.done") : t("tour.ok")}
          </button>
        </div>
      </div>
    </div>
  );
}

// Tutoriel de l'application (après connexion) : un mini-parcours par écran
// principal (chemins à un seul segment), mémorisé par compte sur l'appareil.
// Un message sur la cloche s'ajoute 5 s après la fin d'un parcours ou la
// fermeture d'un bandeau d'alerte.
export function AppTour({ userId, initialState }: { userId: string; initialState: unknown }) {
  const pathname = usePathname();
  const segments = (pathname ?? "").split("/").filter(Boolean);
  const page = segments.length === 1 ? segments[0] : "";
  const steps = TOURS[page] ?? null;
  const [bellOn, setBellOn] = useState(false);
  const storageKey = `${TOUR_STORAGE_PREFIX}${userId}`;

  // État serveur de l'utilisateur (avant le démarrage des bulles, qui attendent 700 ms).
  useEffect(() => {
    serverTour = parseState(initialState);
  }, [initialState]);

  useEffect(() => {
    const show = () => setBellOn(true);
    const reset = () => setBellOn(false);
    window.addEventListener(BANNER_DISMISSED_EVENT, show);
    window.addEventListener(TOUR_RESTART_EVENT, reset);
    return () => {
      window.removeEventListener(BANNER_DISMISSED_EVENT, show);
      window.removeEventListener(TOUR_RESTART_EVENT, reset);
    };
  }, []);

  return (
    <>
      {steps && (
        <TourEngine
          key={page}
          tourId={page}
          steps={steps}
          storageKey={storageKey}
          i18nPrefix={`tour.${page}`}
          restartable
          persist
          onComplete={() => setBellOn(true)}
        />
      )}
      <TourEngine
        tourId="bell"
        steps={BELL_TOUR}
        storageKey={storageKey}
        i18nPrefix="tour.bell"
        restartable
        persist
        enabled={bellOn}
        delay={5000}
      />
    </>
  );
}

// Bulles d'accueil de la page de création de compte (avant connexion).
export function SignupTour() {
  return (
    <TourEngine
      tourId="signup"
      steps={SIGNUP_TOUR}
      storageKey={`${TOUR_STORAGE_PREFIX}signup`}
      i18nPrefix="tour.signup"
    />
  );
}
