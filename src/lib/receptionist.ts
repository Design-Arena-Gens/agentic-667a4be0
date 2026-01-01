export type OrderFieldKey =
  | "occasion"
  | "servings"
  | "dessertType"
  | "flavor"
  | "filling"
  | "frosting"
  | "dietaryNotes"
  | "pickupDate"
  | "pickupTime"
  | "customMessage"
  | "contactName"
  | "contactMethod"
  | "budget";

export type OrderDetails = {
  [key in OrderFieldKey]?: string;
};

type ConversationStatus = "collecting" | "awaiting_confirmation" | "confirmed";

export type ReceptionistSession = {
  status: ConversationStatus;
  stepIndex: number;
  lastPromptedField?: OrderFieldKey;
  order: OrderDetails;
};

type StepDefinition = {
  key: OrderFieldKey;
  question: string;
  acknowledgement: (value: string) => string;
  parser?: (message: string) => string | null;
  retry?: string;
  suggestions?: string[];
};

const STEP_FLOW: StepDefinition[] = [
  {
    key: "occasion",
    question: "What are we celebrating? (e.g., birthday, baby shower, wedding)",
    acknowledgement: (value) => `A ${value.toLowerCase()} celebration sounds fabulous.`,
    suggestions: ["Birthday", "Wedding", "Baby shower", "Corporate event"],
  },
  {
    key: "servings",
    question: "How many guests should we plan for? (number of servings)",
    acknowledgement: (value) => `Planning for ${value} guests noted.`,
    parser: parseServings,
    retry: "Could you share the guest count as a number (e.g., 35)?",
    suggestions: ["12", "24", "50", "100"],
  },
  {
    key: "dessertType",
    question:
      "What would you like to order? (custom cake, cupcakes, dessert table, etc.)",
    acknowledgement: (value) => `Perfect choice on the ${value.toLowerCase()}.`,
    suggestions: ["Custom cake", "Cupcake dozen", "Dessert table", "Macaron tower"],
  },
  {
    key: "flavor",
    question: "Which primary flavor should we bake? (e.g., vanilla bean, red velvet)",
    acknowledgement: (value) => `Flavor locked in: ${value.trim()}.`,
    suggestions: ["Vanilla bean", "Chocolate fudge", "Red velvet", "Lemon elderflower"],
  },
  {
    key: "filling",
    question: "Any filling you'd love? (e.g., raspberry compote, chocolate mousse)",
    acknowledgement: (value) => `Got it, we'll use ${value.trim()} for the filling.`,
    suggestions: ["Raspberry compote", "Chocolate mousse", "Salted caramel", "Strawberry preserve"],
  },
  {
    key: "frosting",
    question: "Preferred frosting or finish? (e.g., Swiss meringue buttercream)",
    acknowledgement: (value) => `${value.trim()} frosting will look and taste amazing.`,
    suggestions: ["Swiss meringue buttercream", "Cream cheese frosting", "Ganache drip", "Whipped mascarpone"],
  },
  {
    key: "dietaryNotes",
    question: "Any dietary needs or allergies we must honor?",
    acknowledgement: (value) =>
      value.toLowerCase() === "none"
        ? "Thanks for confirming there aren't any dietary flags."
        : `Thanks for noting the dietary details: ${value.trim()}.`,
    suggestions: ["None", "Gluten-free", "Nut-free", "Vegan"],
  },
  {
    key: "pickupDate",
    question: "What pickup date works best? (YYYY-MM-DD)",
    acknowledgement: (value) => `Pickup date set for ${value.trim()}.`,
    parser: parseDate,
    retry: "Let's use the format YYYY-MM-DD so I get it right.",
    suggestions: [getFormattedRelativeDate(3), getFormattedRelativeDate(7), getFormattedRelativeDate(14)],
  },
  {
    key: "pickupTime",
    question: "And what pickup time suits you? (e.g., 4:30 PM)",
    acknowledgement: (value) => `We'll have it ready for pickup at ${value.trim()}.`,
    suggestions: ["10:00 AM", "1:00 PM", "4:30 PM"],
  },
  {
    key: "customMessage",
    question: "Would you like any inscription or décor notes on the cake?",
    acknowledgement: (value) =>
      value.toLowerCase() === "no" || value.toLowerCase() === "none"
        ? "No inscription noted."
        : `We'll add this note: "${value.trim()}".`,
    suggestions: ["Happy Birthday Avery!", "Congratulations!", "No inscription"],
  },
  {
    key: "budget",
    question: "Do you have a target budget or range we should keep in mind?",
    acknowledgement: (value) => `Budget preference captured: ${value.trim()}.`,
    suggestions: ["Under $100", "$100-$150", "$150-$250", "Let's discuss"],
  },
  {
    key: "contactName",
    question: "Who should we keep on the order? (full name)",
    acknowledgement: (value) => `Thanks, ${value.trim()}!`,
    suggestions: ["Avery Thompson", "Jordan Lee", "Taylor Morgan"],
  },
  {
    key: "contactMethod",
    question: "What's the best email or phone number for the confirmation?",
    acknowledgement: (value) => `We'll reach out at ${value.trim()}.`,
    parser: parseContact,
    retry: "Could you share either an email (hello@example.com) or a phone number?",
    suggestions: ["avery@example.com", "555-123-4567"],
  },
];

