"use client";

import React, { useEffect, useState } from "react";
import { PasswordInput } from "@/components/PasswordInput";
import styles from "./PersonalInformationSettingsPage.module.css";
import { useAuthStore } from "@/features/auth/store/authStore";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { useTransientMessage } from "@/lib/hooks/useTransientMessage";
import {
  useUpdatePasswordMutation,
  useUpdateProfileMutation,
} from "@/features/settings/services/personalApi";
import { getApiErrorMessage } from "@/services/api/client";

export default function PersonalInformationSettingsPage() {
  const { t } = useLanguage();
  const user = useAuthStore((state) => state.user);
  const updateUser = useAuthStore((state) => state.updateUser);
  const updateProfileMutation = useUpdateProfileMutation();
  const updatePasswordMutation = useUpdatePasswordMutation();
  const [fullName, setFullName] = useState(user?.fullName ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const { message, show: showMessage, clear: clearMessage } = useTransientMessage();

  useEffect(() => {
    setFullName(user?.fullName ?? "");
    setEmail(user?.email ?? "");
  }, [user?.email, user?.fullName]);

  const saveProfile = async () => {
    setError(null);
    clearMessage();
    if (!fullName.trim()) {
      setError(t("settings.personal.nameRequired"));
      return;
    }

    try {
      const result = await updateProfileMutation.mutateAsync({
        fullName: fullName.trim(),
      });
      updateUser(result.user);
      showMessage(t("settings.personal.profileSaved"));
    } catch (err) {
      setError(getApiErrorMessage(err, t("settings.personal.nameRequired")));
    }
  };

  const changePassword = async () => {
    setError(null);
    clearMessage();
    if (!currentPassword || !newPassword) {
      setError(t("settings.personal.passwordRequired"));
      return;
    }
    if (newPassword.length < 8) {
      setError(t("settings.personal.passwordMin"));
      return;
    }
    if (newPassword !== confirmPassword) {
      setError(t("settings.personal.passwordMismatch"));
      return;
    }

    try {
      await updatePasswordMutation.mutateAsync({
        currentPassword,
        newPassword,
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      showMessage(t("settings.personal.passwordUpdated"));
    } catch (err) {
      setError(getApiErrorMessage(err, t("settings.personal.passwordRequired")));
    }
  };

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.title}>{t("settings.personal.title")}</h1>
        <p className={styles.subtitle}>{t("settings.personal.subtitle")}</p>
      </header>

      <section className={styles.card} aria-labelledby="profile-heading">
        <h2 id="profile-heading" className={styles.cardTitle}>
          {t("settings.personal.profileSection")}
        </h2>
        <div className={styles.field}>
          <label htmlFor="personal-full-name">{t("settings.personal.fullName")}</label>
          <input
            id="personal-full-name"
            className={styles.input}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            autoComplete="name"
          />
        </div>
        <div className={styles.field}>
          <label htmlFor="personal-email">{t("settings.personal.email")}</label>
          <input
            id="personal-email"
            type="email"
            className={`${styles.input} ${styles.inputLocked}`}
            value={email}
            readOnly
            aria-readonly="true"
            autoComplete="email"
          />
          <p className={styles.fieldHint}>{t("settings.personal.emailLocked")}</p>
        </div>
        <button
          type="button"
          className={styles.primaryBtn}
          disabled={updateProfileMutation.isPending}
          onClick={() => void saveProfile()}
        >
          {updateProfileMutation.isPending
            ? t("settings.personal.savingProfile")
            : t("settings.personal.saveProfile")}
        </button>
      </section>

      <section className={styles.card} aria-labelledby="password-heading">
        <h2 id="password-heading" className={styles.cardTitle}>
          {t("settings.personal.passwordSection")}
        </h2>
        <div className={styles.field}>
          <label htmlFor="personal-current-password">{t("settings.personal.currentPassword")}</label>
          <PasswordInput
            id="personal-current-password"
            inputClassName={styles.input}
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            autoComplete="current-password"
          />
        </div>
        <div className={styles.field}>
          <label htmlFor="personal-new-password">{t("settings.personal.newPassword")}</label>
          <PasswordInput
            id="personal-new-password"
            inputClassName={styles.input}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            autoComplete="new-password"
          />
        </div>
        <div className={styles.field}>
          <label htmlFor="personal-confirm-password">{t("settings.personal.confirmPassword")}</label>
          <PasswordInput
            id="personal-confirm-password"
            inputClassName={styles.input}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            autoComplete="new-password"
          />
        </div>
        <button
          type="button"
          className={styles.secondaryBtn}
          disabled={updatePasswordMutation.isPending}
          onClick={() => void changePassword()}
        >
          {updatePasswordMutation.isPending
            ? t("settings.personal.updatingPassword")
            : t("settings.personal.updatePassword")}
        </button>
      </section>

      {error ? <p className={styles.error}>{error}</p> : null}
      {message ? <p className={styles.success}>{message}</p> : null}
    </div>
  );
}
