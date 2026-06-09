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
import { getErrorMessage, useSetPasswordMutation } from "../hooks/useAuthMutations";

export default function SetPasswordPage() {
  const { t } = useLanguage();
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const setPasswordMutation = useSetPasswordMutation();

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);

  const tokenMissing = useMemo(() => !token.trim(), [token]);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setValidationError(null);

    if (password.length < 8) {
      setValidationError(t("auth.setPassword.passwordTooShort"));
      return;
    }
    if (password !== confirmPassword) {
      setValidationError(t("auth.setPassword.passwordMismatch"));
      return;
    }

    setPasswordMutation.mutate(
      { token, password },
      {
        onSuccess: () => {
          router.push("/login?success=password-set");
        },
      },
    );
  };

  const apiError = setPasswordMutation.isError
    ? getErrorMessage(setPasswordMutation.error, t("auth.setPassword.invalidToken"))
    : null;

  if (tokenMissing) {
    return (
      <AuthExperienceLayout>
        <AuthFormHeader
          title={t("auth.setPassword.invalidTitle")}
          subtitle={t("auth.setPassword.invalidBody")}
        />
        <AuthBackLink href="/login" label={t("auth.backToSignIn")} />
      </AuthExperienceLayout>
    );
  }

  return (
    <AuthExperienceLayout>
      <AuthFormHeader
        title={t("auth.setPassword.title")}
        subtitle={t("auth.setPassword.subtitle")}
      />

      <form onSubmit={handleSubmit}>
        <AuthFormBody>
          {validationError ? <AuthErrorBanner message={validationError} /> : null}
          {apiError ? <AuthErrorBanner message={apiError} /> : null}

          <AuthField
            id="set-password-new"
            label={t("auth.setPassword.newPassword")}
            type="password"
            autoComplete="new-password"
            placeholder={t("auth.passwordMinPlaceholder")}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
            minLength={8}
          />

          <AuthField
            id="set-password-confirm"
            label={t("auth.setPassword.confirmPassword")}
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
          <AuthSubmitButton disabled={setPasswordMutation.isPending}>
            {setPasswordMutation.isPending
              ? t("auth.setPassword.submitting")
              : t("auth.setPassword.submit")}
          </AuthSubmitButton>
        </AuthFormActions>
      </form>

      <AuthBackLink href="/login" label={t("auth.backToSignIn")} />
    </AuthExperienceLayout>
  );
}
