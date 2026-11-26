/** Problem-oriented entry questions shown on Home and Explore (PRD 9.3, FR-008). */
export interface EntryQuestion {
  question: string;
  /** Entity id, or a journey id prefixed with JOURNEY_TARGET_PREFIX. */
  target: string;
}

export const JOURNEY_TARGET_PREFIX = "journey:";

export const ENTRY_QUESTIONS: EntryQuestion[] = [
  { question: "Should I use microservices?", target: "monolith-vs-microservices" },
  { question: "Do I need Kubernetes?", target: "should-you-adopt-kubernetes" },
  { question: "Which database should I choose?", target: "sql-vs-nosql" },
  { question: "Should I use Kafka?", target: "should-you-use-kafka" },
  { question: "How should I design for high availability?", target: "does-your-business-need-five-nines" },
  { question: "Managed services vs self-managed: where is the break-even?", target: "managed-services-vs-self-managed" },
];
