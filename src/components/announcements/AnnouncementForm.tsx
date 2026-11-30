"use client";

import { useState, useTransition } from "react";
import { Modal } from "@/components/ui/Modal";
import { Chip } from "@/components/ui/Chip";
import { ToggleSwitch } from "@/components/ui/ToggleSwitch";
import {
  createAnnouncement,
  deleteAnnouncement,
  updateAnnouncement,
  type AnnouncementInput,
} from "@/lib/announcements-actions";
import { isoDate } from "@/lib/dates";
import type { CommunityOption } from "@/lib/events-types";
import type { Announcement, PollType } from "@/lib/announcements-types";
import { useT } from "@/components/i18n/LocaleProvider";

interface AnnouncementFormProps {
  open: boolean;
  onClose: () => void;
  communities: CommunityOption[];
  editing: Announcement | null;
  /** Ciblage fixe et non modifiable (ex. depuis la page d'une ligue) : le
   * sélecteur "Pour" (communauté) est remplacé par un badge en lecture seule. */
  fixedLeagueTarget?: { id: string; label: string };
  /** Si vrai (admin), le ciblage compétition n'est pas figé : on peut le
   * remplacer par "Tous" ou une communauté en cliquant sur les tags. */
  allowRetarget?: boolean;
}

const POLL_TYPE_KEYS: Record<PollType, string> = {
  unique: "announcementForm.pollType.unique",
  multiple: "announcementForm.pollType.multiple",
  rating: "announcementForm.pollType.rating",
};

