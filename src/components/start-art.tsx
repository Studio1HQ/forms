import Image from "next/image";
import { AGENTS, lightLogo } from "@/lib/agents";
import { SilverIcon, type IconName } from "./silver";
import styles from "./start-art.module.css";

/** The parts of the hackathon template, as passes. */
const PASSES: { name: string; icon: IconName }[] = [
  { name: "Team", icon: "share" },
  { name: "Project", icon: "section" },
  { name: "Stars", icon: "github" },
  { name: "Referral", icon: "ticket" },
];

export function HackathonArt() {
  return (
    <span className={`${styles.art} ${styles.passes}`} aria-hidden="true">
      {PASSES.map(({ name, icon }) => (
        <span key={name}>
          <SilverIcon name={icon} size={16} color="currentColor" />
          {name}
        </span>
      ))}
    </span>
  );
}

const QUESTIONS: { name: string; icon: IconName; color: string }[] = [
  { name: "Short answer", icon: "shortAnswer", color: "#1f6fea" },
  { name: "Rating", icon: "star", color: "#f0a015" },
  { name: "Date", icon: "date", color: "#e5484d" },
];

export function BlankArt() {
  return (
    <span className={`${styles.art} ${styles.blank}`} aria-hidden="true">
      <span className={styles.sheet}>
        <span className={styles.banner} />
        <b>Untitled form</b>
        {QUESTIONS.map(({ name, icon, color }) => (
          <span key={name} className={styles.question} style={{ color }}>
            <SilverIcon name={icon} size={12} color="currentColor" />
            <span>{name}</span>
          </span>
        ))}
      </span>
      <span className={styles.add}>
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
          <path d="M6 2v8M2 6h8" />
        </svg>
        Add question
      </span>
    </span>
  );
}

export function AgentsArt() {
  return (
    <span className={`${styles.art} ${styles.agents}`} aria-hidden="true">
      {AGENTS.map((agent) => (
        <span key={agent.id} data-agent={agent.id}>
          <Image src={lightLogo(agent)} alt="" width={22} height={22} unoptimized />
        </span>
      ))}
    </span>
  );
}
