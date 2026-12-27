// Bloom | local workspace, CRUD operations and review persistence.
import { dateKey, addDays, emptyStudyState, startLearning, completeReview } from "./scheduler.js";
import { STRATEGIES, assessmentType, isExam, dayPlan, prepItems, scheduledPrepItems, reviewKey } from "./assessment-planner.js";
import { availableDate, assertReservation, moveReviewPlan, resetReviewPlan, movePrepPlan, setDayLimitsPlan, resetDayLimitsPlan } from "./calendar-planner.js";
import { defaultStudyLimits, dayLimits, topicMinutes, extraMinutes, reviewHistoryMinutes,
    prepHistoryMinutes, validateDuration, validateLimits, DEFAULT_REVIEW_MINUTES, DEFAULT_EXTRA_MINUTES } from "./study-capacity.js";
import { isMajorExam, prepDaysFor, topicsPerBlockFor, preparationSettings, examTaskDefinitions,
    pendingExamTasks } from "./exam-preparation.js";
const STORAGE_KEY = "bloom-study-space.workspace.v1";

export const COURSE_COLORS = [
    { key: "purple", label: "Purple", color: "#8B66CA", pale: "#eee7fa" },
    { key: "pink", label: "Pink", color: "#D16A91", pale: "#f8e4ed" },
    { key: "blue", label: "Blue", color: "#7296C1", pale: "#e6eef9" },
    { key: "green", label: "Green", color: "#5C9C7A", pale: "#e3f2e8" },
    { key: "gold", label: "Gold", color: "#C29751", pale: "#f8edd8" }
];

export function courseColor(key) {
    return COURSE_COLORS.find(color => color.key === key) || COURSE_COLORS[0];
}

// Do not replace an unreadable workspace with empty data.
export function readWorkspace() {
    const raw = localStorage.getItem(STORAGE_KEY);

    if (raw === null) {
        return { courses: [], topics: [], history: [], assessments: [], prepHistory: [],
            reviewMoves: [], prepMoves: [], extraSessions: [], dayLimits: [], studyLimits: defaultStudyLimits({}) };
    }

    const workspace = JSON.parse(raw);
    if (!workspace || !Array.isArray(workspace.courses) ||
        !Array.isArray(workspace.topics)) {
        throw new Error("The saved workspace could not be read.");
    }

    for (const key of ["history", "assessments", "prepHistory", "reviewMoves", "prepMoves", "extraSessions", "dayLimits"]) {
        if (workspace[key] != null && !Array.isArray(workspace[key])) {
            throw new Error("The saved workspace could not be read.");
        }
    }

    // Phase 4 topics did not have scheduling fields. Add defaults without
    // removing course names, topic titles, IDs or other saved information.
    return {
        ...workspace,
        courses: workspace.courses.map(course => ({strategy: "spaced", ...course})),
        topics: workspace.topics.map(topic => ({
            ...emptyStudyState(),
            ...topic,
            minutes: topicMinutes(topic)
        })),
        history: (workspace.history || []).map(h => ({ ...h, minutes: reviewHistoryMinutes(h) })),
        assessments: workspace.assessments || [],
        prepHistory: (workspace.prepHistory || []).map(h => ({ ...h, minutes: prepHistoryMinutes(h) })),
        reviewMoves: workspace.reviewMoves || [],
        prepMoves: workspace.prepMoves || [],
        extraSessions: (workspace.extraSessions || []).map(s => ({ ...s, minutes: extraMinutes(s) })),
        studyLimits: defaultStudyLimits(workspace),
        // Reinterpret legacy date-specific course-limit values as block counts.
        dayLimits: (workspace.dayLimits || []).map(d => ({ date: d.date, ...dayLimits(workspace, d.date) }))
    };
}

function writeWorkspace(workspace) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(workspace));
}

function requiredText(value, label, limit) {
    const text = String(value ?? "").trim();

    if (!text) throw new Error(label + " is required.");
    if (text.length > limit) throw new Error(label + " is too long.");

    return text;
}

