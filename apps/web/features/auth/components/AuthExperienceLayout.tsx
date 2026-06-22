"use client";

import Image from "next/image";
import Link from "next/link";
import type { InputHTMLAttributes, ReactNode } from "react";
import { PasswordInput } from "@/components/PasswordInput";
import {
  MOCK_BRAND_COMPANY_NAME,
  MOCK_BRAND_LOGO_PATH,
} from "@/lib/branding/mockDisplayBranding";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import styles from "./AuthExperienceLayout.module.css";

function BrandFeature({ children }: { children: ReactNode }) {
  return (
    <li className={styles.brandFeature}>
      <span aria-hidden className={styles.brandFeatureDot} />
      <span>{children}</span>
    </li>
  );
}

function AuthBrandPanel() {
  const { t } = useLanguage();

  return (
    <aside className={styles.brandPanel}>
      <div aria-hidden className={styles.brandGlowTop} />
      <div aria-hidden className={styles.brandGlowBottom} />
      <div aria-hidden className={styles.brandGrid} />

      <header className={styles.brandHeader}>
        <div className="flex items-center gap-3">
          <div className={styles.logoMark}>
            <Image
              src={MOCK_BRAND_LOGO_PATH}
              alt=""
              width={28}
              height={28}
              className="h-7 w-7 object-contain"
              priority
            />
          </div>
          <div>
            <p className="text-sm font-semibold text-white">{MOCK_BRAND_COMPANY_NAME}</p>
            <p className="text-xs text-zinc-500">{t("auth.brand.tagline")}</p>
          </div>
        </div>
      </header>

      <div className={styles.brandContent}>
        <h2 className={styles.brandHeadline}>{t("auth.brand.headline")}</h2>
        <p className={styles.brandDescription}>{t("auth.brand.description")}</p>
        <ul className={styles.brandFeatures}>
          <BrandFeature>{t("auth.brand.feature1")}</BrandFeature>
          <BrandFeature>{t("auth.brand.feature2")}</BrandFeature>
          <BrandFeature>{t("auth.brand.feature3")}</BrandFeature>
        </ul>
      </div>

      <footer className={styles.brandFooter}>{t("auth.brand.footer")}</footer>
    </aside>
  );
}

function MobileLogo() {
  const { t } = useLanguage();

  return (
    <div className={styles.mobileLogo}>
      <div className={styles.logoMark}>
        <Image
          src={MOCK_BRAND_LOGO_PATH}
          alt=""
          width={28}
          height={28}
          className="h-7 w-7 object-contain"
          priority
        />
      </div>
      <div>
        <p className="text-sm font-semibold text-zinc-900">{MOCK_BRAND_COMPANY_NAME}</p>
        <p className="text-xs text-zinc-500">{t("auth.brand.tagline")}</p>
      </div>
    </div>
  );
}

interface AuthExperienceLayoutProps {
  children: ReactNode;
}

export function AuthExperienceLayout({ children }: AuthExperienceLayoutProps) {
  return (
    <div className={`${styles.shell} antialiased`}>
      <AuthBrandPanel />

      <main className={styles.formPanel}>
        <div className={styles.formCard}>
          <MobileLogo />
          {children}
        </div>
      </main>
    </div>
  );
}

interface AuthFormHeaderProps {
  title: string;
  subtitle?: string;
}

export function AuthFormHeader({ title, subtitle }: AuthFormHeaderProps) {
  return (
    <header className={styles.formHeader}>
      <h1 className={styles.formTitle}>{title}</h1>
      {subtitle ? <p className={styles.formSubtitle}>{subtitle}</p> : null}
    </header>
  );
}

interface AuthFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  labelExtra?: ReactNode;
}

export function AuthField({ label, labelExtra, id, type, ...props }: AuthFieldProps) {
  const fieldId = id ?? label.toLowerCase().replace(/\s+/g, "-");

  return (
    <div className={styles.fieldGroup}>
      <div className={styles.fieldLabelRow}>
        <label htmlFor={fieldId} className={styles.fieldLabel}>
          {label}
        </label>
        {labelExtra}
      </div>
      {type === "password" ? (
        <PasswordInput id={fieldId} inputClassName={styles.fieldInput} {...props} />
      ) : (
        <input id={fieldId} type={type} className={styles.fieldInput} {...props} />
      )}
    </div>
  );
}

interface AuthSubmitButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
}

export function AuthSubmitButton({
  children,
  type = "submit",
  ...props
}: AuthSubmitButtonProps) {
  return (
    <button type={type} className={styles.submitButton} {...props}>
      {children}
    </button>
  );
}

interface AuthTextLinkProps {
  href: string;
  children: ReactNode;
}

export function AuthTextLink({ href, children }: AuthTextLinkProps) {
  return (
    <Link href={href} className={styles.textLink}>
      {children}
    </Link>
  );
}

interface AuthFooterLinkProps {
  prompt: string;
  href: string;
  linkLabel: string;
}

export function AuthFooterLink({ prompt, href, linkLabel }: AuthFooterLinkProps) {
  return (
    <div className={styles.footerLink}>
      {prompt}{" "}
      <Link href={href}>{linkLabel}</Link>
    </div>
  );
}

export function AuthErrorBanner({ message }: { message: string }) {
  return (
    <div role="alert" className={styles.errorBanner}>
      {message}
    </div>
  );
}

export function AuthSuccessBanner({ message }: { message: string }) {
  return (
    <div role="status" className={styles.successBanner}>
      {message}
    </div>
  );
}

interface AuthSuccessPanelProps {
  title: string;
  description: ReactNode;
  actionHref: string;
  actionLabel: string;
}

export function AuthSuccessPanel({
  title,
  description,
  actionHref,
  actionLabel,
}: AuthSuccessPanelProps) {
  return (
    <AuthExperienceLayout>
      <div className={styles.successPanel}>
        <div className={styles.successIcon}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden>
            <path
              d="M20 6L9 17l-5-5"
              stroke="var(--brand-primary-dark)"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
        <div>
          <h1 className={styles.formTitle}>{title}</h1>
          <p className={styles.formSubtitle}>{description}</p>
        </div>
        <Link href={actionHref} className="w-full">
          <AuthSubmitButton type="button">{actionLabel}</AuthSubmitButton>
        </Link>
      </div>
    </AuthExperienceLayout>
  );
}

interface AuthBackLinkProps {
  href: string;
  label: string;
}

export function AuthBackLink({ href, label }: AuthBackLinkProps) {
  return (
    <Link href={href} className={styles.backLink}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
        <path
          d="M19 12H5M12 19l-7-7 7-7"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {label}
    </Link>
  );
}

export function AuthFormBody({ children }: { children: ReactNode }) {
  return <div className={styles.formFields}>{children}</div>;
}

export function AuthFormActions({ children }: { children: ReactNode }) {
  return <div className={styles.formActions}>{children}</div>;
}
