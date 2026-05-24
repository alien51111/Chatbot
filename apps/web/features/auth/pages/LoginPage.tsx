"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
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
  AuthSuccessBanner,
  AuthTextLink,
} from "../components/AuthExperienceLayout";
import { getErrorMessage, useLoginMutation } from "../hooks/useAuthMutations";

export default function LoginPage() {
  const { t } = useLanguage();
  const searchParams = useSearchParams();
  const loginMutation = useLoginMutation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const successFlag = searchParams.get("success");
  const successMessage =
    successFlag === "password-set"
      ? t("auth.login.passwordSetSuccess")
      : successFlag === "password-reset"
        ? t("auth.login.passwordResetSuccess")
        : null;

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    loginMutation.mutate({ email, password });
  };

  const errorMessage = loginMutation.isError
    ? getErrorMessage(loginMutation.error, t("auth.error.generic"))
    : null;

  return (
    <AuthExperienceLayout>
      <AuthFormHeader title={t("auth.login.title")} subtitle={t("auth.login.subtitle")} />

      <form onSubmit={handleSubmit}>
        <AuthFormBody>
          {successMessage ? <AuthSuccessBanner message={successMessage} /> : null}
          {errorMessage ? <AuthErrorBanner message={errorMessage} /> : null}

          <AuthField
            id="login-email"
            label={t("auth.email")}
            type="email"
            autoComplete="email"
            placeholder={t("auth.emailPlaceholder")}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />

          <AuthField
            id="login-password"
            label={t("auth.password")}
            type="password"
            autoComplete="current-password"
            placeholder={t("auth.passwordMinPlaceholder")}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
            minLength={8}
            labelExtra={
              <AuthTextLink href="/forgot-password">{t("auth.forgotPasswordLink")}</AuthTextLink>
            }
          />
        </AuthFormBody>

        <AuthFormActions>
          <AuthSubmitButton disabled={loginMutation.isPending}>
            {loginMutation.isPending ? t("auth.login.submitting") : t("auth.login.submit")}
          </AuthSubmitButton>
        </AuthFormActions>
      </form>

      <AuthFooterLink
        prompt={t("auth.login.noAccount")}
        href="/signup"
        linkLabel={t("auth.login.createAccount")}
      />
    </AuthExperienceLayout>
  );
}