export function saveCourse({ id, name, code, colorKey, strategy }) {
    const workspace = readWorkspace();
    name = requiredText(name, "Course name", 100);
    code = requiredText(code, "Course code", 16).toUpperCase();

    const existing = workspace.courses.find(course => course.id === id);
    if (id && !existing) throw new Error("Course not found.");

    const duplicate = workspace.courses.some(course =>
        course.id !== id && course.code.toUpperCase() === code
    );

    if (duplicate) throw new Error("This course code is already in use.");

    const palette = courseColor(colorKey);
    const course = {
        ...existing,
        id: existing ? existing.id : crypto.randomUUID(),
        name,
        code,
        colorKey: palette.key,
        strategy: STRATEGIES.some(option => option.key === strategy)
            ? strategy : existing?.strategy || "spaced",
        color: palette.color,
        pale: palette.pale
    };

    if (existing) {
        workspace.courses = workspace.courses.map(item =>
            item.id === id ? course : item
        );
    } else {
        workspace.courses.push(course);
    }

    writeWorkspace(workspace);
    return course;
}

export function deleteCourse(id) {
    const workspace = readWorkspace();

    const removedTopics = new Set(
        workspace.topics.filter(topic => topic.course === id).map(topic => topic.id)
    );

    workspace.courses = workspace.courses.filter(course => course.id !== id);
    workspace.topics = workspace.topics.filter(topic => topic.course !== id);
    workspace.history = workspace.history.filter(entry => !removedTopics.has(entry.topic));
    workspace.assessments = workspace.assessments.filter(a => a.course !== id);
    workspace.prepHistory = workspace.prepHistory.filter(h => h.course !== id);
    workspace.reviewMoves = workspace.reviewMoves.filter(m => !removedTopics.has(m.topic));
    workspace.prepMoves = workspace.prepMoves.filter(m => workspace.assessments.some(a => a.id === m.assessment));
    workspace.extraSessions = workspace.extraSessions.filter(s => s.course !== id);

    writeWorkspace(workspace);
}

export function saveTopic({ id, course, title, minutes }) {
    const workspace = readWorkspace();
    title = requiredText(title, "Topic name", 120);

    if (!workspace.courses.some(item => item.id === course)) {
        throw new Error("Select an existing course.");
    }

    const existing = workspace.topics.find(topic => topic.id === id);
    if (id && (!existing || existing.course !== course)) {
        throw new Error("Topic not found in this course.");
    }

    const duplicate = workspace.topics.some(topic =>
        topic.id !== id && topic.course === course &&
        topic.title.toLowerCase() === title.toLowerCase()
    );

    if (duplicate) throw new Error("This topic already exists in the course.");

    const topic = {
        ...emptyStudyState(),
        ...existing,
        id: existing ? existing.id : crypto.randomUUID(),
        course,
        title,
        minutes: validateDuration(minutes ?? existing?.minutes ?? DEFAULT_REVIEW_MINUTES)
    };

    if (existing) {
        workspace.topics = workspace.topics.map(item =>
            item.id === id ? topic : item
        );
    } else {
        workspace.topics.push(topic);
    }

    writeWorkspace(workspace);
    return topic;
}

export function deleteTopic(id) {
    const workspace = readWorkspace();
    workspace.topics = workspace.topics.filter(topic => topic.id !== id);
    workspace.history = workspace.history.filter(entry => entry.topic !== id);
    workspace.assessments = workspace.assessments.map(a => ({
        ...a,
        topicIds: (a.topicIds || []).filter(topicId => topicId !== id)
    }));
    workspace.reviewMoves = workspace.reviewMoves.filter(m => m.topic !== id);
    prunePrepMoves(workspace);
    writeWorkspace(workspace);
}

// Save first learning, independently of a review result.
export function markTopicLearned(id, learnedDate, today = dateKey()) {
    const workspace = readWorkspace();
    const topic = workspace.topics.find(item => item.id === id);

    if (!topic) throw new Error("Topic not found.");

    const updated = startLearning(topic, learnedDate, today);
    workspace.topics = workspace.topics.map(item => item.id === id ? updated : item);
    writeWorkspace(workspace);
    return updated;
}

