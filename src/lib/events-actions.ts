"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { serverT } from "@/lib/i18n/server";

async function requireUserId() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Non connecté.");
  return { supabase, userId: user.id };
}

// Rejoindre un événement (CDC 12.4).
// Idempotent : un double clic ou une inscription déjà existante ne provoque plus
// d'erreur 409 (clé primaire dupliquée) dans les logs Supabase.
export async function joinEvent(eventId: string) {
  const { supabase, userId } = await requireUserId();
  await supabase
    .from("event_participants")
    .upsert({ event_id: eventId, profile_id: userId }, { onConflict: "event_id,profile_id", ignoreDuplicates: true });
  revalidatePath("/programme");
}

// Ajouter un autre membre comme participant après coup (créateur ou admin
// uniquement — la RLS event_participants_insert le vérifie aussi côté DB).
export async function addEventParticipant(eventId: string, profileId: string) {
  const { supabase } = await requireUserId();
  await supabase
    .from("event_participants")
    .upsert({ event_id: eventId, profile_id: profileId }, { onConflict: "event_id,profile_id", ignoreDuplicates: true });
  revalidatePath("/programme");
}

// Quitter un événement — impossible si on est l'unique participant (CDC 12.4).
export async function leaveEvent(eventId: string) {
  const { supabase, userId } = await requireUserId();

  const { count } = await supabase
    .from("event_participants")
    .select("profile_id", { count: "exact", head: true })
    .eq("event_id", eventId);

  if ((count ?? 0) <= 1) return;

  await supabase
    .from("event_participants")
    .delete()
    .eq("event_id", eventId)
    .eq("profile_id", userId);
  revalidatePath("/programme");
}

// Résultat V/E/D d'un participant — soi-même, ou n'importe qui si admin
// (RLS s'en charge ; ici on ne fait qu'appeler l'update, cf. CDC 12.4).
export async function setEventResult(
  eventId: string,
  profileId: string,
  result: "victoire" | "egalite" | "defaite" | null,
) {
  const { supabase } = await requireUserId();
  await supabase
    .from("event_participants")
    .update({ result })
    .eq("event_id", eventId)
    .eq("profile_id", profileId);
  revalidatePath("/programme");
}

export async function deleteEvent(eventId: string) {
  const { supabase } = await requireUserId();
  await supabase.from("events").delete().eq("id", eventId);
  revalidatePath("/programme");
}

export interface CreateEventInput {
  date: string; // yyyy-MM-dd
  startTime: string; // HH:mm
  title: string;
  description: string;
  communityIds: string[];
  participantIds: string[];
  isAvailability?: boolean;
  repeatsWeekly?: boolean;
  /** Lie cet évènement à un match de ligue existant (facilité de
   * planification — league_matches reste la source de vérité du résultat). */
  leagueMatchId?: string | null;
}

// Création d'une partie spontanée, ou d'une disponibilité (CDC 4.2/12.3/12.12).
// Les événements "officiels" sont réservés aux admins et seront ajoutés avec
// la page Admin.
export async function createEvent(input: CreateEventInput) {
  const { supabase, userId } = await requireUserId();

  const [h, m] = input.startTime.split(":").map(Number);
  const endHour = Math.min(h + 2, 23);
  const endTime = `${String(endHour).padStart(2, "0")}:${String(m).padStart(2, "0")}`;

  const { data: event, error } = await supabase
    .from("events")
    .insert({
      type: input.isAvailability ? "dispo" : "spontane",
      title: input.title || null,
      description: input.description || null,
      event_date: input.date,
      start_time: input.startTime,
      end_time: endTime,
      repeats_weekly: input.isAvailability ? !!input.repeatsWeekly : false,
      created_by: userId,
      league_match_id: input.isAvailability ? null : (input.leagueMatchId ?? null),
    })
    .select("id")
    .single();

  if (error || !event) {
    return { error: error?.message ?? (await serverT("event.error.createFailed")) };
  }

  if (input.communityIds.length > 0) {
    await supabase.from("event_communities").insert(
      input.communityIds.map((community_id) => ({ event_id: event.id, community_id })),
    );
  }

  const participantIds = input.isAvailability
    ? new Set([userId])
    : new Set([userId, ...input.participantIds]);
  await supabase.from("event_participants").insert(
    Array.from(participantIds).map((profile_id) => ({ event_id: event.id, profile_id })),
  );

  revalidatePath("/programme");
  return { error: null };
}

// Supprime toutes les disponibilités du membre courant (CDC 12.12).
export async function deleteMyAvailabilities() {
  const { supabase, userId } = await requireUserId();
  await supabase.from("events").delete().eq("type", "dispo").eq("created_by", userId);
  revalidatePath("/programme");
}

// Transforme une disponibilité en évènement réel (CDC 12.12) : nouvelle
// entrée distincte reprenant les mêmes infos, l'originale est supprimée.
export async function transformToEvent(availabilityId: string) {
  const { supabase, userId } = await requireUserId();

  const { data: availability } = await supabase
    .from("events")
    .select("title, description, event_date, start_time, end_time, created_by, event_communities(community_id)")
    .eq("id", availabilityId)
    .single();
  if (!availability) return;

  const { data: newEvent, error } = await supabase
    .from("events")
    .insert({
      type: "spontane",
      title: availability.title,
      description: availability.description,
      event_date: availability.event_date,
      start_time: availability.start_time,
      end_time: availability.end_time,
      created_by: availability.created_by,
    })
    .select("id")
    .single();
  if (error || !newEvent) return;

  const communityIds = (availability.event_communities ?? []).map((ec) => ec.community_id);
  if (communityIds.length > 0) {
    await supabase
      .from("event_communities")
      .insert(communityIds.map((community_id) => ({ event_id: newEvent.id, community_id })));
  }

  await supabase.from("event_participants").insert({ event_id: newEvent.id, profile_id: userId });
  await supabase.from("events").delete().eq("id", availabilityId);

  revalidatePath("/programme");
}
