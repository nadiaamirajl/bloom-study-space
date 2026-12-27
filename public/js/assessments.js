// Bloom | Assessment CRUD, explicit topic mapping, and preparation preview.
import {
    courseColor, readWorkspace, saveAssessment, deleteAssessment,
    setDeadlineCompleted, recordPreparation, recordExamPreparation
} from "./storage.js";
import { dateKey, formatStudyDate, addDays } from "./scheduler.js";
import {
    ASSESSMENT_TYPES, assessmentType, isExam, mappedTopics,
    scheduledPrepItems, prepStatus, examPreparationSchedule
} from "./assessment-planner.js";
import { forecastRange, PREVIEW_DAYS } from "./calendar-planner.js";
import { formatBudgetMinutes } from "./study-capacity.js";
import { isMajorExam, prepDaysFor, topicsPerBlockFor } from "./exam-preparation.js";

const view = document.getElementById("assessment-view");
const editor = document.getElementById("assessment-editor");
const form = document.getElementById("assessment-editor-form");
const fields = document.getElementById("assessment-fields");
const errorText = document.getElementById("assessment-error");
let editing = null;
let planDate = dateKey();

const escapeHTML = value => String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
})[char]);

const statusText = {
    reserved: "Reserved", completed: "Completed", missed: "Missed", conflict: "Capacity conflict"
};

function dayPanel(workspace, today) {
    const plan = forecastRange(workspace, planDate, planDate, today).get(planDate);
    const code = id => escapeHTML(workspace.courses.find(c => c.id === id)?.code || "");
    const regular = new Map();
    for (const item of plan.reviews) {
        const summary = regular.get(item.topic.course) || { count: 0, minutes: 0 };
        summary.count++;
        summary.minutes += item.minutes;
        regular.set(item.topic.course, summary);
    }
    const conflicts = plan.prep.filter(g => g.status === "conflict").length;

    return `
        <section class="panel stack">
            <div class="assessment-heading">
                <div>
                    <h2>Daily preparation plan</h2>
                    <p>${escapeHTML(planDate === today ? "Today's plan" : "Preview for selected date")}
                        · ${plan.used.blocks}/${plan.limits.blocks} blocks · ${formatBudgetMinutes(plan.used, plan.limits)}</p>
                </div>
                <div class="field plan-date-field">
                    <label for="plan-date">Plan date</label>
                    <input id="plan-date" type="date" value="${planDate}" max="${addDays(today, PREVIEW_DAYS)}">
                </div>
            </div>
            ${conflicts || plan.overLimit ? `
                <p class="plan-warning">
                    ${conflicts ? `${conflicts} required preparation block(s) conflict with the daily study budget. ` : ""}
                    Required dates remain visible. Existing completed work is not erased.
                </p>` : ""}
            <div class="stack assessment-plan-list">
                <h3>Required exam preparation</h3>
                ${plan.prep.length ? plan.prep.map(group => `
                    <div class="assessment-plan-row">
                        <strong>${code(group.course)}</strong>
                        <div>${group.items.map(item => {
                            const status = prepStatus(workspace, item, today);
                            return `<div class="prep-line">
                                <span>${item.moved ? (item.stage === "study" ? "Exam study (moved)" : "Exam review (moved)") : item.label} · ${escapeHTML(item.assessmentName)} · ${item.minutes} min
                                    ${!item.mapped ? " · scope missing" : ""}</span>
                                <span class="tag prep-status ${status}">${statusText[status]}</span>
                            </div>`;
                        }).join("")}</div>
                    </div>`
                ).join("") : "<p>No required exam preparation on this date.</p>"}
                ${plan.distributed.length ? `<h3>Distributed exam preparation</h3>
                    ${plan.distributed.map(item=>`<div class="assessment-plan-row">
                        <strong>${code(item.course)}</strong><div>
                            <div class="prep-line"><span>${escapeHTML(item.assessmentName)} · ${escapeHTML(item.topics.join(", "))} · ${item.minutes} min</span>
                                <span class="tag prep-status ${item.status}">${statusText[item.status]}</span></div>
                            ${planDate===today && item.status==="reserved" ? `<button class="btn small" type="button" data-action="complete-distributed" data-key="${escapeHTML(item.key)}">Mark done</button>` : ""}
                        </div></div>`).join("")}` : ""}
                <h3>Regular review allocation</h3>
                ${planDate < today ? "<p>Past regular reviews are recorded in study history.</p>"
                    : regular.size ? [...regular].map(([id, { count, minutes }]) => `
                        <div class="assessment-plan-row">
                            <strong>${code(id)}</strong>
                            <span>${count} topic${count === 1 ? "" : "s"} · ${minutes} min planned</span>
                        </div>`).join("") : "<p>No regular topics allocated for this date.</p>"}
                ${planDate >= today && plan.deferred.length ? `
                    <p class="plan-warning">${plan.deferred.length} regular review(s) waiting for study capacity:
                        ${[...new Set(plan.deferred.map(item => item.topic.course))].map(code).join(", ")}.
                        Their original review dates are unchanged.</p>` : ""}
                ${planDate >= today && regular.size ? '<div><a href="#courses" class="btn small">View courses</a></div>' : ""}
                ${plan.extras.length ? `<h3>Extra study sessions</h3>
                    ${plan.extras.map(s => `<div class="assessment-plan-row"><strong>${code(s.course)}</strong>
                        <span>${escapeHTML(s.title)} · ${s.minutes} min · ${s.completed ? "Completed" : planDate < today ? "Missed" : statusText[s.status]}</span></div>`).join("")}` : ""}
                <div><a href="#calendar" class="btn small">Manage schedule in calendar</a></div>
            </div>
            ${planDate > today ? '<p>Future preview uses current review progress; the plan will be recalculated after study sessions.</p>' : ""}
        </section>
    `;
}