export function AnnouncementForm({
  open,
  onClose,
  communities,
  editing,
  fixedLeagueTarget,
  allowRetarget = false,
}: AnnouncementFormProps) {
  const { t } = useT();
  const [pending, startTransition] = useTransition();
  const [title, setTitle] = useState(editing?.title ?? "");
  const [description, setDescription] = useState(editing?.description ?? "");
  const [targetCommunityId, setTargetCommunityId] = useState<string | null>(
    editing?.targetCommunityId ?? null,
  );
  const [leagueTarget, setLeagueTarget] = useState(fixedLeagueTarget ?? null);
  const [date, setDate] = useState(editing?.announcementDate ?? isoDate(new Date()));
  const [banner, setBanner] = useState(editing?.banner ?? false);
  const [bannerText, setBannerText] = useState(editing?.bannerText ?? "");
  const [pollOpen, setPollOpen] = useState(!!editing?.poll);
  const [pollQuestion, setPollQuestion] = useState(editing?.poll?.question ?? "");
  const [pollType, setPollType] = useState<PollType>(editing?.poll?.type ?? "unique");
  const [pollOptions, setPollOptions] = useState<string[]>(
    editing?.poll && editing.poll.type !== "rating"
      ? editing.poll.options.map((o) => o.label)
      : ["", ""],
  );
  const [error, setError] = useState<string | null>(null);

  const pollValid =
    !pollOpen ||
    (pollType === "rating"
      ? pollQuestion.trim().length > 0
      : pollQuestion.trim().length > 0 && pollOptions.length >= 2 && pollOptions.every((o) => o.trim()));

  const valid =
    title.trim() &&
    description.trim() &&
    date &&
    (!banner || bannerText.trim()) &&
    pollValid;

  function submit() {
    const input: AnnouncementInput = {
      title: title.trim(),
      description: description.trim(),
      targetCommunityId,
      targetLeagueId: leagueTarget?.id ?? null,
      announcementDate: date,
      banner,
      bannerText: bannerText.trim(),
      poll: pollOpen
        ? {
            question: pollQuestion.trim(),
            type: pollType,
            options: pollOptions.map((o) => o.trim()).filter(Boolean),
          }
        : null,
    };

    startTransition(async () => {
      const result = editing
        ? await updateAnnouncement(editing.id, input)
        : await createAnnouncement(input);
      if (result.error) {
        setError(result.error);
        return;
      }
      onClose();
    });
  }

  function remove() {
    if (!editing) return;
    startTransition(async () => {
      await deleteAnnouncement(editing.id);
      onClose();
    });
  }

  return (
    <Modal open={open} onClose={onClose}>
      <div className="af-header">
        <div className="af-header-label">
          {editing ? t("announcementForm.editTitle") : t("announcementForm.newTitle")}
        </div>
      </div>

      <div className="form-field">
        <label className="form-label">
          {t("announcementForm.titleLabel")} <span className="required-star">*</span>
        </label>
        <input
          className="form-input"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={t("announcementForm.titlePlaceholder")}
        />
      </div>

      <div className="form-field">
        <label className="form-label">{t("announcementForm.for")}</label>
        {fixedLeagueTarget && !allowRetarget ? (
          <span className="audience-badge">{fixedLeagueTarget.label}</span>
        ) : (
          <div className="filters h-scroll">
            <Chip
              active={!targetCommunityId && !leagueTarget}
              onClick={() => {
                setTargetCommunityId(null);
                setLeagueTarget(null);
              }}
            >
              {t("common.all")}
            </Chip>
            {communities.map((c) => (
              <Chip
                key={c.id}
                active={targetCommunityId === c.id && !leagueTarget}
                onClick={() => {
                  setTargetCommunityId(c.id);
                  setLeagueTarget(null);
                }}
              >
                {c.label}
              </Chip>
            ))}
            {fixedLeagueTarget && (
              <Chip
                active={leagueTarget !== null}
                onClick={() => {
                  setLeagueTarget(fixedLeagueTarget);
                  setTargetCommunityId(null);
                }}
              >
                {fixedLeagueTarget.label}
              </Chip>
            )}
          </div>
        )}
      </div>

      <div className="form-field">
        <label className="form-label">
          {t("announcementForm.description")} <span className="required-star">*</span>
        </label>
        <textarea
          className="form-input form-textarea"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder={t("announcementForm.descriptionPlaceholder")}
        />
      </div>

      <div className="form-field">
        <label className="form-label">
          {t("event.form.date")} <span className="required-star">*</span>
        </label>
        <input
          type="date"
          className="form-input"
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
      </div>

      <div className="form-field af-switch-row">
        <label className="form-label" style={{ marginBottom: 0 }}>
          {t("announcementForm.showInBanner")}
        </label>
        <ToggleSwitch on={banner} onChange={setBanner} />
      </div>

      {banner && (
        <div className="form-field">
          <label className="form-label">
            {t("announcementForm.bannerText")} <span className="required-star">*</span>
          </label>
          <textarea
            className="form-input form-textarea"
            value={bannerText}
            onChange={(e) => setBannerText(e.target.value)}
            placeholder={t("announcementForm.bannerTextPlaceholder")}
          />
        </div>
      )}

      {!pollOpen ? (
        <button type="button" className="af-add-option" onClick={() => setPollOpen(true)}>
          + {t("announcementForm.createPoll")}
        </button>
      ) : (
        <div className="form-field">
          <button type="button" className="af-add-option" onClick={() => setPollOpen(false)}>
            − {t("announcementForm.removePoll")}
          </button>
          <label className="form-label">{t("announcementForm.pollQuestion")}</label>
          <textarea
            id="afPollQuestion"
            className="form-input form-textarea"
            value={pollQuestion}
            onChange={(e) => setPollQuestion(e.target.value)}
            placeholder={t("announcementForm.pollQuestionPlaceholder")}
          />
          <select
            className="form-input af-poll-type-select"
            value={pollType}
            onChange={(e) => setPollType(e.target.value as PollType)}
          >
            {Object.entries(POLL_TYPE_KEYS).map(([value, key]) => (
              <option key={value} value={value}>
                {t(key)}
              </option>
            ))}
          </select>

          {pollType !== "rating" &&
            pollOptions.map((opt, i) => (
              <div className="af-poll-opt-row" key={i}>
                <input
                  className="form-input"
                  value={opt}
                  onChange={(e) =>
                    setPollOptions((prev) => prev.map((o, j) => (j === i ? e.target.value : o)))
                  }
                  placeholder={`${t("announcementForm.option")} ${i + 1}`}
                />
                {pollOptions.length > 2 && (
                  <button
                    type="button"
                    onClick={() => setPollOptions((prev) => prev.filter((_, j) => j !== i))}
                  >
                    ×
                  </button>
                )}
              </div>
            ))}
          {pollType !== "rating" && pollOptions.length < 5 && (
            <button
              type="button"
              className="af-add-option"
              onClick={() => setPollOptions((prev) => [...prev, ""])}
            >
              + {t("announcementForm.addOption")}
            </button>
          )}
        </div>
      )}

      {error && <p className="field-error">{error}</p>}

      <div className="modal-btn-row">
        <button
          type="button"
          className="modal-btn danger"
          onClick={editing ? remove : onClose}
          disabled={pending}
        >
          {editing ? t("common.delete") : t("common.cancel")}
        </button>
        <button type="button" className="modal-btn primary" onClick={submit} disabled={!valid || pending}>
          {t("announcementForm.publish")}
        </button>
      </div>
    </Modal>
  );
}
