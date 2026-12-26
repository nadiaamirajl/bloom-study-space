// Bloom | Pure assessment-aware planning. No DOM or localStorage calls.
import { addDays, dateKey } from "./scheduler.js";

export const COURSE_LIMIT = 2;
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

// Pausing is derived; the underlying ideal interval and review history survive.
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

    // Move the planning target (not the intrinsic SRS due date) to at most H−3
    // only before H−2/H−1. First learning / last review must precede the target.
    const target = addDays(goal.date, -3);
    const earliest = addDays(topic.lastReview || topic.learned, 1);
    if (day <= target && earliest <= target && topic.due > target) {
        return target;
    }
    return topic.due;
}

export function prepItems(assessment) {
    if (!isExam(assessment)) return [];
    return [
        { stage: "study", label: "H−2 study", date: addDays(assessment.date, -2) },
        { stage: "review", label: "H−1 review", date: addDays(assessment.date, -1) }
    ].map(item => ({
        ...item, course: assessment.course,
        assessmentId: assessment.id,
        assessmentName: assessment.name,
        examDate: assessment.date,
        mapped: mappedTopics(assessment).length > 0,
        // A changed date or scope produces new work, not stale completion.
        key: JSON.stringify([assessment.id, item.stage, item.date, [...mappedTopics(assessment)].sort()])
    }));
}

export function dayPlan(workspace, day = dateKey(), limit = COURSE_LIMIT) {
    const courses = new Map(workspace.courses.map(c => [c.id, c]));
    const topics = new Map(workspace.topics.map(t => [t.id, t]));
    const prepHistory = workspace.prepHistory || [];
    const history = workspace.history || [];
    const doneKeys = new Set(prepHistory.map(h => h.key));

    // Finished work remains counted even if an assessment is edited afterward.
    const occupied = new Set([
        ...prepHistory.filter(h => h.date === day).map(h => h.course),
        ...history.filter(h => h.date === day).map(h => h.course || topics.get(h.topic)?.course)
    ].filter(id => courses.has(id)));

    const items = (workspace.assessments || []).flatMap(prepItems)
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
        const complete = group.every(item => doneKeys.has(item.key));
        let reserved = occupied.has(course);
        if (!reserved && occupied.size < limit) {
            occupied.add(course);
            reserved = true;
        }
        prep.push({ course, items: group, status: complete ? "completed" : reserved ? "reserved" : "conflict" });
    }

    // Only after mandatory prep: choose eligible regular review topics.
    const candidates = workspace.topics
        .filter(topic => courses.has(topic.course) && topic.learned && topic.due &&
            !(topic.lastReview && topic.lastReview >= day) && !reviewPaused(workspace, topic, day))
        .map(topic => ({
            topic,
            target: idealBeforeExam(workspace, topic, day),
            goal: nextGoal(workspace, topic, day)
        }))
        .filter(item => item.target && item.target <= day)
        .sort((a, b) => (a.goal?.date || "9999-12-31").localeCompare(b.goal?.date || "9999-12-31") ||
            a.target.localeCompare(b.target) || a.topic.id.localeCompare(b.topic.id));

    const reviews = [];
    const deferred = [];
    // Prioritize filling already reserved courses; then earliest target/goal.
    const take = item => {
        if (occupied.has(item.topic.course) || occupied.size < limit) {
            occupied.add(item.topic.course);
            reviews.push(item);
        } else deferred.push(item);
    };
    candidates.filter(item => occupied.has(item.topic.course)).forEach(take);
    candidates.filter(item => !reviews.includes(item)).forEach(take);

    return { date: day, limit, prep, reviews, deferred, courses: [...occupied] };
}

export function prepStatus(workspace, item, today = dateKey()) {
    if ((workspace.prepHistory || []).some(h => h.key === item.key)) return "completed";
    if (item.date < today) return "missed";
    const group = dayPlan(workspace, item.date).prep.find(group => group.course === item.course);
    return group?.status === "conflict" ? "conflict" : "reserved";
}