function examPlanDetails(assessment, summary, workspace, today) {
    if (!summary) return "";
    if (!summary.totalTopics) return '<p class="plan-warning">Map tested topics to generate a distributed preparation plan.</p>';
    const missing = summary.unscheduled.length;
    const fixed = scheduledPrepItems(workspace,assessment);
    const fixedProblems = fixed.filter(p=>["conflict","missed"].includes(prepStatus(workspace,p,today))).length;
    const progress = Math.round(summary.covered / summary.totalTopics * 100);
    return `<section class="exam-plan-summary stack">
        <div class="assessment-heading">
            <div><h3>Preparation plan</h3>
                <p>Start ${formatStudyDate(summary.start)} · ${topicsPerBlockFor(assessment)} topics per session (max)</p></div>
            <span class="tag prep-status ${!summary.past && !summary.outsidePreview && (missing || fixedProblems) ? "conflict" : "reserved"}">${summary.past ? "Exam date reached" : summary.outsidePreview ? "Outside preview" : missing || fixedProblems ? "Needs attention" : "Plan fits"}</span>
        </div>
        <div class="exam-plan-progress"><strong>${summary.covered}/${summary.totalTopics} topics covered</strong>
            <progress value="${progress}" max="100" aria-label="Topics covered"></progress>
        </div>
        ${summary.outsidePreview ? "<p>Distributed sessions appear when the exam is within the one-year calendar preview.</p>" : summary.past ? "" : `
            <p>${summary.scheduled.length} of ${summary.needed} remaining topic-preparation sessions scheduled · H−2 / H−1 separately</p>
            ${missing || fixedProblems ? `<p class="plan-warning">${missing ? `${missing} topic-preparation session(s) still need a slot before final review. ` : ""}${fixedProblems ? `${fixedProblems} final preparation block(s) missed or in conflict. ` : ""}Start earlier, increase study capacity, or move sessions in Calendar.</p>` : ""}
            ${summary.scheduled.length ? `<details class="scope-details"><summary>See scheduled topic preparation</summary><ul>
                ${summary.scheduled.slice().sort((a,b)=>a.date.localeCompare(b.date)).map(item=>`<li>${formatStudyDate(item.date)} · ${escapeHTML(item.topics.join(", "))} · ${item.minutes} min</li>`).join("")}
            </ul></details>` : ""}
            ${missing ? `<details class="scope-details"><summary>Topics waiting for a slot</summary><ul>${summary.unscheduled.map(item=>`<li>${escapeHTML(item.topics.join(", "))}</li>`).join("")}</ul></details>` : ""}
            <a href="#calendar" class="topic-goal">Manage preparation in Calendar</a>`}
        <p>Covered means completed topic preparation or a recent Good/Easy review in the preparation period, not guaranteed mastery.</p>
    </section>`;
}

