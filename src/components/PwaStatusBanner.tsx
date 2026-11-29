import { useRegisterSW } from "virtual:pwa-register/react";
import { useLocale } from "../hooks/useLocale";
import { useOnlineStatus } from "../hooks/useOnlineStatus";
import styles from "./PwaStatusBanner.module.css";

/**
 * オフライン状態・PWAキャッシュ準備完了・新バージョン更新プロンプトを表示するバナー。
 */
export function PwaStatusBanner() {
  const isOnline = useOnlineStatus();
  const { t } = useLocale();
  const {
    offlineReady: [offlineReady, setOfflineReady],
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  if (isOnline && !needRefresh && !offlineReady) {
    return null;
  }

  return (
    <div className={styles.stack} aria-label={t.pwaBanner.regionAriaLabel}>
      {!isOnline ? (
        <div className={`${styles.banner} ${styles.offlineBanner}`} role="status">
          <span>{t.pwaBanner.offlineNotice}</span>
        </div>
      ) : null}

      {needRefresh ? (
        <div className={`${styles.banner} ${styles.updateBanner}`} role="status">
          <span>{t.pwaBanner.updateAvailable}</span>
          <div className={styles.actions}>
            <button
              type="button"
              className={styles.primaryButton}
              onClick={() => void updateServiceWorker(true)}
            >
              {t.pwaBanner.updateNow}
            </button>
            <button
              type="button"
              className={styles.secondaryButton}
              onClick={() => setNeedRefresh(false)}
            >
              {t.pwaBanner.later}
            </button>
          </div>
        </div>
      ) : null}

      {offlineReady ? (
        <div className={styles.banner} role="status">
          <span>{t.pwaBanner.offlineReady}</span>
          <button
            type="button"
            className={styles.secondaryButton}
            onClick={() => setOfflineReady(false)}
          >
            {t.pwaBanner.close}
          </button>
        </div>
      ) : null}
    </div>
  );
}
