// Bloom | Study capacity and duration defaults. These are planned estimates, not a timer.
export const DEFAULT_LIMITS = Object.freeze({ blocks: 2, minutes: null });
export const DEFAULT_TIME_BUDGET_MINUTES = 90;
export const DEFAULT_REVIEW_MINUTES = 25;
export const DEFAULT_EXTRA_MINUTES = 25;
export const PREP_MINUTES = Object.freeze({ study: 45, review: 30 });

const integerIn = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;
export const durationOr = (value, fallback) => integerIn(value, 5, 180) ? value : fallback;
export const topicMinutes = topic => durationOr(topic?.minutes, DEFAULT_REVIEW_MINUTES);
export const extraMinutes = session => durationOr(session?.minutes, DEFAULT_EXTRA_MINUTES);
export const preparationMinutes = item => PREP_MINUTES[item?.stage] ?? PREP_MINUTES.review;

export function validateDuration(value) {
    if (!integerIn(value, 5, 180)) throw new Error("Choose a duration between 5 and 180 minutes.");
    return value;
}

export function validateLimits(blocks, minutes) {
    if (!integerIn(blocks, 1, 10)) throw new Error("Choose between 1 and 10 study blocks.");
    if (minutes !== null && !integerIn(minutes, 5, 600)) throw new Error("Choose a daily time budget between 5 and 600 minutes.");
    return { blocks, minutes };
}

export function defaultStudyLimits(workspace) {
    const saved = workspace.studyLimits || {};
    return {
        blocks: integerIn(saved.blocks, 1, 10) ? saved.blocks : DEFAULT_LIMITS.blocks,
        minutes: integerIn(saved.minutes, 5, 600) ? saved.minutes : DEFAULT_LIMITS.minutes
    };
}

export function dayLimits(workspace, day) {
    const defaults = defaultStudyLimits(workspace);
    const override = (workspace.dayLimits || []).find(item => item.date === day);
    if (!override) return defaults;
    const blocks = override.blocks ?? override.limit; // Phase 7 course limit becomes a block override.
    return {
        blocks: integerIn(blocks, 1, 10) ? blocks : defaults.blocks,
        minutes: override.minutes === null || integerIn(override.minutes, 5, 600)
            ? override.minutes : defaults.minutes
    };
}

export function exceedsLimits(usage, limits) {
    return usage.blocks > limits.blocks ||
        (limits.minutes !== null && usage.minutes > limits.minutes);
}

export function formatBudgetMinutes(usage, limits) {
    return limits.minutes === null
        ? usage.minutes + " min planned"
        : usage.minutes + "/" + limits.minutes + " min";
}

// History stores duration snapshots. Old records without minutes use fixed estimates,
// not a topic's currently edited duration. Same-course exam prep on one day is grouped.
export const reviewHistoryMinutes = entry => durationOr(entry.minutes, DEFAULT_REVIEW_MINUTES);
export const prepHistoryMinutes = entry => durationOr(entry.minutes, preparationMinutes(entry));

export function completedUsage(workspace, day) {
    const reviews = (workspace.history || []).filter(h => h.date === day);
    const prep = (workspace.prepHistory || []).filter(h => h.date === day);
    const extras = (workspace.extraSessions || []).filter(x => x.date === day && x.completed);
    const prepCourses = new Set(prep.filter(h => h.stage !== "distributed").map(h => h.course));
    const distributed = prep.filter(h => h.stage === "distributed");
    return {
        blocks: reviews.length + prepCourses.size + distributed.length + extras.length,
        minutes: reviews.reduce((sum, h) => sum + reviewHistoryMinutes(h), 0) +
            prep.reduce((sum, h) => sum + prepHistoryMinutes(h), 0) +
            extras.reduce((sum, x) => sum + extraMinutes(x), 0),
        prepCourses
    };
}
