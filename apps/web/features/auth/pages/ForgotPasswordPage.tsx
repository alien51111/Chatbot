"use client";

import { useState } from "react";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import {
  AuthBackLink,
  AuthErrorBanner,
  AuthExperienceLayout,
  AuthField,
  AuthFormActions,
  AuthFormBody,
  AuthFormHeader,
  AuthSubmitButton,
  AuthSuccessPanel,
} from "../components/AuthExperienceLayout";
import { getErrorMessage, useForgotPasswordMutation } from "../hooks/useAuthMutations";

export default function ForgotPasswordPage() {
  const { t } = useLanguage();
  const forgotPasswordMutation = useForgotPasswordMutation();
  const [email, setEmail] = useState("");
  const [success, setSuccess] = useState(false);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    forgotPasswordMutation.mutate(
      { email },
      {
        onSuccess: () => setSuccess(true),
      },
    );
  };

  const errorMessage = forgotPasswordMutation.isError
    ? getErrorMessage(forgotPasswordMutation.error, t("auth.error.generic"))
    : null;

  if (success) {
    return (
      <AuthSuccessPanel
        title={t("auth.forgot.successTitle")}
        description={
          <>
            {t("auth.forgot.successBody")}{" "}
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
      <AuthFormHeader title={t("auth.forgot.title")} subtitle={t("auth.forgot.subtitle")} />

      <form onSubmit={handleSubmit}>
        <AuthFormBody>
          {errorMessage ? <AuthErrorBanner message={errorMessage} /> : null}

          <AuthField
            id="forgot-email"
            label={t("auth.email")}
            type="email"
            autoComplete="email"
            placeholder={t("auth.emailPlaceholder")}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </AuthFormBody>

        <AuthFormActions>
          <AuthSubmitButton disabled={forgotPasswordMutation.isPending}>
            {forgotPasswordMutation.isPending
              ? t("auth.forgot.submitting")
              : t("auth.forgot.submit")}
          </AuthSubmitButton>
        </AuthFormActions>
      </form>

      <AuthBackLink href="/login" label={t("auth.backToSignIn")} />
    </AuthExperienceLayout>
  );
}
