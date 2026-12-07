import styles from "./results-refresh.module.css";
import {
  ShareRouteIcon
} from "./results-icons";

export function ShareOutingButton({
  sharing,
  onShare
}: {
  sharing: boolean;
  onShare: () => void;
}) {
  return (
    <button
      type="button"
      className={styles.shareAction}
      disabled={sharing}
      onClick={onShare}
    >
      <span
        className={`${styles.actionIcon} ${styles.shareIcon}`}
        aria-hidden="true"
      >
        <ShareRouteIcon />
      </span>

      <span className={styles.actionCopy}>
        <strong>{sharing ? "Creating link..." : "Share"}</strong>
        <small>{sharing ? "Getting the route ready" : "Send the full route"}</small>
      </span>
    </button>
  );
}
