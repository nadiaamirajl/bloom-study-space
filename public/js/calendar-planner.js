import { addDays, dateKey } from "./scheduler.js";
import { dayPlan, reviewKey, reviewPaused, scheduledPrepItems, isExam, nextGoal, examPreparationSchedule } from "./assessment-planner.js";
import { isMajorExam, pendingExamTasks } from "./exam-preparation.js";
import { dayLimits, defaultStudyLimits, completedUsage, validateLimits, exceedsLimits,
    reviewHistoryMinutes, prepHistoryMinutes } from "./study-capacity.js";

export const PREVIEW_DAYS = 365;
export function weekStart(day) {
    addDays(day, 0);
    const weekday = new Date(day + "T12:00:00").getDay();
    return addDays(day, -((weekday + 6) % 7));
}

// Preview one pending review per topic; no imaginary ratings or future history.
export function forecastRange(workspace, start, end, today = dateKey()) {
    addDays(start, 0); addDays(end, 0); addDays(today, 0);
    if (start > end || end > addDays(today, PREVIEW_DAYS + 6) ||
        end > addDays(start, PREVIEW_DAYS + 6)) throw new Error("Choose a date within the calendar preview range.");
    const result = new Map(), allocated = new Set();
    const examSchedule = examPreparationSchedule(workspace, today);
    const first = start < today ? start : today;
    for (let day = first; day <= end; day = addDays(day, 1)) {
        const plan = dayPlan(workspace, day, dayLimits(workspace, day), allocated, today, examSchedule);
        if (day >= today) {
            plan.reviews.forEach(r => allocated.add(r.topic.id));
            // A selected-date conflict stays visible rather than duplicating the pinned review.
            plan.deferred.filter(r => r.move).forEach(r => allocated.add(r.topic.id));
        }
        if (day >= start) result.set(day, plan);
    }
    return result;
}

export function calendarDay(workspace, plan, today = dateKey()) {
    const date = plan.date;
    const events = [];
    const emit = item => events.push({ ...item, date });
    const done = new Set((workspace.prepHistory || []).map(h => h.key));
    for (const a of workspace.assessments || []) {
        if (a.date === date) emit({ type: "assessment", id: a.id, course: a.course,
            title: a.name, label: isExam(a) ? "Exam" : "Deadline",
            status: !isExam(a) && a.completed ? "completed" : "event" });
    }
    for (const group of plan.prep) for (const p of group.items) {
        emit({ type:"prep", id:p.key, course:p.course, title:p.assessmentName,
            label:p.moved ? (p.stage === "study" ? "Exam study" : "Exam review") : p.label,
            idealDate:p.idealDate, moved:p.moved, assessment:p.assessmentId, stage:p.stage, mapped:p.mapped, examDate:p.examDate, minutes:p.minutes,
            status:done.has(p.key) ? "completed" : date < today ? "missed" : group.status });
    }
    for (const item of plan.distributed || []) {
        emit({type:"prep", id:item.key, course:item.course, title:item.assessmentName,
            label:"Exam preparation", idealDate:item.idealDate, moved:item.moved,
            assessment:item.assessmentId, stage:"distributed", mapped:true, examDate:item.examDate,
            minutes:item.minutes, topics:item.topics, status:item.status});
    }
    const activeKeys = new Set(events.filter(e => e.type === "prep").map(e => e.id));
    for (const h of workspace.prepHistory || []) {
        if (h.date === date && !activeKeys.has(h.key)) emit({ type:"history", id:h.key, course:h.course,
            title:h.assessmentName || "Exam preparation", label:"Exam preparation", minutes:prepHistoryMinutes(h), status:"completed", topics:h.topics });
    }
    for (const h of workspace.history || []) {
        const topic = workspace.topics.find(t => t.id === h.topic);
        if (h.date === date && topic) emit({ type:"history", id:h.topic, course:topic.course,
            title:topic.title, label:"Review · " + h.rating, minutes:reviewHistoryMinutes(h), status:"completed" });
    }
    for (const s of plan.extras) emit({ type:"extra", id:s.id, course:s.course, title:s.title,
        label:"Extra study", minutes:s.minutes, status:s.completed ? "completed" : date < today ? "missed" : s.status });
    for (const r of plan.reviews) emit({ type:"review", id:reviewKey(r.topic), topic:r.topic.id, course:r.topic.course,
        title:r.topic.title, label:r.move ? "Manual review" : "Spaced review", status:"reserved",
        idealDate:r.topic.due, moved:Boolean(r.move), minutes:r.minutes });
    const manualConflicts = plan.deferred.filter(r => r.move && (r.move.date === date || date === today));
    for (const r of manualConflicts) emit({ type:"review", id:reviewKey(r.topic), topic:r.topic.id,
        course:r.topic.course, title:r.topic.title, label:"Manual review", status:"conflict",
        idealDate:r.topic.due, moved:true, minutes:r.minutes });
    return { ...plan, events, waiting:plan.deferred.length - manualConflicts.length };
}

export function availableDate(date, today) {
    addDays(date, 0);
    if (date < today || date > addDays(today, PREVIEW_DAYS)) throw new Error("Choose today or a future date within one year.");
}

