import styles from "./listing.module.css";

// Shown the moment a listing is tapped, while the page loads, so the
// tap answers straight away. It mirrors the real layout (photo, sheet,
// title, four action tiles, text) so nothing jumps when it swaps in.
export default function ListingLoading() {
  return (
    <main
      className={styles.page}
      aria-busy="true"
    >
      <p className="sr-only" role="status">
        Loading listing
      </p>

      <div className={styles.hero}>
        <div className={styles.skeletonHero} aria-hidden="true" />
      </div>

      <div className={styles.sheet} aria-hidden="true">
        <div className={styles.header}>
          <div className={styles.skeletonTitle}>
            <i />
            <i />
          </div>
          <div className={styles.headerActions}>
            <i className={styles.skeletonRound} />
            <i className={styles.skeletonRound} />
          </div>
        </div>

        <div className={styles.actions}>
          <i className={styles.skeletonTile} />
          <i className={styles.skeletonTile} />
          <i className={styles.skeletonTile} />
          <i className={styles.skeletonTile} />
        </div>

        <div className={styles.skeletonText}>
          <i />
          <i />
          <i />
        </div>
      </div>
    </main>
  );
}