function assessmentCard(assessment, workspace, today, examSchedule) {
    const course = workspace.courses.find(c => c.id === assessment.course);
    const palette = courseColor(course?.colorKey);
    const type = assessmentType(assessment.kind);
    const scope = workspace.topics.filter(t => t.course === assessment.course &&
        mappedTopics(assessment).includes(t.id));
    const id = escapeHTML(assessment.id);
    const name = escapeHTML(assessment.name);
    const isDeadline = !isExam(assessment);

    return `
        <article class="panel stack assessment-card">
            <div class="assessment-heading">
                <div>
                    <span class="tag" style="background:${palette.pale}">${escapeHTML(course?.code)} · ${type.label}</span>
                    <h2>${name}</h2>
                    <p>${formatStudyDate(assessment.date)}${assessment.date < today ? " · past date" : ""}</p>
                </div>
                <div class="course-actions">
                    <button class="btn small" type="button" data-action="edit" data-id="${id}">Edit / map topics</button>
                    <button class="btn small danger" type="button" data-action="delete" data-id="${id}" aria-label="Delete ${name}">Delete</button>
                </div>
            </div>
            ${isDeadline
                ? `<div class="prep-line"><span class="tag prep-status ${assessment.completed ? "completed" : assessment.date < today ? "conflict" : "reserved"}">
                     ${assessment.completed ? "Completed" : assessment.date < today ? "Overdue" : assessment.date === today ? "Due today" : "Upcoming"}
                   </span><button class="btn small" type="button" data-action="toggle-deadline" data-id="${id}">
                     ${assessment.completed ? "Undo completion" : "Mark completed"}</button></div>`
                : `<div>
                    ${scope.length ? `<details class="scope-details">
                        <summary>${scope.length} mapped topic${scope.length === 1 ? "" : "s"} · ${scope.filter(t => [2,3].includes(t.mastery) && t.reviews > 0).length}/${scope.length} latest review Good or Easy</summary>
                        <ul>${scope.map(t => `<li>${escapeHTML(t.title)}</li>`).join("")}</ul>
                    </details>` : '<p class="plan-warning">Assessment scope not mapped yet. Select the tested topics before marking preparation complete.</p>'}
                    ${isMajorExam(assessment) ? examPlanDetails(assessment,examSchedule.summaries.get(assessment.id),workspace,today) : ""}
                    <div class="prep-items">
                        ${scheduledPrepItems(workspace, assessment).map(item => {
                            const status = prepStatus(workspace, item, today);
                            return `<div class="prep-line">
                                <div>
                                    <strong>${item.moved ? (item.stage === "study" ? "Exam study (moved)" : "Exam review (moved)") : item.label}</strong>
                                    <p>${formatStudyDate(item.date)} · ${item.minutes} min · ${item.stage === "study" ? "Practice and fill gaps" : "Recall and check understanding"}</p>
                                    ${item.moved ? `<p>Originally ${item.label} · ${formatStudyDate(item.idealDate)}</p>` : ""}
                                </div>
                                <span class="tag prep-status ${status}">${statusText[status]}</span>
                                ${item.date === today && status === "reserved" && item.mapped
                                    ? `<button class="btn small primary" type="button" data-action="complete-prep"
                                        data-id="${id}" data-stage="${item.stage}">Mark done</button>` : ""}
                            </div>`;
                        }).join("")}
                    </div>
                </div>`}
        </article>`;
}