// Store the updated schedule and its history together in the same workspace.
export function recordReview(id, rating, reviewDate = dateKey()) {
    const workspace = readWorkspace();
    const topic = workspace.topics.find(item => item.id === id);

    if (!topic) throw new Error("Topic not found.");
    if (workspace.history.some(entry => entry.topic === id && entry.date === reviewDate)) {
        throw new Error("This topic has already been reviewed today.");
    }

    const planned = dayPlan(workspace, reviewDate).reviews.find(item => item.topic.id === id);
    if (!planned) {
        throw new Error("This topic is not in the available review plan for this date.");
    }

    const updated = completeReview(topic, rating, reviewDate, {
        allowEarly: planned.target < topic.due
    });

    workspace.topics = workspace.topics.map(item => item.id === id ? updated : item);
    workspace.history.push({
        topic: id,
        course: topic.course,
        date: reviewDate,
        rating,
        intervalBefore: topic.interval,
        intervalAfter: updated.interval,
        dueBefore: topic.due,
        dueAfter: updated.due,
        minutes: topicMinutes(topic)
    });
    workspace.reviewMoves = workspace.reviewMoves.filter(m => m.key !== reviewKey(topic));

    writeWorkspace(workspace);
    return updated;
}

// Assessments are independent goals. A scope contains explicitly selected topic IDs.
export function saveAssessment({ id, course, name, kind, date, topicIds = [], prepDays, prepTopicsPerBlock }) {
    const workspace = readWorkspace();
    name = requiredText(name, "Assessment name", 100);
    if (!assessmentType(kind)) throw new Error("Select a valid assessment type.");
    addDays(date, 0); // also validates the calendar date
    if (!workspace.courses.some(c => c.id === course)) throw new Error("Select an existing course.");
    const existing = workspace.assessments.find(a => a.id === id);
    if (id && !existing) throw new Error("Assessment not found.");
    if (!Array.isArray(topicIds)) throw new Error("Invalid assessment scope.");

    const uniqueIds = [...new Set(topicIds)];
    if (uniqueIds.some(topicId => !workspace.topics.some(t => t.id === topicId && t.course === course))) {
        throw new Error("All selected topics must belong to the chosen course.");
    }

    const assessment = {
        ...existing,
        id: existing?.id || crypto.randomUUID(),
        course, name, kind, date,
        topicIds: uniqueIds,
        completed: existing && existing.kind === kind && existing.date === date &&
            existing.course === course ? Boolean(existing.completed) : false
    };
    if (isMajorExam(assessment)) {
        Object.assign(assessment, preparationSettings(prepDays ?? prepDaysFor(existing || {}),
            prepTopicsPerBlock ?? topicsPerBlockFor(existing || {})));
    } else {
        delete assessment.prepDays;
        delete assessment.prepTopicsPerBlock;
    }

    if (existing) {
        workspace.assessments = workspace.assessments.map(a => a.id === id ? assessment : a);
    } else workspace.assessments.push(assessment);

    if (existing && existing.course !== course) {
        workspace.prepMoves = workspace.prepMoves.filter(move => move.assessment !== id);
    }
    prunePrepMoves(workspace);
    writeWorkspace(workspace);
    return assessment;
}

function prunePrepMoves(workspace) {
    const keys = new Set(workspace.assessments.flatMap(a => [
        ...prepItems(a), ...examTaskDefinitions(workspace,a)
    ]).map(item => item.key));
    workspace.prepMoves = workspace.prepMoves.filter(move => keys.has(move.key));
}

// Keep past completed preparation history on assessment deletion. An already
// completed preparation must still count toward the daily study budget.
export function deleteAssessment(id) {
    const workspace = readWorkspace();
    workspace.assessments = workspace.assessments.filter(a => a.id !== id);
    prunePrepMoves(workspace);
    writeWorkspace(workspace);
}

export function setDeadlineCompleted(id, completed) {
    const workspace = readWorkspace();
    const assessment = workspace.assessments.find(a => a.id === id);
    if (!assessment || isExam(assessment)) throw new Error("Deadline not found.");
    assessment.completed = Boolean(completed);
    writeWorkspace(workspace);
}

export function recordPreparation(id, stage, day = dateKey()) {
    const workspace = readWorkspace();
    const assessment = workspace.assessments.find(a => a.id === id);
    if (!assessment || !isExam(assessment)) throw new Error("Exam not found.");
    const item = scheduledPrepItems(workspace, assessment).find(p => p.stage === stage && p.date === day);
    if (!item) throw new Error("This preparation is not scheduled today.");
    if (!item.mapped) throw new Error("Map the tested topics before completing preparation.");
    if (workspace.prepHistory.some(h => h.key === item.key)) throw new Error("Preparation already completed.");
    const group = dayPlan(workspace, day).prep.find(g => g.course === assessment.course);
    if (!group || group.status !== "reserved") throw new Error("This preparation conflicts with the daily study budget.");

    workspace.prepHistory.push({
        key: item.key, assessment: id, stage, course: assessment.course,
        date: day, assessmentName: assessment.name, topicIds: [...assessment.topicIds], minutes: item.minutes
    });
    writeWorkspace(workspace);
}

