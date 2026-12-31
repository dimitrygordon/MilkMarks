/*
  Payment provider interface.

  Swap mockProvider for a Stripe or Square adapter later. Keep the same
  method names so checkout and the POS do not need to change.

  Required methods:
    createPaymentIntent({ amount, currency, method, metadata })
    capture(intentId)
    refund(intentId, amount)
*/

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function makeId() {
  return "demo_pi_" + Date.now().toString(36);
}

export const mockProvider = {
  id: "mock",
  label: "Demo mode, no real charge",

  async createPaymentIntent({ amount, currency, method, metadata }) {
    await wait(700);
    const decline =
      metadata &&
      (metadata.simulateDecline === true ||
        String(metadata.cardLast4 || "") === "0000");
    if (decline) {
      return {
        id: makeId(),
        status: "declined",
        demo: true,
        amount,
        currency: currency || "usd",
        method: method || "card",
        message: "Demo decline. No real charge was attempted.",
      };
    }
    return {
      id: makeId(),
      status: "requires_capture",
      demo: true,
      amount,
      currency: currency || "usd",
      method: method || "card",
      message: "Demo mode, no real charge.",
    };
  },

  async capture(intentId) {
    await wait(350);
    return {
      id: intentId,
      status: "succeeded",
      demo: true,
      message: "Demo mode, no real charge.",
    };
  },

  async refund(intentId, amount) {
    await wait(350);
    return {
      id: intentId,
      status: "refunded",
      demo: true,
      amount,
      message: "Demo refund. No real money moved.",
    };
  },
};

/* Future plug-in shape:
export const stripeProvider = {
  id: "stripe",
  label: "Stripe",
  async createPaymentIntent(payload) { ... call your server ... },
  async capture(intentId) { ... },
  async refund(intentId, amount) { ... },
};
*/

export function getPaymentProvider() {
  return mockProvider;
}
