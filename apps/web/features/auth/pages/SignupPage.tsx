"use client";

import { useState } from "react";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import {
  AuthErrorBanner,
  AuthExperienceLayout,
  AuthField,
  AuthFooterLink,
  AuthFormActions,
  AuthFormBody,
  AuthFormHeader,
  AuthSubmitButton,
  AuthSuccessPanel,
} from "../components/AuthExperienceLayout";
import { getErrorMessage, useSignupMutation } from "../hooks/useAuthMutations";

export default function SignupPage() {
  const { t } = useLanguage();
  const signupMutation = useSignupMutation();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setValidationError(null);

    if (password !== confirmPassword) {
      setValidationError(t("auth.error.passwordMismatch"));
      return;
    }

    if (password.length < 8) {
      setValidationError(t("auth.error.passwordTooShort"));
      return;
    }

    signupMutation.mutate(
      { fullName, email, password },
      {
        onSuccess: () => setSuccess(true),
      },
    );
  };

  const errorMessage =
    validationError ??
    (signupMutation.isError
      ? getErrorMessage(signupMutation.error, t("auth.error.generic"))
      : null);

  if (success) {
    return (
      <AuthSuccessPanel
        title={t("auth.signup.successTitle")}
        description={
          <>
            {t("auth.signup.successBody")}{" "}
            <span style={{ fontWeight: 500, color: "#3f3f46" }}>{email}</span>
          </>
        }
        actionHref="/login"
        actionLabel={t("auth.backToSignIn")}
      />
    );
  }

  return (
    <AuthExperienceLayout>
      <AuthFormHeader title={t("auth.signup.title")} subtitle={t("auth.signup.subtitle")} />

      <form onSubmit={handleSubmit}>
        <AuthFormBody>
          {errorMessage ? <AuthErrorBanner message={errorMessage} /> : null}

          <AuthField
            id="signup-full-name"
            label={t("auth.fullName")}
            type="text"
            autoComplete="name"
            placeholder={t("auth.fullNamePlaceholder")}
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
            required
          />

          <AuthField
            id="signup-email"
            label={t("auth.email")}
            type="email"
            autoComplete="email"
            placeholder={t("auth.emailPlaceholder")}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />

          <AuthField
            id="signup-password"
            label={t("auth.password")}
            type="password"
            autoComplete="new-password"
            placeholder={t("auth.passwordMinPlaceholder")}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />

          <AuthField
            id="signup-confirm-password"
            label={t("auth.confirmPassword")}
            type="password"
            autoComplete="new-password"
            placeholder={t("auth.confirmPasswordPlaceholder")}
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            required
          />
        </AuthFormBody>

        <AuthFormActions>
          <AuthSubmitButton disabled={signupMutation.isPending}>
            {signupMutation.isPending ? t("auth.signup.submitting") : t("auth.signup.submit")}
          </AuthSubmitButton>
        </AuthFormActions>
      </form>

      <AuthFooterLink
        prompt={t("auth.signup.hasAccount")}
        href="/login"
        linkLabel={t("auth.signup.signIn")}
      />
    </AuthExperienceLayout>
  );
}