export function createInitialSession(): {
  session: ReceptionistSession;
  welcome: string;
  question: string;
  suggestions: string[];
} {
  return {
    session: {
      status: "collecting",
      stepIndex: 0,
      lastPromptedField: STEP_FLOW[0]?.key,
      order: {},
    },
    welcome:
      "Hi! I'm Sprinkles, your SweetSprout bakery concierge. I’ll gather the details for your custom order so our bakers can take it from there.",
    question: STEP_FLOW[0]?.question ?? "",
    suggestions: STEP_FLOW[0]?.suggestions ?? [],
  };
}

type ProcessInput = {
  session: ReceptionistSession;
  message: string;
};

type ProcessResult = {
  session: ReceptionistSession;
  replies: string[];
  suggestions: string[];
};

export function handleUserMessage({ session, message }: ProcessInput): ProcessResult {
  const cleaned = message.trim();
  if (!cleaned) {
    return {
      session,
      replies: ["I didn't catch anything there. Could you share that again?"],
      suggestions: session.status === "collecting" ? gatherSuggestions(session) : [],
    };
  }

  const lower = cleaned.toLowerCase();

  if (lower === "start over" || lower === "restart") {
    const reset = createInitialSession();
    return {
      ...reset,
      replies: [
        "No problem, let's start fresh.",
        reset.welcome,
        STEP_FLOW[0]?.question ?? "",
      ].filter(Boolean),
    };
  }

  if (session.status === "awaiting_confirmation") {
    if (isAffirmative(lower)) {
      return {
        session: {
          ...session,
          status: "confirmed",
        },
        replies: [
          "Fantastic! I've queued this for our pastry team. You'll receive a confirmation at your contact info shortly.",
          "If you need anything else—menu ideas, delivery options, tweaks—just let me know.",
        ],
        suggestions: ["Share menu ideas", "Start over"],
      };
    }

    if (isNegative(lower)) {
      return {
        session: {
          ...session,
          status: "collecting",
          stepIndex: findFirstIncompleteField(session.order),
        },
        replies: [
          "Happy to adjust! Let me know what needs to change. You can say something like “update pickup time to 3pm”.",
        ],
        suggestions: gatherSuggestions(session),
      };
    }

    const updateResult = tryApplyFieldUpdate(session, cleaned);
    if (updateResult.updated) {
      const nextStepIndex = findFirstIncompleteField(updateResult.session.order);
      const nextSession: ReceptionistSession = {
        ...updateResult.session,
        stepIndex: nextStepIndex,
        status: nextStepIndex === STEP_FLOW.length ? "awaiting_confirmation" : "collecting",
      };
      if (nextSession.status === "awaiting_confirmation") {
        return {
          session: nextSession,
          replies: [
            updateResult.message,
            buildSummary(nextSession.order),
            "Does everything look correct now?",
          ],
          suggestions: ["Looks perfect", "Change something"],
        };
      }
      const step = STEP_FLOW[nextSession.stepIndex];
      return {
        session: {
          ...nextSession,
          lastPromptedField: step.key,
        },
        replies: [updateResult.message, step.question],
        suggestions: step.suggestions ?? [],
      };
    }

    return {
      session,
      replies: [
        "I can tweak the order—just let me know which detail to change (for example, “change flavor to pistachio”).",
      ],
      suggestions: ["Change flavor", "Change pickup date", "Confirm order"],
    };
  }

  if (session.status === "confirmed") {
    return {
      session,
      replies: [
        "You're all set! If there's anything else you need, feel free to ask or say “start over”.",
      ],
      suggestions: ["Start over"],
    };
  }

  const step = STEP_FLOW[session.stepIndex];
  if (!step) {
    return {
      session: { ...session, status: "awaiting_confirmation" },
      replies: [buildSummary(session.order), "Does everything look correct?"],
      suggestions: ["Looks perfect", "Change something"],
    };
  }

  const updateResult = tryApplyFieldUpdate(session, cleaned);
  if (updateResult.updated) {
    const nextIndex = findFirstIncompleteField(updateResult.session.order);
    const nextSession: ReceptionistSession = {
      ...updateResult.session,
      stepIndex: nextIndex,
      status: nextIndex === STEP_FLOW.length ? "awaiting_confirmation" : "collecting",
    };
    if (nextSession.status === "awaiting_confirmation") {
      return {
        session: nextSession,
        replies: [
          updateResult.message,
          buildSummary(nextSession.order),
          "Ready for me to lock this in?",
        ],
        suggestions: ["Looks great", "Change something"],
      };
    }
    const nextStep = STEP_FLOW[nextSession.stepIndex];
    return {
      session: {
        ...nextSession,
        lastPromptedField: nextStep.key,
      },
      replies: [updateResult.message, nextStep.question],
      suggestions: nextStep.suggestions ?? [],
    };
  }

  const parsedValue = step.parser ? step.parser(cleaned) : cleaned;
  if (!parsedValue) {
    return {
      session,
      replies: [step.retry ?? "Could you rephrase that for me?"],
      suggestions: step.suggestions ?? [],
    };
  }

  const updatedOrder = {
    ...session.order,
    [step.key]: parsedValue,
  };
  const nextIndex = findFirstIncompleteField(updatedOrder);
  if (nextIndex >= STEP_FLOW.length) {
    const summary = buildSummary(updatedOrder);
    return {
      session: {
        status: "awaiting_confirmation",
        stepIndex: nextIndex,
        lastPromptedField: step.key,
        order: updatedOrder,
      },
      replies: [
        step.acknowledgement(parsedValue),
        summary,
        "Does that all look right before I share it with the bakers?",
      ],
      suggestions: ["Looks perfect", "Change something"],
    };
  }

  const nextStep = STEP_FLOW[nextIndex];
  return {
    session: {
      status: "collecting",
      stepIndex: nextIndex,
      lastPromptedField: nextStep.key,
      order: updatedOrder,
    },
    replies: [
      step.acknowledgement(parsedValue),
      nextStep.question,
    ],
    suggestions: nextStep.suggestions ?? [],
  };
}

