import { addDays, dateKey } from "./scheduler.js";

import { dayLimits, completedUsage, topicMinutes, extraMinutes, preparationMinutes, exceedsLimits } from "./study-capacity.js";
import { planExamPreparation, isMajorExam, prepDaysFor } from "./exam-preparation.js";
export const STRATEGIES = [
    { key: "spaced", label: "Spaced repetition" },
    { key: "exam-focused", label: "Exam-focused" },
    { key: "longterm", label: "Long-term learning" }
];
export const ASSESSMENT_TYPES = [
    { key: "quiz", label: "Quiz", prep: true },
    { key: "midterm", label: "Midterm exam", prep: true },
    { key: "final", label: "Final exam", prep: true },
    { key: "exam", label: "Other exam", prep: true },
    { key: "assignment", label: "Assignment deadline", prep: false },
    { key: "preclass", label: "Pre-class quiz", prep: false }
];

export const assessmentType = kind => ASSESSMENT_TYPES.find(type => type.key === kind);
export const isExam = assessment => Boolean(assessmentType(assessment.kind)?.prep);
export const mappedTopics = assessment => Array.isArray(assessment.topicIds) ? assessment.topicIds : [];
const includesTopic = (assessment, topic) =>
    assessment.course === topic.course && mappedTopics(assessment).includes(topic.id);

export function nextGoal(workspace, topic, day = dateKey()) {
    return (workspace.assessments || [])
        .filter(a => isExam(a) && a.date >= day && includesTopic(a, topic))
        .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))[0] || null;
}

export function reviewPaused(workspace, topic, day = dateKey()) {
    const strategy = workspace.courses.find(c => c.id === topic.course)?.strategy || "spaced";
    if (strategy === "exam-focused") return true;
    if (strategy === "longterm") return false;
    const exams = (workspace.assessments || []).filter(a => a.course === topic.course && isExam(a));
    const majorPassed = exams.some(a =>
        ["midterm", "final"].includes(a.kind) && a.date < day && includesTopic(a, topic)
    );
    const remainingGoal = exams.some(a =>
        a.date >= day && (includesTopic(a, topic) || !mappedTopics(a).length)
    );
    return majorPassed && !remainingGoal;
}

export function idealBeforeExam(workspace, topic, day = dateKey()) {
    if (!topic.learned || !topic.due) return null;
    const goal = nextGoal(workspace, topic, day);
    if (!goal) return topic.due;
    if (isMajorExam(goal) && (workspace.prepHistory || []).some(h =>
        h.stage==="distributed" && h.assessment===goal.id && h.course===topic.course &&
        h.date>=addDays(goal.date,-prepDaysFor(goal)) && h.date<=day && h.date<goal.date &&
        h.topicIds?.includes(topic.id))) return topic.due;
    const target = addDays(goal.date, -3);
    const latest = (workspace.history || []).filter(h => h.topic === topic.id && h.date <= day)
        .sort((a, b) => b.date.localeCompare(a.date))[0];
    const lastDate = topic.lastReview || latest?.date;
    const lastRating = topic.lastRating || latest?.rating;
    // A recent independent review already satisfies this extra pre-exam target.
    if (lastDate && ["good", "easy"].includes(lastRating) &&
        lastDate >= target && lastDate < goal.date) return topic.due;
    const earliest = addDays(lastDate && lastDate > topic.learned ? lastDate : topic.learned, 1);
    const adjusted = target < earliest ? earliest : target;
    // Keep an overdue H-3 target active; do not revert to the later SRS date.
    return adjusted < topic.due ? adjusted : topic.due;
}

// Calendar day difference, independent of the local timezone and DST.
const daysBetween = (later, earlier) =>
    Math.round((Date.parse(later + "T00:00:00Z") - Date.parse(earlier + "T00:00:00Z")) / 86400000);

