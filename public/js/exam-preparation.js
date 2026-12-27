import { addDays } from "./scheduler.js";
import { topicMinutes, exceedsLimits } from "./study-capacity.js";

export const MAJOR_EXAM_PREP_DAYS = 14;
export const DEFAULT_TOPICS_PER_BLOCK = 2;
export const isMajorExam = a => a?.kind === "midterm" || a?.kind === "final";
export const prepDaysFor = a => Number.isInteger(a.prepDays) && a.prepDays >= 3 && a.prepDays <= 60
    ? a.prepDays : MAJOR_EXAM_PREP_DAYS;
export const topicsPerBlockFor = a => Number.isInteger(a.prepTopicsPerBlock) && a.prepTopicsPerBlock >= 1 && a.prepTopicsPerBlock <= 3
    ? a.prepTopicsPerBlock : DEFAULT_TOPICS_PER_BLOCK;
export const daysBetween = (end, start) => Math.round((Date.parse(end + "T00:00:00Z") - Date.parse(start + "T00:00:00Z")) / 86400000);

export function preparationSettings(days, topicsPerBlock) {
    if (!Number.isInteger(days) || days < 3 || days > 60) throw new Error("Choose a preparation period between 3 and 60 days.");
    if (!Number.isInteger(topicsPerBlock) || topicsPerBlock < 1 || topicsPerBlock > 3) throw new Error("Choose 1 to 3 topics per preparation block.");
    return { prepDays: days, prepTopicsPerBlock: topicsPerBlock };
}

export function examTopics(workspace, assessment) {
    const ids = new Set(assessment.topicIds || []);
    return workspace.topics.filter(t => t.course === assessment.course && ids.has(t.id));
}

// Group the mapped scope before subtracting covered topics so moves stay tied to stable groups.
export function examTaskDefinitions(workspace, assessment) {
    if (!isMajorExam(assessment)) return [];
    const groups = [];
    let group = [];
    let minutes = 0;
    for (const topic of examTopics(workspace, assessment)) {
        const duration = topicMinutes(topic);
        if (group.length && (group.length >= topicsPerBlockFor(assessment) || minutes + duration > 180)) {
            groups.push(group);
            group = [];
            minutes = 0;
        }
        group.push(topic);
        minutes += duration;
    }
    if (group.length) groups.push(group);
    return groups.map(topics => ({
        key: JSON.stringify([assessment.id, "distributed", assessment.date, topics.map(t => t.id).sort()]),
        assessmentId: assessment.id, course: assessment.course, examDate: assessment.date,
        assessmentName: assessment.name, stage: "distributed", label: "Exam preparation",
        topicIds: topics.map(t => t.id), start: addDays(assessment.date, -prepDaysFor(assessment))
    }));
}

export function coveredExamTopics(workspace, assessment, today) {
    const start = addDays(assessment.date, -prepDaysFor(assessment));
    const covered = new Set();
    for (const topic of examTopics(workspace, assessment)) {
        const prepDone = (workspace.prepHistory || []).some(h => h.stage === "distributed" &&
            h.assessment === assessment.id && h.course === assessment.course &&
            h.date >= start && h.date < assessment.date && h.date <= today && h.topicIds?.includes(topic.id));
        const latest = (workspace.history || []).filter(h => h.topic === topic.id && h.date <= today)
            .sort((a,b) => b.date.localeCompare(a.date))[0];
        const rating = topic.lastRating && topic.lastReview && topic.lastReview <= today && (!latest || topic.lastReview >= latest.date)
            ? {date:topic.lastReview,rating:topic.lastRating} : latest;
        const recentReview = rating && rating.date >= start && rating.date < assessment.date &&
            ["good", "easy"].includes(rating.rating);
        if (prepDone || recentReview) covered.add(topic.id);
    }
    return covered;
}

export function pendingExamTasks(workspace, assessment, today) {
    const covered = coveredExamTopics(workspace, assessment, today);
    const topics = new Map(examTopics(workspace, assessment).map(t => [t.id,t]));
    return examTaskDefinitions(workspace, assessment).map(def => {
        const remaining = def.topicIds.filter(id => !covered.has(id)).map(id => topics.get(id));
        return { ...def, topicIds: remaining.map(t => t.id), topics: remaining.map(t => t.title),
            minutes: remaining.reduce((sum,t) => sum + topicMinutes(t), 0),
            weakness: remaining.reduce((sum,t) => sum + (!t.learned ? 5 : 3 - (t.mastery || 0)), 0),
            hasUnlearned: remaining.some(t => !t.learned), mapped: true };
    }).filter(task => task.topicIds.length);
}