function gatherSuggestions(session: ReceptionistSession): string[] {
  const step = STEP_FLOW[session.stepIndex];
  if (!step) return [];
  return step.suggestions ?? [];
}

function findFirstIncompleteField(order: OrderDetails): number {
  const idx = STEP_FLOW.findIndex((step) => !order[step.key]?.trim());
  return idx === -1 ? STEP_FLOW.length : idx;
}

function buildSummary(order: OrderDetails): string {
  const lines: string[] = [];
  if (order.occasion) lines.push(`• Occasion: ${order.occasion}`);
  if (order.servings) lines.push(`• Servings: ${order.servings}`);
  if (order.dessertType) lines.push(`• Item: ${order.dessertType}`);
  if (order.flavor) lines.push(`• Flavor: ${order.flavor}`);
  if (order.filling) lines.push(`• Filling: ${order.filling}`);
  if (order.frosting) lines.push(`• Finish: ${order.frosting}`);
  if (order.dietaryNotes) lines.push(`• Dietary notes: ${order.dietaryNotes}`);
  if (order.pickupDate) lines.push(`• Pickup date: ${order.pickupDate}`);
  if (order.pickupTime) lines.push(`• Pickup time: ${order.pickupTime}`);
  if (order.customMessage) lines.push(`• Inscription: ${order.customMessage}`);
  if (order.budget) lines.push(`• Budget: ${order.budget}`);
  if (order.contactName) lines.push(`• Contact: ${order.contactName}`);
  if (order.contactMethod) lines.push(`• Confirmation via: ${order.contactMethod}`);

  if (!lines.length) {
    return "I don't have any details yet.";
  }
  return `Here's what I have:\n${lines.join("\n")}`;
}

export function getReadableSummary(order: OrderDetails): { label: string; value: string }[] {
  return ORDER_SUMMARY_FIELDS.filter(({ key }) => order[key]?.trim()).map(({ key, label }) => ({
    label,
    value: order[key] as string,
  }));
}

export const TOTAL_STEPS = STEP_FLOW.length;