// Bloom's assessment-aware priority heuristic. Scores decide the order of
// eligible reviews; they never change the ideal SRS interval or due date.
export function reviewPriority(workspace, topic, day = dateKey(), asOf = day) {
    const ideal = idealBeforeExam(workspace, topic, asOf);
    if (!ideal) return 0;
    const goal = nextGoal(workspace, topic, day);
    const until = goal ? daysBetween(goal.date, day) : 999;
    const overdue = Math.max(0, daysBetween(day, ideal)) * 8;
    const examUrgency = Math.max(0, 30 - until) +
        Math.max(0, 15 - until) * 4 + (until <= 2 ? 100 : 0);
    const mastery = Number.isFinite(topic.mastery)
        ? Math.max(0, Math.min(3, topic.mastery)) : 0;
    return overdue + examUrgency + (4 - mastery) * 3;
}

// A manual move belongs to one pending review, never to the next rating cycle.
export const reviewKey = topic => JSON.stringify([topic.id, topic.learned, topic.lastReview || null, topic.due]);
export const reviewMove = (workspace, topic) =>
    (workspace.reviewMoves || []).find(m => m.key === reviewKey(topic)) || null;

export function prepItems(assessment) {
    if (!isExam(assessment)) return [];
    return [
        { stage: "study", label: isMajorExam(assessment) ? "H−2 practice" : "H−2 study", date: addDays(assessment.date, -2) },
        { stage: "review", label: isMajorExam(assessment) ? "H−1 final review" : "H−1 review", date: addDays(assessment.date, -1) }
    ].map(item => ({
        ...item, minutes: preparationMinutes(item), course: assessment.course,
        assessmentId: assessment.id, assessmentName: assessment.name, examDate: assessment.date,
        mapped: mappedTopics(assessment).length > 0,
        key: JSON.stringify([assessment.id, item.stage, item.date, [...mappedTopics(assessment)].sort()])
    }));
}

export function scheduledPrepItems(workspace, assessment) {
    return prepItems(assessment).map(item => {
        const move = (workspace.prepMoves || []).find(m => m.key === item.key);
        return { ...item, idealDate: item.date, date: move?.date || item.date, moved: Boolean(move) };
    });
}

export function examPreparationSchedule(workspace, today = dateKey()) {
    const allocated = new Set();
    return planExamPreparation(workspace, today, date => {
        const plan = dayPlan(workspace, date, dayLimits(workspace, date), allocated, today, null, true);
        plan.reviews.forEach(r => allocated.add(r.topic.id));
        plan.deferred.filter(r => r.move).forEach(r => allocated.add(r.topic.id));
        return plan;
    }, assessment => scheduledPrepItems(workspace, assessment).find(p => p.stage === "review").date);
}

