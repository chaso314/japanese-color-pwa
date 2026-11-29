import { useRegisterSW } from "virtual:pwa-register/react";
import { useOnlineStatus } from "../hooks/useOnlineStatus";
import styles from "./PwaStatusBanner.module.css";

/**
 * オフライン状態・PWAキャッシュ準備完了・新バージョン更新プロンプトを表示するバナー。
 */
export function PwaStatusBanner() {
  const isOnline = useOnlineStatus();
  const {
    offlineReady: [offlineReady, setOfflineReady],
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  if (isOnline && !needRefresh && !offlineReady) {
    return null;
  }

  return (
    <div className={styles.stack} aria-label="アプリ状態通知">
      {!isOnline ? (
        <div className={`${styles.banner} ${styles.offlineBanner}`} role="status">
          <span>オフラインで動作中です（検索・辞典・配色提案・端末内保存を利用できます）</span>
        </div>
      ) : null}

      {needRefresh ? (
        <div className={`${styles.banner} ${styles.updateBanner}`} role="status">
          <span>新しいバージョンが利用可能です（お気に入り・保存配色は保持されます）</span>
          <div className={styles.actions}>
            <button
              type="button"
              className={styles.primaryButton}
              onClick={() => void updateServiceWorker(true)}
            >
              今すぐ更新
            </button>
            <button
              type="button"
              className={styles.secondaryButton}
              onClick={() => setNeedRefresh(false)}
            >
              あとで
            </button>
          </div>
        </div>
      ) : null}

      {offlineReady ? (
        <div className={styles.banner} role="status">
          <span>オフライン利用の準備が完了しました</span>
          <button
            type="button"
            className={styles.secondaryButton}
            onClick={() => setOfflineReady(false)}
          >
            閉じる
          </button>
        </div>
      ) : null}
    </div>
  );
}
