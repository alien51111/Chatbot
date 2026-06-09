"use client";

import { useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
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
} from "../components/AuthExperienceLayout";
import { getErrorMessage, useResetPasswordMutation } from "../hooks/useAuthMutations";

export default function ResetPasswordPage() {
  const { t } = useLanguage();
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const resetPasswordMutation = useResetPasswordMutation();

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);

  const tokenMissing = useMemo(() => !token.trim(), [token]);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setValidationError(null);

    if (password.length < 8) {
      setValidationError(t("auth.resetPassword.passwordTooShort"));
      return;
    }
    if (password !== confirmPassword) {
      setValidationError(t("auth.resetPassword.passwordMismatch"));
      return;
    }

    resetPasswordMutation.mutate(
      { token, password },
      {
        onSuccess: () => {
          router.push("/login?success=password-reset");
        },
      },
    );
  };

  const apiError = resetPasswordMutation.isError
    ? getErrorMessage(resetPasswordMutation.error, t("auth.resetPassword.invalidToken"))
    : null;

  if (tokenMissing) {
    return (
      <AuthExperienceLayout>
        <AuthFormHeader
          title={t("auth.resetPassword.invalidTitle")}
          subtitle={t("auth.resetPassword.invalidBody")}
        />
        <AuthBackLink href="/forgot-password" label={t("auth.forgot.submit")} />
      </AuthExperienceLayout>
    );
  }

  return (
    <AuthExperienceLayout>
      <AuthFormHeader
        title={t("auth.resetPassword.title")}
        subtitle={t("auth.resetPassword.subtitle")}
      />

      <form onSubmit={handleSubmit}>
        <AuthFormBody>
          {validationError ? <AuthErrorBanner message={validationError} /> : null}
          {apiError ? <AuthErrorBanner message={apiError} /> : null}

          <AuthField
            id="reset-password-new"
            label={t("auth.resetPassword.newPassword")}
            type="password"
            autoComplete="new-password"
            placeholder={t("auth.passwordMinPlaceholder")}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
            minLength={8}
          />

          <AuthField
            id="reset-password-confirm"
            label={t("auth.resetPassword.confirmPassword")}
            type="password"
            autoComplete="new-password"
            placeholder={t("auth.passwordMinPlaceholder")}
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            required
            minLength={8}
          />
        </AuthFormBody>

        <AuthFormActions>
          <AuthSubmitButton disabled={resetPasswordMutation.isPending}>
            {resetPasswordMutation.isPending
              ? t("auth.resetPassword.submitting")
              : t("auth.resetPassword.submit")}
          </AuthSubmitButton>
        </AuthFormActions>
      </form>

      <AuthBackLink href="/login" label={t("auth.backToSignIn")} />
    </AuthExperienceLayout>
  );
}