export function renderAssessments(message = "") {
    try {
        const workspace = readWorkspace();
        const today = dateKey();
        const examSchedule = examPreparationSchedule(workspace,today);
        const assessments = [...workspace.assessments].sort((a,b) =>
            Number(a.date < today) - Number(b.date < today) || a.date.localeCompare(b.date));

        view.innerHTML = `
            <div class="course-toolbar">
                <p>${assessments.length} assessment / deadline${assessments.length === 1 ? "" : "s"}</p>
                ${workspace.courses.length ? '<button class="btn primary" type="button" data-action="add">+ Assessment</button>' : ""}
            </div>
            <p class="course-status" role="status">${escapeHTML(message)}</p>
            ${workspace.courses.length ? `
                ${dayPanel(workspace, today)}
                <div class="assessment-list stack">
                    ${assessments.length ? assessments.map(a => assessmentCard(a, workspace, today, examSchedule)).join("")
                        : '<section class="panel stack"><h2>Add your first assessment</h2><p>Choose a course, date and tested topics using the button above.</p></section>'}
                </div>`
                : '<section class="panel stack"><h2>Add a course first</h2><p>Assessments belong to a course.</p><div><a class="btn primary" href="#courses">Go to courses</a></div></section>'}
        `;
    } catch {
        view.innerHTML = '<section class="panel stack"><h2>Unable to read assessment data</h2><p>Your stored workspace has not been replaced.</p></section>';
    }
}

function renderScope(workspace, selected = []) {
    const course = form.elements.course.value;
    const kind = form.elements.kind.value;
    const available = workspace.topics.filter(t => t.course === course);
    const scope = document.getElementById("assessment-scope");
    const needsPrep = isExam({kind});
    scope.innerHTML = needsPrep ? `
        <legend>Tested topics</legend>
        <p>Select the actual exam scope. Leave blank if not confirmed yet.</p>
        ${available.length ? `
            <div class="button-row">
                <button type="button" class="btn small" data-scope="all">Select all</button>
                <button type="button" class="btn small" data-scope="none">Clear</button>
            </div>
            <div class="scope-options">
                ${available.map(t => `<label>
                    <input type="checkbox" name="topicIds" value="${escapeHTML(t.id)}"
                        ${selected.includes(t.id) ? "checked" : ""}>
                    <span>${escapeHTML(t.title)}</span>
                </label>`).join("")}
            </div>` : "<p>No topics in this course yet. Add them in Courses, then edit the assessment.</p>"}
        ` : '<legend>Deadline</legend><p>This is a deadline reminder, without automatic H−2/H−1 blocks.</p>';
}

function openEditor(assessment) {
    const workspace = readWorkspace();
    if (!workspace.courses.length) throw new Error("Add a course first.");
    editing = assessment?.id || null;
    document.getElementById("assessment-editor-title").textContent = assessment ? "Edit assessment" : "Add assessment";
    fields.innerHTML = `
        <div class="field"><label for="assessment-name">Assessment name</label>
            <input id="assessment-name" name="name" maxlength="100" required
                   placeholder="e.g. Midterm exam" value="${escapeHTML(assessment?.name)}">
        </div>
        <div class="field"><label for="assessment-course">Course</label>
            <select id="assessment-course" name="course" required>
                ${workspace.courses.map(c => `<option value="${escapeHTML(c.id)}" ${assessment?.course === c.id ? "selected" : ""}>${escapeHTML(c.code)} · ${escapeHTML(c.name)}</option>`).join("")}
            </select>
        </div>
        <div class="field"><label for="assessment-kind">Type</label>
            <select id="assessment-kind" name="kind">
                ${ASSESSMENT_TYPES.map(type => `<option value="${type.key}" ${assessment?.kind === type.key ? "selected" : ""}>${type.label}</option>`).join("")}
            </select>
        </div>
        <div class="field"><label for="assessment-date">Date</label>
            <input id="assessment-date" name="date" type="date" required value="${escapeHTML(assessment?.date || dateKey())}">
        </div>
        <div class="stack" id="major-exam-preferences" ${isMajorExam(assessment) ? "" : "hidden"}>
            <div class="field"><label for="prep-days">Start preparing (days before exam)</label>
                <input id="prep-days" name="prepDays" type="number" min="3" max="60" step="1" value="${prepDaysFor(assessment || {})}" required ${isMajorExam(assessment) ? "" : "disabled"}>
            </div>
            <div class="field"><label for="prep-topics">Topics per preparation session (maximum)</label>
                <select id="prep-topics" name="prepTopicsPerBlock" ${isMajorExam(assessment) ? "" : "disabled"}>${[1,2,3].map(n=>`<option value="${n}" ${topicsPerBlockFor(assessment || {})===n?"selected":""}>${n} topic${n===1?"":"s"}</option>`).join("")}</select>
            </div>
            <p>Bloom spreads mapped topics across available days and reserves H−2 practice and H−1 final review.</p>
        </div>
        <fieldset class="scope-fieldset stack" id="assessment-scope"></fieldset>
    `;
    renderScope(workspace, assessment?.topicIds || []);
    errorText.textContent = "";
    editor.showModal();
    form.querySelector("input").focus();
}

