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
    const target = addDays(goal.date, -3);
    const earliest = addDays(topic.lastReview || topic.learned, 1);
    if (day <= target && earliest <= target && topic.due > target) return target;
    return topic.due;
}

// A manual move belongs to one pending review, never to the next rating cycle.
export const reviewKey = topic => JSON.stringify([topic.id, topic.learned, topic.lastReview || null, topic.due]);
export const reviewMove = (workspace, topic) =>
    (workspace.reviewMoves || []).find(m => m.key === reviewKey(topic)) || null;

export function prepItems(assessment) {
    if (!isExam(assessment)) return [];
    return [
        { stage: "study", label: "H−2 study", date: addDays(assessment.date, -2) },
        { stage: "review", label: "H−1 review", date: addDays(assessment.date, -1) }
    ].map(item => ({
        ...item, course: assessment.course,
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

export function courseLimit(workspace, day) {
    const limit = (workspace.dayLimits || []).find(item => item.date === day)?.limit;
    return Number.isInteger(limit) && limit >= 1 && limit <= 10 ? limit : COURSE_LIMIT;
}

export function completedCourses(workspace, day) {
    const topics = new Map(workspace.topics.map(t => [t.id, t]));
    const valid = new Set(workspace.courses.map(c => c.id));
    return new Set([
        ...(workspace.prepHistory || []).filter(h => h.date === day).map(h => h.course),
        ...(workspace.history || []).filter(h => h.date === day).map(h => h.course || topics.get(h.topic)?.course),
        ...(workspace.extraSessions || []).filter(s => s.date === day && s.completed).map(s => s.course)
    ].filter(id => valid.has(id)));
}

export function dayPlan(workspace, day = dateKey(), limit = courseLimit(workspace, day), excluded = new Set()) {
    const courses = new Map(workspace.courses.map(c => [c.id, c]));
    const doneKeys = new Set((workspace.prepHistory || []).map(h => h.key));
    const occupied = completedCourses(workspace, day);
    const reserve = course => {
        if (!occupied.has(course) && occupied.size >= limit) return false;
        occupied.add(course);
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
        const complete = group.every(item => doneKeys.has(item.key));
        const reserved = reserve(course);
        prep.push({ course, items: group, status: complete ? "completed" : reserved ? "reserved" : "conflict" });
    }

    const candidates = workspace.topics
        .filter(topic => courses.has(topic.course) && topic.learned && topic.due &&
            !excluded.has(topic.id) && !(topic.lastReview && topic.lastReview >= day) &&
            !reviewPaused(workspace, topic, day) && topic.learned < day)
        .map(topic => {
            const move = reviewMove(workspace, topic);
            return { topic, move, target: move?.date || idealBeforeExam(workspace, topic, day),
                goal: nextGoal(workspace, topic, day) };
        })
        .filter(item => item.target && item.target <= day)
        .sort((a, b) => (a.goal?.date || "9999-12-31").localeCompare(b.goal?.date || "9999-12-31") ||
            a.target.localeCompare(b.target) || a.topic.id.localeCompare(b.topic.id));

    const reviews = [], deferred = [];
    const take = item => (reserve(item.topic.course) ? reviews : deferred).push(item);
    candidates.filter(item => item.move).forEach(take);

    // Explicit extra sessions reserve capacity before unpinned regular reviews.
    const extras = (workspace.extraSessions || [])
        .filter(item => item.date === day && courses.has(item.course))
        .sort((a,b) => a.id.localeCompare(b.id))
        .map(item => ({ ...item, status: item.completed ? "completed" : reserve(item.course) ? "reserved" : "conflict" }));

    const automatic = candidates.filter(item => !item.move);
    automatic.filter(item => occupied.has(item.topic.course)).forEach(take);
    automatic.filter(item => !reviews.includes(item)).forEach(take);
    return { date: day, limit, prep, reviews, deferred, extras, courses: [...occupied] };
}

export function prepStatus(workspace, item, today = dateKey()) {
    if ((workspace.prepHistory || []).some(h => h.key === item.key)) return "completed";
    if (item.date < today) return "missed";
    const group = dayPlan(workspace, item.date).prep.find(group => group.course === item.course);
    return group?.status === "conflict" ? "conflict" : "reserved";
}
