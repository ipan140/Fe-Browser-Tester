/**
 * Site-wide settings.
 * ------------------------------------------------------------
 * Edit this file to rebrand the template: name, URL, navigation,
 * footer links, social profiles and the main call to action.
 * Page text lives in src/config/pages/*.ts.
 */

export type NavLink = {
  label: string;
  href: string;
};

/** Optional footer credit line. Delete `credit` in `footer` below to remove it. */
export type FooterCredit = { prefix: string; label: string; href: string };

export type SocialPlatform = "linkedin" | "x" | "youtube" | "instagram" | "facebook";

export type SocialLink = {
  platform: SocialPlatform;
  label: string;
  href: string;
};


const year = new Date().getFullYear();
const name = "Testron Studio";
const legalName = "Testron Studio";

export const siteConfig = {
  name,
  legalName,
  /** Public URL – set `site` in astro.config.mjs (or the SITE_URL env var). */
  url: (import.meta.env.SITE ?? "https://example.com").replace(/\/$/, ""),
  description:
    "Automated browser testing, scenario runner, and reporting powered by Rust, Axum, and Playwright/WebDriver.",
  email: "hello@testron.studio",
  locale: "en_US",

  /**
   * Brand marks (SVG files in /public/brand). Figma uses two marks:
   * `mark` (navbar, desktop footer) and `markAlt` (mobile navbar, mobile footer, stats).
   * Use the same file twice if your brand has one mark.
   */
  brand: { mark: "/brand/mark.svg", markAlt: "/brand/mark-alt.svg" },

  /** Main call to action, used in the navbar and mobile menu. */
  cta: { label: "Open App", href: "/app" },

  nav: {
    /** Desktop navbar links. */
    main: [
      { label: "Home", href: "/" },
      { label: "About", href: "/about" },
      { label: "How it works", href: "/how-it-works" },
      // { label: "Pricing", href: "/pricing" },
      // { label: "Blog", href: "/blog" },
      { label: "Contact Us", href: "/contact" },
    ],
    /** Mobile menu links (as in the Figma mobile menu). */
    mobile: [
      { label: "Home", href: "/" },
      { label: "How it works", href: "/how-it-works" },
      { label: "Careers", href: "/careers" },
      { label: "Pricing", href: "/pricing" },
      { label: "Blog", href: "/blog" },
      { label: "Contact Us", href: "/contact" },
    ],
  } satisfies Record<string, NavLink[]>,

  footer: {
    tagline: "Automated browser testing, built for speed",
    newsletter: {
      label: "Subscribe to our newsletter",
      placeholder: "Enter email address",
      button: "Subscribe",
      success: "Thanks! Please check your inbox to confirm.",
    },
    columns: [
      {
        title: "Explore",
        links: [
          { label: "Home", href: "/" },
          { label: "About", href: "/about" },
          { label: "How it works", href: "/how-it-works" },
          { label: "Contact Us", href: "/contact" },
        ],
      },
      {
        title: "Company",
        links: [
          { label: "About", href: "/about" },
          { label: "hello@testron.studio", href: "mailto:hello@testron.studio" },
          { label: "Contact", href: "/contact" },
        ],
      },
    ],
    legal: [
      { label: "Privacy policy", href: "/privacy" },
      { label: "Terms & conditions", href: "/terms" },
    ],
    copyright: `© ${year} ${legalName}`,
    /** Template credit under the copyright. Remove it or point it at your own studio. */
    credit: { prefix: "Designed & developed by", label: "Wavespace", href: "https://www.wavespace.agency" },
    background: {
      desktop: "/images/patterns/bg-orange.jpeg",
      mobile: "/images/patterns/bg-orange.jpeg",
    },
  },

  socials: [
    { platform: "instagram", label: "Instagram", href: "https://www.instagram.com/" },
    { platform: "facebook", label: "Facebook", href: "https://www.facebook.com/" },
    { platform: "linkedin", label: "LinkedIn", href: "https://www.linkedin.com/" },
    { platform: "x", label: "X (Twitter)", href: "https://x.com/" },
    { platform: "youtube", label: "YouTube", href: "https://www.youtube.com/" },
  ] satisfies SocialLink[],
} as const;

export type SiteConfig = typeof siteConfig;
