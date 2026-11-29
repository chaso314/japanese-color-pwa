import { Link, NavLink, Outlet } from "react-router";
import { LanguageToggle } from "../components/LanguageToggle";
import { PwaStatusBanner } from "../components/PwaStatusBanner";
import { ThemeToggle } from "../components/ThemeToggle";
import { useLocale } from "../hooks/useLocale";
import styles from "./Layout.module.css";

export function Layout() {
  const { t } = useLocale();

  const navItems = [
    {
      to: "/",
      label: t.layout.nav.search.label,
      mobileLabel: t.layout.nav.search.mobileLabel,
      end: true,
    },
    {
      to: "/harmony",
      label: t.layout.nav.harmony.label,
      mobileLabel: t.layout.nav.harmony.mobileLabel,
      end: false,
    },
    {
      to: "/palette-3d",
      label: t.layout.nav.palette3d.label,
      mobileLabel: t.layout.nav.palette3d.mobileLabel,
      end: false,
    },
    {
      to: "/extract",
      label: t.layout.nav.extract.label,
      mobileLabel: t.layout.nav.extract.mobileLabel,
      end: false,
    },
    {
      to: "/dictionary",
      label: t.layout.nav.dictionary.label,
      mobileLabel: t.layout.nav.dictionary.mobileLabel,
      end: false,
    },
    {
      to: "/saved",
      label: t.layout.nav.saved.label,
      mobileLabel: t.layout.nav.saved.mobileLabel,
      end: false,
    },
  ] as const;

  return (
    <div className={styles.shell}>
      <a href="#main-content" className={styles.skipLink}>
        {t.layout.skipToContent}
      </a>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <div className={styles.brandGroup}>
            <Link to="/" className={styles.brandLink}>
              {t.layout.brandTitle}
            </Link>
            <span className={styles.brandTagline}>{t.layout.brandTagline}</span>
          </div>

          <div className={styles.headerActions}>
            <nav className={styles.desktopNav} aria-label={t.layout.primaryNavAriaLabel}>
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    isActive ? `${styles.navLink} ${styles.navLinkActive}` : styles.navLink
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>
            <LanguageToggle />
            <ThemeToggle />
          </div>
        </div>
      </header>

      <PwaStatusBanner />

      <main id="main-content" tabIndex={-1} className={styles.main}>
        <Outlet />
      </main>

      <footer className={styles.footer}>
        <div className={styles.footerInner}>
          <p className={styles.footerText}>{t.layout.footerDisclaimer}</p>
        </div>
      </footer>

      <nav className={styles.mobileNav} aria-label={t.layout.mobileNavAriaLabel}>
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              isActive
                ? `${styles.mobileNavLink} ${styles.mobileNavLinkActive}`
                : styles.mobileNavLink
            }
          >
            {item.mobileLabel}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
