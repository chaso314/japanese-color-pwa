import { Link, NavLink, Outlet } from "react-router";
import { PwaStatusBanner } from "../components/PwaStatusBanner";
import { ThemeToggle } from "../components/ThemeToggle";
import styles from "./Layout.module.css";

const NAV_ITEMS = [
  { to: "/", label: "和色検索", mobileLabel: "検索", end: true },
  { to: "/harmony", label: "配色提案", mobileLabel: "配色", end: false },
  { to: "/palette-3d", label: "3Dパレット", mobileLabel: "3D", end: false },
  { to: "/extract", label: "画像抽出", mobileLabel: "抽出", end: false },
  { to: "/dictionary", label: "和色辞典", mobileLabel: "辞典", end: false },
  { to: "/saved", label: "保存一覧", mobileLabel: "保存", end: false },
] as const;

export function Layout() {
  return (
    <div className={styles.shell}>
      <a href="#main-content" className={styles.skipLink}>
        メインコンテンツへスキップ
      </a>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <div className={styles.brandGroup}>
            <Link to="/" className={styles.brandLink}>
              和色パレット
            </Link>
            <span className={styles.brandTagline}>日本の伝統色・和色検索＆辞典</span>
          </div>

          <div className={styles.headerActions}>
            <nav className={styles.desktopNav} aria-label="メインナビゲーション">
              {NAV_ITEMS.map((item) => (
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
          <p className={styles.footerText}>
            ※ 表示する HEX・RGB・HSV
            値は伝統染料・染織物などの物理色をデジタル表示用に近似した参考値です。和色データの出典およびライセンス条件（CC
            BY-SA 4.0 帰属表示等）は各色詳細ページで確認できます。
          </p>
        </div>
      </footer>

      <nav className={styles.mobileNav} aria-label="モバイルナビゲーション">
        {NAV_ITEMS.map((item) => (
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
