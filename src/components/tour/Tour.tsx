"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useT } from "@/components/i18n/LocaleProvider";
import {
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

function readState(storageKey: string): StoredState {
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StoredState>;
      return { skipped: !!parsed.skipped, seen: Array.isArray(parsed.seen) ? parsed.seen : [] };
    }
  } catch {
    // localStorage indisponible (navigation privée…) : on considère « jamais vu ».
  }
  return { skipped: false, seen: [] };
}

function writeState(storageKey: string, state: StoredState) {
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(state));
  } catch {
    // ignoré : au pire le tutoriel se rejouera.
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
  window.dispatchEvent(new Event(TOUR_RESTART_EVENT));
}

function visibleTarget(step: TourStep): HTMLElement | null {
  if (!step.target) return null;
  const el = document.querySelector<HTMLElement>(step.target);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 ? el : null;
}

interface EngineProps {
  tourId: string;
  steps: TourStep[];
  storageKey: string;
  i18nPrefix: string;
  restartable?: boolean;
}

// Moteur : affiche les étapes une à une (OK = suivante, Ignorer = tout arrêter).
function TourEngine({ tourId, steps, storageKey, i18nPrefix, restartable }: EngineProps) {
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
    const state = readState(storageKey);
    if (state.skipped || state.seen.includes(tourId)) return;
    const timer = window.setTimeout(() => {
      const usable = steps.filter((s) => !s.target || visibleTarget(s));
      if (usable.length > 0) {
        setIndex(0);
        setActive(usable);
      }
    }, 700);
    return () => window.clearTimeout(timer);
  }, [tourId, steps, storageKey, tick]);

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
      const state = readState(storageKey);
      writeState(storageKey, {
        skipped: state.skipped || skipped,
        seen: state.seen.includes(tourId) ? state.seen : [...state.seen, tourId],
      });
      setActive(null);
    },
    [storageKey, tourId],
  );

  const next = useCallback(() => {
    if (!active) return;
    // Saute les étapes dont l'élément a disparu entre-temps.
    let i = index + 1;
    while (i < active.length && active[i].target && !visibleTarget(active[i])) i++;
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
        <p className="tour-text">{t(`${i18nPrefix}.${step.id}`)}</p>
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
// principal, mémorisé par compte sur l'appareil.
export function AppTour({ userId, isAdmin }: { userId: string; isAdmin: boolean }) {
  const pathname = usePathname();
  const page = pathname?.split("/")[1] ?? "";
  const steps = useMemoSteps(page, isAdmin);
  if (!steps) return null;
  return (
    <TourEngine
      key={page}
      tourId={page}
      steps={steps}
      storageKey={`${TOUR_STORAGE_PREFIX}${userId}`}
      i18nPrefix={`tour.${page}`}
      restartable
    />
  );
}

function useMemoSteps(page: string, isAdmin: boolean): TourStep[] | null {
  return useMemo(() => {
    const all = TOURS[page];
    return all ? all.filter((s) => !s.adminOnly || isAdmin) : null;
  }, [page, isAdmin]);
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
