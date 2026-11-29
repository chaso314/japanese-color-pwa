import { Link } from "react-router";
import { useLocale } from "../hooks/useLocale";
import styles from "./ErrorState.module.css";

export interface ErrorStateProps {
  title: string;
  message: string;
  showHomeLink?: boolean;
}

export function ErrorState({ title, message, showHomeLink = true }: ErrorStateProps) {
  const { t } = useLocale();
  return (
    <section className={styles.box} role="alert">
      <h2 className={styles.title}>{title}</h2>
      <p className={styles.message}>{message}</p>
      {showHomeLink ? (
        <Link className={styles.link} to="/">
          {t.errorState.backToSearch}
        </Link>
      ) : null}
    </section>
  );
}
