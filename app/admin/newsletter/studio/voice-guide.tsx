import styles from "./page.module.css";

const RULES = [
  {
    title: "Talk like a friend who's been there",
    tip: "Write to one person. Short sentences. Say what it's actually like.",
    yes: "Get there by 7. The back room fills up fast and it's the good one.",
    no: "Join us for an unforgettable evening of entertainment!"
  },
  {
    title: "Be specific, not loud",
    tip: "One real detail beats three adjectives. Skip “amazing”, “epic”, “must-see”.",
    yes: "$12 at the door, and the pierogi stand stays open till close.",
    no: "An amazing, epic, must-see event you won't want to miss!"
  },
  {
    title: "Be honest about the catch",
    tip: "Parking, cold walks, cash only, sells out. Saying it builds trust.",
    yes: "Cash only, and the line wraps round the corner by noon.",
    no: "A seamless experience for the whole family."
  },
  {
    title: "Facts come from Venture",
    tip: "Pull events in so dates, times and places are right. Never retype hours from memory.",
    yes: "Thursday, Dec 18 · 7:30 pm · West End Cultural Centre",
    no: "Sometime next week at that place on Ellice."
  },
  {
    title: "Make it Winnipeg",
    tip: "Name the neighbourhood, the weather, the river. Readers live here.",
    yes: "Worth the -30 walk across the Exchange.",
    no: "A great night out in the city."
  }
];

export function NewsletterVoiceGuide() {
  return (
    <details className={styles.voiceGuide}>
      <summary>How we write · 5 rules</summary>
      <ol>
        {RULES.map((rule) => (
          <li key={rule.title}>
            <strong>{rule.title}</strong>
            <p>{rule.tip}</p>
            <p className={styles.voiceYes}>
              <span>Yes</span> {rule.yes}
            </p>
            <p className={styles.voiceNo}>
              <span>No</span> {rule.no}
            </p>
          </li>
        ))}
      </ol>
      <p className={styles.voiceCheck}>
        Before sending: read it out loud. If you wouldn&apos;t say it to a friend, cut it.
      </p>
    </details>
  );
}
