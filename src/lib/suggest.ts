// Suggestions that follow what the person wrote. This is plain keyword matching on their own
// words and category, not a model: it can miss, so every suggestion is a tap-to-use chip and
// nothing is added without a choice.

import type { Category, Draft } from "./store";

export type HabitIdea = { name: string; small: string };

type Theme = {
  id: string;
  words: RegExp;
  risks: string[];
};

const THEMES: Theme[] = [
  {
    id: "body",
    words:
      /\b(run|running|marathon|walk|gym|lift|fit|fitness|weight|lose|diet|eat|health|healthy|strong|body|sleep|exercise|train|swim|yoga|stretch)\b/i,
    risks: [
      "I’m too tired after work",
      "I skip it when the weather is bad",
      "I get injured or sore and stop",
      "I eat badly when I’m stressed",
    ],
  },
  {
    id: "money",
    words:
      /\b(money|bank|save|saving|savings|debt|invest\w*|income|earn\w*|revenue|sales|profit|budget|pay off|net worth|cash|dollars?)\b|\$\s?\d/i,
    risks: [
      "I spend without noticing",
      "A surprise bill wipes out my progress",
      "I put it off until the end of the month",
      "I don’t look at the numbers often enough",
    ],
  },
  {
    id: "business",
    words:
      /\b(business|brand|launch|store|product|customers?|client|listing|ship|startup|company|market|ads?|amazon|shopify|site|website|app)\b/i,
    risks: [
      "Urgent tasks crowd out the important ones",
      "I keep tweaking instead of shipping",
      "I avoid the hard calls and emails",
      "I take on too many projects at once",
    ],
  },
  {
    id: "learn",
    words:
      /\b(learn|study|exam|course|degree|certif\w*|read|book|language|class|practice|skill|write|writing|code|coding|test)\b/i,
    risks: [
      "I don’t set aside a fixed time to study",
      "I get distracted by my phone",
      "I fall behind and feel it’s too late to catch up",
      "I read or watch without practicing",
    ],
  },
  {
    id: "spirit",
    words:
      /\b(pray|prayer|god|spiritual|faith|torah|daven|shul|meditat\w*|gratitude|soul|kindness|charity|tzedakah|mindful\w*)\b/i,
    risks: [
      "I rush the morning and skip it",
      "I do it out of habit without attention",
      "Busy days push it to the bottom of the list",
      "I lose steady company or a place to do it",
    ],
  },
  {
    id: "family",
    words:
      /\b(family|wife|husband|kids?|children|marriage|friends?|relationship|parents?|home|together)\b/i,
    risks: [
      "Work runs late and eats the evening",
      "I’m present in the room but on my phone",
      "We never plan it, so it doesn’t happen",
    ],
  },
];

const BY_CATEGORY: Record<Category, string[]> = {
  personal: [
    "I lose motivation after the first few weeks",
    "I’m too tired at the end of the day",
    "Life gets busy and this slides",
  ],
  business: [
    "Urgent tasks crowd out the important ones",
    "I don’t protect time for this in my week",
    "I lose focus when things get stressful",
  ],
  educational: [
    "I don’t set aside a fixed time to study",
    "I get distracted by my phone",
    "I fall behind and feel it’s too late to catch up",
  ],
};

const GOAL_PLACEHOLDER: Record<Category, string> = {
  personal: "Run a half marathon in under two hours",
  business: "Reach $50,000 a month in sales",
  educational: "Pass the certification exam on the first try",
};

export const goalPlaceholder = (c: Category | "") => GOAL_PLACEHOLDER[c || "personal"];

const text = (d: Pick<Draft, "title" | "why" | "meaning" | "target">) =>
  [d.title, d.why, d.meaning, d.target].join(" ");