export function recordExamPreparation(key, day = dateKey()) {
    const workspace = readWorkspace();
    const item = dayPlan(workspace,day).distributed.find(p=>p.key===key && p.status==="reserved");
    if (!item) throw new Error("This preparation session is not available today.");
    workspace.prepHistory.push({
        key:item.key, assessment:item.assessmentId, stage:"distributed", course:item.course,
        date:day, assessmentName:item.assessmentName, topicIds:[...item.topicIds],
        topics:[...item.topics], minutes:item.minutes
    });
    workspace.topics = workspace.topics.map(t => item.topicIds.includes(t.id) && !t.learned
        ? startLearning(t,day,day) : t);
    workspace.prepMoves = workspace.prepMoves.filter(m=>m.key!==key);
    writeWorkspace(workspace);
    return item;
}

export function moveReview(key, date, today = dateKey()) {
    writeWorkspace(moveReviewPlan(readWorkspace(), key, date, today));
}

export function resetReview(key) {
    writeWorkspace(resetReviewPlan(readWorkspace(), key));
}

export function movePreparation(key, date, today = dateKey()) {
    writeWorkspace(movePrepPlan(readWorkspace(), key, date, today));
}

export function resetPreparation(key, today = dateKey()) {
    const workspace = readWorkspace();
    const item = workspace.assessments.flatMap(prepItems).find(p => p.key === key);
    if (!item && workspace.assessments.some(a=>isMajorExam(a) && pendingExamTasks(workspace,a,today).some(t=>t.key===key))) {
        workspace.prepMoves = workspace.prepMoves.filter(m=>m.key!==key);
        writeWorkspace(workspace);
        return;
    }
    if (!item) throw new Error("Preparation no longer exists.");
    writeWorkspace(movePrepPlan(workspace, key, item.date, today, true));
}

export function setDayLimit(date, blocks, minutes, today = dateKey()) {
    writeWorkspace(setDayLimitsPlan(readWorkspace(), date, blocks, minutes, today));
}

export function resetDayLimit(date, today = dateKey()) {
    writeWorkspace(resetDayLimitsPlan(readWorkspace(), date, today));
}

export function setDefaultLimits(blocks, minutes) {
    const workspace = readWorkspace();
    workspace.studyLimits = validateLimits(blocks, minutes);
    writeWorkspace(workspace);
}

export function saveExtraSession({id, course, title, date, minutes}, today = dateKey()) {
    const workspace = readWorkspace();
    title = requiredText(title, "Session name", 100);
    availableDate(date, today);
    if (!workspace.courses.some(c => c.id === course)) throw new Error("Select an existing course.");
    const existing = workspace.extraSessions.find(s => s.id === id);
    if (id && (!existing || existing.completed)) throw new Error("Completed or missing sessions cannot be edited.");
    const session = {id: existing?.id || crypto.randomUUID(), course, title, date,
        minutes: validateDuration(minutes ?? existing?.minutes ?? DEFAULT_EXTRA_MINUTES), completed:false};
    const next = { ...workspace, extraSessions:[...workspace.extraSessions.filter(s => s.id !== id), session] };
    // Editing a session to a different course can intentionally release its former reservation.
    assertReservation(workspace, next, date, "extra", session.id, today);
    writeWorkspace(next);
    return session;
}

export function deleteExtraSession(id) {
    const workspace = readWorkspace();
    const session = workspace.extraSessions.find(s => s.id === id);
    if (!session || session.completed) throw new Error("Completed or missing sessions cannot be deleted.");
    workspace.extraSessions = workspace.extraSessions.filter(s => s.id !== id);
    writeWorkspace(workspace);
}

export function recordExtraSession(id, day = dateKey()) {
    const workspace = readWorkspace();
    const session = workspace.extraSessions.find(s => s.id === id);
    if (!session || session.completed || session.date !== day) throw new Error("This extra session is not available today.");
    const allocation = dayPlan(workspace, day).extras.find(s => s.id === id);
    if (allocation?.status !== "reserved") throw new Error("This session conflicts with the daily study budget.");
    session.completed = true;
    writeWorkspace(workspace);
}