export const ORDER_SUMMARY_FIELDS: { key: OrderFieldKey; label: string }[] = [
  { key: "occasion", label: "Occasion" },
  { key: "servings", label: "Servings" },
  { key: "dessertType", label: "Dessert" },
  { key: "flavor", label: "Flavor" },
  { key: "filling", label: "Filling" },
  { key: "frosting", label: "Finish" },
  { key: "dietaryNotes", label: "Dietary notes" },
  { key: "pickupDate", label: "Pickup date" },
  { key: "pickupTime", label: "Pickup time" },
  { key: "customMessage", label: "Inscription" },
  { key: "budget", label: "Budget" },
  { key: "contactName", label: "Contact" },
  { key: "contactMethod", label: "Confirmation via" },
];

export function getCompletionRatio(order: OrderDetails): number {
  const completed = STEP_FLOW.reduce((count, step) => (order[step.key]?.trim() ? count + 1 : count), 0);
  return completed / TOTAL_STEPS;
}

function parseServings(message: string): string | null {
  const match = message.match(/\d+/);
  return match ? match[0] : null;
}

function parseDate(message: string): string | null {
  const cleaned = message.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(cleaned)) {
    return cleaned;
  }
  const parsed = new Date(cleaned);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }
  return null;
}

function parseContact(message: string): string | null {
  const emailMatch = message.match(/[a-z0-9.\-_]+@[a-z0-9\-_]+\.[a-z.]+/i);
  if (emailMatch) {
    return emailMatch[0];
  }
  const phoneMatch = message.match(
    /(\+?\d{1,2}\s?)?(\(?\d{3}\)?[\s.-]?)?\d{3}[\s.-]?\d{4}/,
  );
  if (phoneMatch) {
    return phoneMatch[0];
  }
  return null;
}

function tryApplyFieldUpdate(session: ReceptionistSession, message: string): {
  updated: boolean;
  session: ReceptionistSession;
  message: string;
} {
  const lower = message.toLowerCase();
  const hasUpdateCue = /(update|change|edit|adjust|swap)/.test(lower);
  if (!hasUpdateCue) {
    return { updated: false, session, message: "" };
  }

  for (const step of STEP_FLOW) {
    const aliasList = FIELD_ALIASES[step.key] ?? [];
    if (aliasList.some((alias) => lower.includes(alias))) {
      const newValue = extractValueFromUpdate(message, aliasList);
      if (!newValue) {
        return {
          updated: false,
          session,
          message: `Got it—you want to adjust the ${aliasList[0]}. What should I change it to?`,
        };
      }
      const parsed = step.parser ? step.parser(newValue) : newValue.trim();
      if (!parsed) {
        return {
          updated: false,
          session,
          message: step.retry ?? `Could you share the new ${aliasList[0]} again?`,
        };
      }
      const nextOrder: OrderDetails = {
        ...session.order,
        [step.key]: parsed,
      };
      return {
        updated: true,
        session: {
          ...session,
          order: nextOrder,
          lastPromptedField: step.key,
        },
        message: `All right, ${aliasList[0]} updated to ${parsed}.`,
      };
    }
  }

  return { updated: false, session, message: "" };
}

const FIELD_ALIASES: Record<OrderFieldKey, string[]> = {
  occasion: ["occasion", "event"],
  servings: ["servings", "guests", "people", "portion"],
  dessertType: ["dessert", "cake", "order", "item"],
  flavor: ["flavor", "taste", "base"],
  filling: ["filling", "inside"],
  frosting: ["frosting", "icing", "finish"],
  dietaryNotes: ["dietary", "allergy", "restriction"],
  pickupDate: ["pickup date", "date"],
  pickupTime: ["pickup time", "time"],
  customMessage: ["message", "inscription", "note"],
  budget: ["budget", "price"],
  contactName: ["name", "contact name"],
  contactMethod: ["contact", "email", "phone"],
};

function extractValueFromUpdate(message: string, aliases: string[]): string | null {
  const lower = message.toLowerCase();
  for (const alias of aliases) {
    const index = lower.indexOf(alias);
    if (index === -1) continue;
    const afterAlias = message.slice(index + alias.length);
    const match = afterAlias.match(/(?:to|is|=|:)?\s*(.*)/i);
    if (match && match[1]) {
      return match[1].trim();
    }
  }
  const fallback = message.match(/to\s+(.+)/i);
  if (fallback && fallback[1]) {
    return fallback[1].trim();
  }
  return null;
}

function isAffirmative(message: string): boolean {
  return /^(yes|yep|yeah|sure|sounds good|looks great|confirm|lock it in)/i.test(message);
}

function isNegative(message: string): boolean {
  return /^(no|not yet|wait|hold|change|edit)/i.test(message);
}

function getFormattedRelativeDate(offsetDays: number): string {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  return date.toISOString().slice(0, 10);
}