// Allocate one shared pool across assessments; fixed reservations are supplied by the daily allocator.
export function planExamPreparation(workspace, today, baseline, finalReviewDate) {
    const byDate = new Map(), summaries = new Map(), jobs = [], slots = new Map();
    const previewEnd = addDays(today, 365);
    for (const assessment of workspace.assessments || []) {
        if (!isMajorExam(assessment)) continue;
        const start = addDays(assessment.date, -prepDaysFor(assessment));
        const deadline = [addDays(assessment.date,-2), addDays(finalReviewDate(assessment),-1)].sort()[0];
        const covered = coveredExamTopics(workspace, assessment, today);
        const totalTopics = examTopics(workspace, assessment).length;
        const tasks = pendingExamTasks(workspace, assessment, today);
        const summary = { start, deadline, totalTopics, covered: covered.size, needed: tasks.length,
            scheduled: [], unscheduled: [], outsidePreview: assessment.date > previewEnd,
            past: assessment.date <= today };
        summaries.set(assessment.id, summary);
        if (summary.past || summary.outsidePreview) continue;
        const first = start > today ? start : today;
        const preferredEnd = [deadline, addDays(assessment.date,-3)].sort()[0];
        const span = Math.max(0, daysBetween(preferredEnd, first));
        tasks.sort((a,b) => b.weakness - a.weakness || a.key.localeCompare(b.key));
        tasks.forEach((task,i) => {
            const preferred = addDays(first, tasks.length > 1 ? Math.floor(i * span / (tasks.length - 1)) : 0);
            const move = (workspace.prepMoves || []).find(m => m.key === task.key);
            jobs.push({ ...task, first, deadline, preferred, move, summary });
        });
    }
    if (!jobs.length) return { byDate, summaries };

    const end = jobs.map(j=>j.deadline).sort().at(-1);
    const pinEnd = jobs.filter(j=>j.move && j.move.date<=previewEnd).map(j=>j.move.date).sort().at(-1);
    const last = pinEnd && pinEnd > end ? pinEnd : end;
    for (let date=today; date<=last; date=addDays(date,1)) {
        const p = baseline(date);
        slots.set(date, {
            used: {...p.used}, limits:p.limits,
            blocked:p.prep.some(g=>g.status==="conflict"),
            pinnedTopics:new Set(p.reviews.filter(r=>r.move).map(r=>r.topic.id)),
            examTopics:new Set()
        });
    }

    function reserve(job, date) {
        const slot = slots.get(date);
        if (!slot || slot.blocked || date < job.first || date > job.deadline ||
            job.topicIds.some(id => slot.pinnedTopics.has(id) || slot.examTopics.has(id)) ||
            exceedsLimits({blocks:slot.used.blocks+1,minutes:slot.used.minutes+job.minutes},slot.limits)) return false;
        slot.used.blocks++;
        slot.used.minutes += job.minutes;
        job.topicIds.forEach(id => slot.examTopics.add(id));
        return true;
    }
    function emit(job, date, status) {
        const {summary,move,first,deadline,preferred,...task} = job;
        const entry = {...task, date, deadline, idealDate:preferred, moved:Boolean(move), status};
        if (!byDate.has(date)) byDate.set(date, []);
        byDate.get(date).push(entry);
        (status === "reserved" ? summary.scheduled : summary.unscheduled).push(entry);
    }
    const order = (a,b) => a.deadline.localeCompare(b.deadline) ||
        a.preferred.localeCompare(b.preferred) || b.weakness-a.weakness || a.key.localeCompare(b.key);
    // Explicit user dates precede automatic assignments; invalid pins remain visible.
    for (const job of jobs.filter(j=>j.move).sort(order)) {
        const date = job.move.date < today ? today : job.move.date;
        if (reserve(job,date)) emit(job,date,"reserved");
        else emit(job,date,"conflict");
    }
    for (const job of jobs.filter(j=>!j.move).sort(order)) {
        const dates=[];
        for(let date=job.first;date<=job.deadline;date=addDays(date,1)) dates.push(date);
        dates.sort((a,b)=>Math.abs(daysBetween(a,job.preferred))-Math.abs(daysBetween(b,job.preferred)) || a.localeCompare(b));
        const date=dates.find(d=>reserve(job,d));
        if (date) emit(job,date,"reserved");
        else job.summary.unscheduled.push({...job,summary:undefined});
    }
    return { byDate, summaries };
}