/** Themes found in what the person has written so far, in order of how many words matched. */
export function themesOf(d: Pick<Draft, "title" | "why" | "meaning" | "target">): string[] {
  const t = text(d);
  return THEMES.map((th) => ({ id: th.id, n: (t.match(new RegExp(th.words, "gi")) ?? []).length }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n)
    .map((x) => x.id);
}

/** Reasons the goal could fail, tailored to the category and the words in the goal. */
export function suggestRisks(
  d: Pick<Draft, "category" | "title" | "why" | "meaning" | "target" | "risks">,
): string[] {
  const found = themesOf(d)
    .map((id) => THEMES.find((t) => t.id === id)?.risks ?? [])
    .flat();
  const base = d.category ? BY_CATEGORY[d.category] : [];
  const have = new Set(d.risks.map((r) => r.text.toLowerCase()));
  return [...new Set([...found, ...base])].filter((r) => !have.has(r.toLowerCase())).slice(0, 5);
}

type Rule = { when: RegExp; ideas: HabitIdea[] };

const HABIT_RULES: Rule[] = [
  {
    when: /\b(tired|exhaust\w*|energy|sleep|late|worn out)\b/i,
    ideas: [
      { name: "I will sleep 8 hours", small: "I will be in bed by 11, even without sleeping 8" },
      {
        name: "I will exercise in the morning, before work",
        small: "I will put on my shoes and walk for 5 minutes",
      },
    ],
  },
  {
    when: /\b(phone|distract\w*|scroll\w*|social|youtube|focus|tweak\w*|procrastinat\w*)\b/i,
    ideas: [
      {
        name: "I will keep my phone in another room while I work",
        small: "I will put my phone away for 10 minutes",
      },
      {
        name: "I won’t open social media before noon",
        small: "I won’t open it for the first hour",
      },
    ],
  },
  {
    when: /\b(time|busy|schedule|slides?|crowd\w*|urgent|fixed|set aside|plan)\b/i,
    ideas: [
      {
        name: "I will block 30 minutes for this at the same time every day",
        small: "I will do 5 minutes of it",
      },
      {
        name: "I will plan tomorrow’s top task before I stop for the day",
        small: "I will write down tomorrow’s one task",
      },
    ],
  },
  {
    when: /\b(spend\w*|money|bill\w*|budget|numbers?|cash|save|saving|buy\w*|purchas\w*|shopping|impulse|bank|afford\w*)\b/i,
    ideas: [
      {
        name: "I will check my balance and spending every evening",
        small: "I will check my balance only",
      },
      {
        name: "I will move money to savings the day I’m paid",
        small: "I will move any amount, even a small one",
      },
    ],
  },
  {
    when: /\b(motivat\w*|bored|lose|discourag\w*|behind|late to catch|give up|quit)\b/i,
    ideas: [
      {
        name: "I will read my reason for this goal every morning",
        small: "I will read just the first line",
      },
      {
        name: "I will mark each day on a calendar I can see",
        small: "I will mark today, even if it was a small day",
      },
    ],
  },
  {
    when: /\b(weather|rain|cold|injur\w*|sore|pain|stop)\b/i,
    ideas: [
      {
        name: "I will have an indoor version ready for bad-weather days",
        small: "I will do 5 minutes indoors",
      },
    ],
  },
  {
    when: /\b(eat\w*|food|diet|snack\w*|stress\w*)\b/i,
    ideas: [
      {
        name: "I will prepare tomorrow’s meals tonight",
        small: "I will pack one healthy snack",
      },
    ],
  },
  {
    when: /\b(avoid\w*|hard calls?|emails?|ship\w*|too many|projects?)\b/i,
    ideas: [
      {
        name: "I will do the one thing I’m avoiding first, before anything else",
        small: "I will work on it for 10 minutes",
      },
      {
        name: "I won’t start a new project until one is done",
        small: "I won’t start anything new today",
      },
    ],
  },
  {
    when: /\b(read|watch\w*|practic\w*|study|learn\w*)\b/i,
    ideas: [
      {
        name: "I will practice for 25 minutes, not just read or watch",
        small: "I will do one practice problem",
      },
    ],
  },
  {
    when: /\b(rush\w*|morning|attention|pray\w*|habit)\b/i,
    ideas: [
      {
        name: "I will do it first thing, before I look at my phone",
        small: "I will do it for 2 minutes",
      },
    ],
  },
  {
    when: /\b(family|evening|phone|present|plan)\b/i,
    ideas: [
      {
        name: "I won’t use my phone during dinner",
        small: "I won’t use my phone for the first 10 minutes",
      },
    ],
  },
];

const GENERIC: HabitIdea[] = [
  {
    name: "I will work on this for 20 minutes every day",
    small: "I will work on it for 2 minutes",
  },
  { name: "I will do it right after my morning coffee", small: "I will take the first step only" },
];

/** Habits that answer one specific reason, matched on the words of that reason. */
export function suggestHabits(riskText: string, taken: string[] = []): HabitIdea[] {
  const have = new Set(taken.map((t) => t.toLowerCase()));
  const matched = HABIT_RULES.filter((r) => r.when.test(riskText)).flatMap((r) => r.ideas);
  const pool = matched.length ? matched : GENERIC;
  return pool.filter((i) => !have.has(i.name.toLowerCase())).slice(0, 3);
}

/** Example wording for the "why" boxes that echoes the goal, so the prompt feels like theirs. */
export function whyPrompt(title: string): string {
  const t = title.trim().replace(/[.!?]+$/, "");
  return t ? `When I have “${t}”, what changes for me?` : "The real reason, not the method.";
}

/**
 * Grey example text for an empty box. It only shows what a good answer looks like for this goal;
 * the person still has to write their own. Falls back to neutral wording rather than an example
 * that doesn't fit.
 */
export function riskExample(d: Pick<Draft, "category" | "title" | "why" | "meaning" | "target">) {
  const found = themesOf(d)[0];
  const first = THEMES.find((t) => t.id === found)?.risks[0];
  return first ?? "Write one honest reason this goal could fail";
}

export function habitExample(riskText: string, goalTitle: string): HabitIdea {
  const matched = HABIT_RULES.find((r) => r.when.test(riskText + " " + goalTitle));
  return (
    matched?.ideas[0] ?? {
      name: "Something you will or won’t do, that answers this reason",
      small: "A version so small it’s easy on your worst day",
    }
  );
}

const TARGET_EXAMPLE: Record<string, string> = {
  body: "I can do it three times a week without feeling wrecked",
  money: "I have saved a quarter of the amount by the last day of the quarter",
  business: "The first version is live and I have my first real customers",
  learn: "I have finished the first third of the material and passed a practice test",
  spirit: "I have kept it on most days of the week for the whole quarter",
  family: "We have kept our planned time together every week",
};

export function targetExample(d: Pick<Draft, "title" | "why" | "meaning" | "target">) {
  const found = themesOf({ ...d, target: "" })[0];
  return (found && TARGET_EXAMPLE[found]) || "What would you see that tells you this is on track?";
}