view.addEventListener("change", event => {
    if (event.target.id === "plan-date" && event.target.value) {
        planDate = event.target.value;
        renderAssessments();
        document.getElementById("plan-date")?.focus();
    }
});

view.addEventListener("click", event => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;
    try {
        const workspace = readWorkspace();
        const assessment = workspace.assessments.find(a => a.id === button.dataset.id);
        switch (button.dataset.action) {
            case "add": openEditor(); break;
            case "edit": if (assessment) openEditor(assessment); break;
            case "delete":
                if (assessment && confirm(`Delete "${assessment.name}" and its future preparation blocks?`)) {
                    deleteAssessment(assessment.id);
                    renderAssessments("Assessment deleted. Completed preparation history kept.");
                }
                break;
            case "toggle-deadline":
                if (assessment) {
                    setDeadlineCompleted(assessment.id, !assessment.completed);
                    renderAssessments("Deadline updated.");
                }
                break;
            case "complete-distributed":
                if (confirm("Confirm you studied all listed topics. New topics will be marked learned.")) {
                    recordExamPreparation(button.dataset.key);
                    renderAssessments("Topic preparation recorded. Your plan has been recalculated.");
                }
                break;
            case "complete-prep":
                if (assessment && confirm("Confirm that you completed the mapped preparation for today.")) {
                    recordPreparation(assessment.id, button.dataset.stage);
                    renderAssessments("Preparation recorded. Topic review intervals are unchanged.");
                }
                break;
        }
    } catch (error) {
        alert(error.message || "Unable to update assessment.");
    }
});

form.addEventListener("change", event => {
    if (event.target.name === "course" || event.target.name === "kind") {
        const selected = event.target.name === "kind" ? new FormData(form).getAll("topicIds") : [];
        renderScope(readWorkspace(), selected);
        const isMajor = isMajorExam({kind:form.elements.kind.value});
        document.getElementById("major-exam-preferences").hidden = !isMajor;
        document.getElementById("prep-days").disabled = !isMajor;
        document.getElementById("prep-topics").disabled = !isMajor;
    }
});

form.addEventListener("click", event => {
    const button = event.target.closest("button[data-scope]");
    if (!button) return;
    form.querySelectorAll('input[name="topicIds"]').forEach(input => {
        input.checked = button.dataset.scope === "all";
    });
});

form.addEventListener("submit", event => {
    event.preventDefault();
    const data = new FormData(form);
    try {
        saveAssessment({
            id: editing,
            course: data.get("course"),
            name: data.get("name"),
            kind: data.get("kind"),
            date: data.get("date"),
            topicIds: data.getAll("topicIds"),
            prepDays: Number(data.get("prepDays")),
            prepTopicsPerBlock: Number(data.get("prepTopicsPerBlock"))
        });
        editor.close();
        renderAssessments("Assessment saved. Preparation plan recalculated.");
    } catch (error) {
        errorText.textContent = error.message || "Could not save assessment.";
    }
});

document.getElementById("cancel-assessment").addEventListener("click", () => editor.close());
editor.addEventListener("close", () => { editing = null; });