function activePrep(workspace, key) {
    return (workspace.assessments || []).flatMap(a => scheduledPrepItems(workspace, a)).find(p => p.key === key);
}

// No explicit reservation may be silently displaced by a new manual reservation.
function reservedKeys(plan) {
    return new Set([
        ...plan.prep.filter(g => g.status !== "conflict").flatMap(g => g.items.map(p => "prep:" + p.key)),
        ...(plan.distributed || []).filter(p=>p.moved && p.status==="reserved").map(p=>"prep:"+p.key),
        ...plan.reviews.filter(r => r.move).map(r => "review:" + reviewKey(r.topic)),
        ...plan.extras.filter(s => s.status !== "conflict").map(s => "extra:" + s.id)
    ]);
}

export function assertReservation(before, after, date, type, key, today = dateKey()) {
    const oldKeys = reservedKeys(forecastRange(before, date, date, today).get(date));
    const newKeys = reservedKeys(forecastRange(after, date, date, today).get(date));
    if (!newKeys.has(type + ":" + key) || [...oldKeys].some(k => !newKeys.has(k))) {
        throw new Error("That day is full (study blocks or minutes), or required preparation conflicts. Choose another date or change the daily limit.");
    }
}

export function moveReviewPlan(workspace, key, date, today = dateKey()) {
    availableDate(date, today);
    const topic = workspace.topics.find(t => t.learned && t.due && reviewKey(t) === key);
    if (!topic || date <= (topic.lastReview || topic.learned)) throw new Error("Choose a date after first learning or the last review.");
    if (reviewPaused(workspace, topic, today) || reviewPaused(workspace, topic, date)) {
        throw new Error("Regular reviews are paused for this topic. Use an extra study session instead.");
    }
    const next = { ...workspace, reviewMoves:[...(workspace.reviewMoves || []).filter(m => m.topic !== topic.id),
        { key, topic:topic.id, date }] };
    assertReservation(workspace, next, date, "review", key, today);
    return next;
}

export function resetReviewPlan(workspace, key) {
    return { ...workspace, reviewMoves:(workspace.reviewMoves || []).filter(m => m.key !== key) };
}

export function movePrepPlan(workspace, key, date, today = dateKey(), reset = false) {
    availableDate(date, today);
    const item = activePrep(workspace, key);
    if (!item) {
        const assessment = workspace.assessments.find(a => isMajorExam(a) && pendingExamTasks(workspace,a,today).some(t=>t.key===key));
        if (!assessment) throw new Error("Completed or outdated preparation cannot move.");
        const task = pendingExamTasks(workspace, assessment, today).find(t=>t.key===key);
        const finalDate = scheduledPrepItems(workspace,assessment).find(p=>p.stage==="review").date;
        if (date < task.start || date >= finalDate || date > addDays(assessment.date,-2)) {
            throw new Error("Choose a date inside the preparation period, before final review and the exam.");
        }
        const moves = (workspace.prepMoves || []).filter(m=>m.key!==key);
        if (!reset) moves.push({key,assessment:assessment.id,date});
        const next = {...workspace,prepMoves:moves};
        if (!reset) assertReservation(workspace,next,date,"prep",key,today);
        return next;
    }
    if (!item || (workspace.prepHistory || []).some(h => h.key === key)) throw new Error("Completed or outdated preparation cannot move.");
    const assessment = workspace.assessments.find(a => a.id === item.assessmentId);
    const other = scheduledPrepItems(workspace, assessment).find(p => p.stage !== item.stage);
    // Study must precede the review, both before the exam.
    if (date >= assessment.date || (item.stage === "study" ? date >= other.date : date <= other.date)) {
        throw new Error("Study must be before exam review, and both must be before the exam. Move the earlier block first if needed.");
    }
    const moves = (workspace.prepMoves || []).filter(m => m.key !== key);
    if (!reset && date !== item.idealDate) moves.push({ key, assessment:item.assessmentId, date });
    const next = { ...workspace, prepMoves:moves };
    assertReservation(workspace, next, date, "prep", key, today);
    return next;
}

export function setDayLimitsPlan(workspace, date, blocks, minutes, today = dateKey()) {
    availableDate(date, today);
    const limits = validateLimits(blocks, minutes);
    const completed = completedUsage(workspace, date);
    if (exceedsLimits(completed, limits)) {
        throw new Error("Completed study blocks or minutes already exceed that limit.");
    }
    const dayLimits = (workspace.dayLimits || []).filter(d => d.date !== date);
    dayLimits.push({ date, ...limits });
    return { ...workspace, dayLimits };
}

export function resetDayLimitsPlan(workspace, date, today = dateKey()) {
    availableDate(date, today);
    const defaults = defaultStudyLimits(workspace);
    const completed = completedUsage(workspace, date);
    if (exceedsLimits(completed, defaults)) {
        throw new Error("Completed study already exceeds your default budget. Keep a larger limit for this day.");
    }
    return { ...workspace, dayLimits: (workspace.dayLimits || []).filter(d => d.date !== date) };
}

export function reviewMoveWarning(workspace, topic, date, today = dateKey()) {
    const exam = nextGoal(workspace, topic, today);
    return exam && date >= exam.date ? "This date is on or after the next mapped exam." : "";
}