// One daily allocator is shared by Courses, Calendar, Assessments, and the future Dashboard.
// Completed work consumes capacity first; no schedule is allowed to erase it.
export function dayPlan(workspace, day = dateKey(), limits = dayLimits(workspace, day),
    excluded = new Set(), asOf = day, examSchedule = undefined, reservationsOnly = false) {
    const courses = new Map(workspace.courses.map(c => [c.id, c]));
    const doneKeys = new Set((workspace.prepHistory || []).map(h => h.key));
    const completed = completedUsage(workspace, day);
    const used = { blocks: completed.blocks, minutes: completed.minutes };
    const past = day < asOf;
    const reserve = (blocks, minutes) => {
        if (past || exceedsLimits({ blocks: used.blocks + blocks, minutes: used.minutes + minutes }, limits)) return false;
        used.blocks += blocks;
        used.minutes += minutes;
        return true;
    };

    const items = (workspace.assessments || []).flatMap(a => scheduledPrepItems(workspace, a))
        .filter(item => item.date === day && courses.has(item.course))
        .sort((a, b) => a.examDate.localeCompare(b.examDate) ||
            (courses.get(a.course).code || "").localeCompare(courses.get(b.course).code || "") ||
            a.course.localeCompare(b.course) || a.key.localeCompare(b.key));
    const groups = new Map();
    for (const item of items) {
        if (!groups.has(item.course)) groups.set(item.course, []);
        groups.get(item.course).push(item);
    }
    const prep = [];
    for (const [course, group] of groups) {
        const pending = group.filter(item => !doneKeys.has(item.key));
        const minutes = pending.reduce((sum, item) => sum + item.minutes, 0);
        // Same-course prep on the same date is one block; add each item's minutes.
        // If part of the group is already done, only its remaining minutes are reserved.
        const blocks = completed.prepCourses.has(course) ? 0 : 1;
        const status = !pending.length ? "completed" : past ? "missed" :
            reserve(blocks, minutes) ? "reserved" : "conflict";
        prep.push({ course, items: group, minutes: group.reduce((sum, item) => sum + item.minutes, 0),
            pendingMinutes: minutes, status });
    }

    // A required prep conflict must stay visible; ordinary work cannot take leftover space.
    const prepConflict = prep.some(g => g.status === "conflict");
    const available = (minutes) => !prepConflict && reserve(1, minutes);
    const extras = (workspace.extraSessions || [])
        .filter(item => item.date === day && courses.has(item.course))
        .sort((a, b) => a.id.localeCompare(b.id))
        .map(item => ({
            ...item, minutes: extraMinutes(item),
            status: item.completed ? "completed" : past ? "missed" :
                available(extraMinutes(item)) ? "reserved" : "conflict"
        }));

    const reviewedToday = new Set((workspace.history || []).filter(h => h.date === day).map(h => h.topic));
    const candidates = past ? [] : workspace.topics
        .filter(topic => courses.has(topic.course) && topic.learned && topic.due &&
            !excluded.has(topic.id) && !reviewedToday.has(topic.id) &&
            !(topic.lastReview && topic.lastReview >= day) &&
            !reviewPaused(workspace, topic, day) && topic.learned < day)
        .map(topic => {
            const move = reviewMove(workspace, topic);
            const ideal = idealBeforeExam(workspace, topic, asOf);
            return { topic, move, target: move?.date || ideal, ideal, minutes: topicMinutes(topic),
                goal: nextGoal(workspace, topic, day), priority: reviewPriority(workspace, topic, day, asOf) };
        })
        .filter(item => item.target && item.target <= day)
        .sort((a, b) => b.priority - a.priority ||
            a.ideal.localeCompare(b.ideal) || a.topic.id.localeCompare(b.topic.id));

    const reviews = [], deferred = [];
    const take = item => (available(item.minutes) ? reviews : deferred).push(item);
    // Explicit calendar reservations precede the automatic priority queue.
    candidates.filter(item => item.move).forEach(take);
    const distribution = past || reservationsOnly ? [] :
        (examSchedule === undefined ? examPreparationSchedule(workspace, asOf) : examSchedule)?.byDate.get(day) || [];
    const distributed = distribution.map(item => ({
        ...item, status: item.status === "reserved" && available(item.minutes) ? "reserved" : "conflict"
    }));
    const examTopicsToday = new Set([
        ...distributed.filter(item => item.status === "reserved").flatMap(item => item.topicIds),
        ...(workspace.prepHistory || []).filter(h=>h.stage==="distributed" && h.date===day).flatMap(h=>h.topicIds || [])
    ]);
    if (!reservationsOnly) {
        candidates.filter(item => !item.move && !examTopicsToday.has(item.topic.id)).forEach(take);
    }
    return {
        date: day, limits, prep, distributed, extras, reviews, deferred, used,
        completed: { blocks: completed.blocks, minutes: completed.minutes },
        pending: { blocks: used.blocks - completed.blocks, minutes: used.minutes - completed.minutes },
        overLimit: exceedsLimits(used, limits)
    };
}

export function prepStatus(workspace, item, today = dateKey()) {
    if ((workspace.prepHistory || []).some(h => h.key === item.key)) return "completed";
    if (item.date < today) return "missed";
    const group = dayPlan(workspace, item.date, dayLimits(workspace,item.date), new Set(), today, null, true).prep.find(group => group.course === item.course);
    return group?.status === "conflict" ? "conflict" : "reserved";
}
