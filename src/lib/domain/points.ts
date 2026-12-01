// ============================================================================
// Gamification & Idempotent Points Rules (BRD FR-015)
// Points NEVER reward spending / gift price.
// ============================================================================

export const POINTS_CATALOG = {
  COMPLETE_PROFILE: { points: 10, label: "Completed profile" },
  COMPLETE_DISCOVERY: { points: 20, label: "Completed gift discovery" },
  CREATE_WISHLIST: { points: 10, label: "Created wishlist" },
  FIRST_MEANINGFUL_MESSAGE: { points: 5, label: "Sent first anonymous message" },
  COMPLETE_DAILY_CHALLENGE: { points: 10, label: "Completed daily challenge" },
  SUBMIT_SANTA_PREDICTION: { points: 10, label: "Submitted Santa prediction" },
  CORRECT_SANTA_GUESS: { points: 50, label: "Correctly guessed Secret Santa" },
  SUBMIT_APPRECIATION: { points: 20, label: "Shared appreciation message" },
} as const;

export type PointsActivityType = keyof typeof POINTS_CATALOG;

export const SUGGESTED_CONVERSATION_STARTERS = [
  "What is something you have always wanted?",
  "Do you prefer practical or creative gifts?",
  "What would make your Christmas better?",
  "Is there anything I should avoid buying?",
  "What is your favourite colour?",
] as const;

export const DEFAULT_DAILY_CHALLENGES = [
  {
    title: "3-Word Gift Vibe",
    description: "Describe your ideal gift in exactly three words so your Santa gets a subtle hint!",
    challenge_type: "PROMPT",
    points: 10,
  },
  {
    title: "Anonymous Compliment",
    description: "Send a warm, thoughtful anonymous message to brighten your recipient's day.",
    challenge_type: "PROMPT",
    points: 10,
  },
  {
    title: "Festive Memory Lane",
    description: "Share one favourite holiday or gifting memory from any year.",
    challenge_type: "PROMPT",
    points: 10,
  },
  {
    title: "Drop a Mystery Clue",
    description: "Submit a playful clue about yourself (without giving your name away!) for your recipient.",
    challenge_type: "CLUE",
    points: 10,
  },
  {
    title: "The Christmas Riddle",
    description: "I travel around the world yet stay in a corner. What am I? Share your answer!",
    challenge_type: "RIDDLE",
    points: 10,
  },
  {
    title: "Gratitude Note",
    description: "Name one person or moment from this year that you're grateful for.",
    challenge_type: "GRATITUDE",
    points: 10,
  },
] as const;

