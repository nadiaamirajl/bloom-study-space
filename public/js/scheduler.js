// Bloom | Topic-level spaced repetition.
// This is a simple, self-rated interval heuristic, not SM-2 or FSRS.
export const RATINGS = [
    { key: "again", label: "Again", mastery: 0,
      description: "I could not recall or solve it independently." },
    { key: "hard", label: "Hard", mastery: 1,
      description: "I needed hints or made significant mistakes." },
    { key: "good", label: "Good", mastery: 2,
      description: "I could explain or solve it independently." },
    { key: "easy", label: "Easy", mastery: 3,
      description: "I was confident and fluent without help." }
];

const MAX_INTERVAL = 365;

// Store calendar dates in local time, not UTC timestamp strings.
export function dateKey(date = new Date()) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
}

function parseDate(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        throw new Error("Enter a valid date.");
    }

    const [year, month, day] = value.split("-").map(Number);
    const date = new Date(year, month - 1, day, 12);
    if (dateKey(date) !== value) throw new Error("Enter a valid date.");
    return date;
}

export function addDays(value, days) {
    if (!Number.isInteger(days)) throw new Error("Invalid review interval.");
    const date = parseDate(value);
    date.setDate(date.getDate() + days);
    return dateKey(date);
}

export function formatStudyDate(value) {
    return parseDate(value).toLocaleDateString("en-GB", {
        day: "numeric", month: "short", year: "numeric"
    });
}

export function emptyStudyState() {
    return {
        learned: null,
        due: null,
        interval: 1,
        mastery: 0,
        reviews: 0,
        lastReview: null,
        lastRating: null
    };
}

// First learning is a separate action, not a review.
export function startLearning(topic, learnedDate, today = dateKey()) {
    parseDate(learnedDate);
    parseDate(today);

    if (topic.learned) throw new Error("This topic is already marked as learned.");
    if (learnedDate > today) throw new Error("Learning date cannot be in the future.");

    return {
        ...topic,
        ...emptyStudyState(),
        learned: learnedDate,
        due: addDays(learnedDate, 1)
    };
}

// Calculate an ideal interval from the PREVIOUS interval and the new rating.
export function gapFor(previousInterval, rating) {
    const interval = Math.max(1, Math.floor(Number(previousInterval) || 1));
    let gap;

    switch (rating) {
        case "again":
            gap = 1;
            break;
        case "hard":
            gap = Math.max(1, Math.round(interval * 1.25));
            break;
        case "good":
            gap = Math.max(2, Math.round(interval * 2));
            break;
        case "easy":
            gap = Math.max(3, Math.round(interval * 2.7));
            break;
        default:
            throw new Error("Select a valid review rating.");
    }

    return Math.min(MAX_INTERVAL, gap);
}

export function topicStatus(topic, today = dateKey()) {
    if (!topic.learned || !topic.due) return "unlearned";
    if (topic.lastReview === today) return "reviewed";
    if (topic.due < today) return "overdue";
    if (topic.due === today) return "due";
    return "upcoming";
}

export function reviewOptions(topic, reviewDate = dateKey()) {
    return RATINGS.map(rating => {
        const interval = gapFor(topic.interval, rating.key);

        return {
            ...rating,
            interval,
            due: addDays(reviewDate, interval)
        };
    });
}

// Review based on actual completion date. Early reviews require a validated
// assessment-aware plan. Extra practice and flexible calendar slots come later.
export function completeReview(topic, rating, reviewDate = dateKey(), { allowEarly = false } = {}) {
    parseDate(reviewDate);
    if (!topic.learned || !topic.due) {
        throw new Error("Mark this topic as learned first.");
    }
    if (topic.lastReview && reviewDate <= topic.lastReview) {
        throw new Error("This topic has already been reviewed on that day or later.");
    }
    if ((!allowEarly && reviewDate < topic.due) || reviewDate <= topic.learned) {
        throw new Error("The next spaced review is not due yet.");
    }

    const selected = RATINGS.find(item => item.key === rating);
    if (!selected) throw new Error("Select a review rating.");

    const interval = gapFor(topic.interval, rating);
    return {
        ...topic,
        interval,
        due: addDays(reviewDate, interval),
        mastery: selected.mastery,
        reviews: (Number(topic.reviews) || 0) + 1,
        lastReview: reviewDate,
        lastRating: rating
    };
}
