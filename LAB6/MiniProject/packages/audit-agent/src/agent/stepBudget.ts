export const MAX_STEPS = 15;

/** Steps left for one complete run. It is shared by every resumed segment, so an approval never resets it. */
export class StepBudget {
  #used = 0;

  get used(): number {
    return this.#used;
  }

  get remaining(): number {
    return MAX_STEPS - this.#used;
  }

  take(): void {
    if (this.remaining === 0) throw new Error(`The limit of ${MAX_STEPS} steps is used up.`);
    this.#used += 1;
  }
}
