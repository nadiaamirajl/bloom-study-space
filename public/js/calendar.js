import {
    courseColor, readWorkspace, moveReview, resetReview, movePreparation, resetPreparation,
    saveExtraSession, deleteExtraSession, recordExtraSession, recordReview, recordPreparation, recordExamPreparation, setDayLimit, resetDayLimit, setDefaultLimits
} from "./storage.js";
import { dateKey, addDays, formatStudyDate, reviewOptions } from "./scheduler.js";
import { weekStart, forecastRange, calendarDay, PREVIEW_DAYS, reviewMoveWarning } from "./calendar-planner.js";
import { dayLimits, defaultStudyLimits, DEFAULT_EXTRA_MINUTES, DEFAULT_TIME_BUDGET_MINUTES,
    formatBudgetMinutes } from "./study-capacity.js";

const view = document.getElementById("calendar-view");
const editor = document.getElementById("calendar-editor");
const form = document.getElementById("calendar-editor-form");
const fields = document.getElementById("calendar-fields");
const errorText = document.getElementById("calendar-error");
const heading = document.getElementById("calendar-editor-title");
const submit = document.getElementById("calendar-submit");
let start = weekStart(dateKey());
let selected, dragId;
let events = new Map();

const escapeHTML = value => String(value ?? "").replace(/[&<>"']/g, char => ({
    "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
})[char]);
const weekday = date => new Date(date + "T12:00:00").toLocaleDateString("en-GB", {weekday:"short"});
const shortDate = date => new Date(date + "T12:00:00").toLocaleDateString("en-GB", {day:"numeric", month:"short"});
const statusLabel = { reserved:"", completed:"Done", conflict:"Capacity conflict", missed:"Missed", event:"" };
const todayMax = () => addDays(dateKey(), PREVIEW_DAYS);
const canMove = event => Boolean(event) && ["review","prep","extra"].includes(event.type) && event.status !== "completed" &&
    (event.type !== "prep" || event.examDate > dateKey());

function card(event, index, workspace) {
    const course = workspace.courses.find(c => c.id === event.course);
    const palette = courseColor(course?.colorKey);
    const id = String(index);
    events.set(id, event);
    const classes = "calendar-event " + event.status + (event.type === "assessment" ? " assessment-event" : "");
    const contents = `<span class="calendar-event-meta"><span>${escapeHTML(course?.code || "")}</span>
        <span>${escapeHTML(event.label)}${event.minutes ? ` · ${event.minutes} min` : ""}</span></span>
        <strong>${escapeHTML(event.title)}</strong>
        ${event.topics?.length ? `<span class="calendar-event-note">${escapeHTML(event.topics.join(" · "))}</span>` : ""}
        ${statusLabel[event.status] ? `<span class="calendar-event-status">${statusLabel[event.status]}</span>` : ""}
        ${event.type === "prep" && !event.mapped && event.status !== "completed" ? '<span class="calendar-event-status">Map topics first</span>' : ""}
        ${event.moved ? `<span class="calendar-event-note">Original: ${shortDate(event.idealDate)}</span>` : ""}`;
    const style = `style="--event-pale:${palette.pale};--event-color:${palette.color}"`;
    if (event.type === "assessment") return `<a class="${classes}" ${style} href="#assessments" aria-label="Manage ${escapeHTML(event.title)} in Assessments">${contents}</a>`;
    if (!canMove(event)) return `<div class="${classes}" ${style}>${contents}</div>`;
    return `<button class="${classes}" ${style} type="button" draggable="true" data-event="${id}"
        aria-label="${escapeHTML(event.title)}, ${escapeHTML(event.label)}, ${shortDate(event.date)}. Open session or move date.">
        ${contents}<span class="calendar-event-hint">Open / move</span></button>`;
}

export function renderCalendar(message = "") {
    const today = dateKey();
    if (start > todayMax()) start = weekStart(today);
    try {
        const workspace = readWorkspace();
        events = new Map();
        if (!workspace.courses.length) {
            view.innerHTML = '<section class="panel stack"><h2>Add your first course</h2><p>Your study schedule will appear here.</p><div><a class="btn primary" href="#courses">Go to courses</a></div></section>';
            return;
        }
        const end = addDays(start, 6);
        const plans = forecastRange(workspace, start, end, today);
        let index = 0;
        const days = [...plans.values()].map(p => calendarDay(workspace, p, today));
        view.innerHTML = `
            <div class="calendar-toolbar">
                <div class="calendar-range">
                    <button class="btn calendar-nav" type="button" data-nav="prev" aria-label="Previous week">‹</button>
                    <div><h2>${shortDate(start)} – ${shortDate(end)} ${end.slice(0,4)}</h2>
                        <p>Weekly study plan</p></div>
                    <button class="btn calendar-nav" type="button" data-nav="next" aria-label="Next week" ${addDays(start,7)>todayMax() ? "disabled" : ""}>›</button>
                    <button class="btn" type="button" data-nav="today">Today</button>
                </div>
                <div class="calendar-toolbar-actions">
                    <button class="btn" type="button" data-nav="defaults">Default limits</button>
                    <button class="btn primary" type="button" data-nav="add">+ Extra study session</button>
                </div>
            </div>
            <div class="calendar-tools">
                <p>Drag a study card to another day, or open it to choose a date. Exam dates are edited in Assessments.</p>
                <div class="field calendar-jump"><label for="calendar-jump">Jump to date</label>
                    <input id="calendar-jump" type="date" value="${start}" max="${todayMax()}"></div>
            </div>
            <p class="calendar-feedback" role="status" tabindex="-1">${escapeHTML(message)}</p>
            <div class="calendar-grid">
            ${days.map(day => `
                <section class="calendar-day ${day.date === today ? "current-day" : ""}" data-date="${day.date}" aria-label="${formatStudyDate(day.date)}">
                    <header class="calendar-day-head">
                        <div class="calendar-date"><span>${weekday(day.date)}</span><strong>${Number(day.date.slice(-2))}</strong>
                            ${day.date === today ? '<span class="calendar-today-label">Today</span>' : ""}</div>
                        <div class="calendar-day-capacity">
                            <div class="calendar-budget ${day.overLimit ? "over-budget" : ""}">
                                <span>${day.used.blocks}/${day.limits.blocks} blocks</span>
                                <span>${formatBudgetMinutes(day.used, day.limits)}</span>
                                ${day.overLimit ? '<span>Completed work exceeds limit</span>' : ""}
                            </div>
                            ${day.date >= today && day.date <= todayMax() ? `<button class="calendar-limit" type="button" data-limit="${day.date}" aria-label="Change study limits for ${formatStudyDate(day.date)}">Limit</button>` : ""}
                        </div>
                    </header>
                    <div class="calendar-events">${day.events.length ? day.events.map(e => card(e, index++, workspace)).join("") :
                        '<p class="calendar-empty">No sessions</p>'}
                    ${day.waiting ? `<p class="calendar-waiting">${day.waiting} regular review(s) waiting for available study capacity.</p>` : ""}
                    </div>
                </section>`).join("")}
            </div>
            <p class="calendar-footnote">Counts include completed and reserved blocks; minutes are estimates. H−2/H−1 preparation for the same course can share a block. Each distributed exam session uses one block. Future schedules are previews and update as you study.</p>`;
        if (message) view.querySelector(".calendar-feedback").focus({preventScroll:true});
    } catch (error) {
        view.innerHTML = `<section class="panel stack"><h2>Unable to show calendar</h2><p>${escapeHTML(error.message)}</p>
            <div><button class="btn" data-nav="today" type="button">Return to today</button></div></section>`;
    }
}

function dateField(date) {
    return `<div class="field"><label for="calendar-date">Study date</label>
        <input id="calendar-date" name="date" type="date" min="${dateKey()}" max="${todayMax()}" value="${escapeHTML(date)}" required></div>`;
}

function begin(mode, value, title, buttonText, html) {
    selected = { mode, value };
    heading.textContent = title;
    submit.textContent = buttonText;
    fields.innerHTML = html;
    errorText.textContent = "";
    if (!editor.open) editor.showModal();
    fields.querySelector("input, select, button")?.focus();
}

function openExtra(workspace, event = null, date = null) {
    const existing = event && workspace.extraSessions.find(s => s.id === event.id);
    const today = dateKey();
    const defaultDate = date || existing?.date || (start > today ? start : today);
    begin("extra", existing, existing ? "Edit extra study session" : "Add extra study session", "Save session", `
        <div class="field"><label for="extra-title">What will you study?</label>
            <input id="extra-title" name="title" required maxlength="100" placeholder="e.g. Practice recursion problems" value="${escapeHTML(existing?.title)}"></div>
        <div class="field"><label for="extra-course">Course</label><select id="extra-course" name="course" required>
            ${workspace.courses.map(c => `<option value="${escapeHTML(c.id)}" ${c.id === existing?.course ? "selected" : ""}>${escapeHTML(c.code + " · " + c.name)}</option>`).join("")}
        </select></div>
        ${dateField(defaultDate < today ? today : defaultDate)}
        <div class="field"><label for="extra-minutes">Duration (minutes)</label>
            <input id="extra-minutes" name="minutes" type="number" min="5" max="180" step="1" value="${existing?.minutes ?? DEFAULT_EXTRA_MINUTES}" required></div>
        <p>Extra study is independent of spaced repetition. Completing it records study activity without changing your review interval.</p>
        ${existing ? `<div class="calendar-dialog-actions">
            ${event?.date === today && event.status === "reserved" ? '<button type="button" class="btn primary" data-editor="complete-extra">Mark done</button>' : ""}
            <button type="button" class="btn danger" data-editor="delete-extra">Delete session</button></div>` : ""}`);
}

function openEvent(event, date = null) {
    const workspace = readWorkspace(), today = dateKey();
    if (event.type === "extra") return openExtra(workspace, event, date);
    if (!canMove(event)) return;
    const isReview = event.type === "review";
    const isDistributed = event.stage === "distributed";
    const dateValue = date || (event.date < today ? today : event.date);
    begin("move", event, isReview ? "Review session" : "Exam preparation", "Save date", `
        <div class="calendar-dialog-summary"><strong>${escapeHTML(event.title)}</strong>
            <p>${escapeHTML(event.label)} · ${formatStudyDate(event.date)} · ${event.minutes} min</p>
            <p>${isReview ? "Ideal spaced review" : isDistributed ? "Suggested preparation date" : "Original preparation date"}: ${formatStudyDate(event.idealDate)}</p>
            ${isDistributed ? `<p>Topics: ${escapeHTML(event.topics.join(", "))}</p>` : ""}</div>
        ${dateField(dateValue)}
        <p>${isDistributed ? "Move within the preparation period, before final review. Mark done after studying these topics. New topics will be marked learned; existing review intervals stay unchanged." : isReview ? "Moving changes only this pending review. The next interval starts when you actually complete and rate it." :
            "The exam date stays fixed. Study must be before exam review, and both must be before the exam."}</p>
        ${event.status === "conflict" ? '<p class="plan-warning">This session exceeds the available study blocks or minutes, or required preparation conflicts. Move it or increase the daily limit in the calendar.</p>' : ""}
        ${!isReview && !event.mapped ? '<a class="topic-goal" href="#assessments">Map tested topics in Assessments</a>' : ""}
        <div class="calendar-dialog-actions">
            ${event.date === today && event.status === "reserved" && (isReview || event.mapped) ?
                `<button type="button" class="btn primary" data-editor="${isReview ? "rate" : "complete-prep"}">${isReview ? "Review now" : "Mark done"}</button>` : ""}
            ${event.moved ? '<button type="button" class="btn" data-editor="reset">Use automatic date</button>' : ""}
        </div>`);
}

function openRating(event) {
    const workspace = readWorkspace();
    const topic = workspace.topics.find(t => t.id === event.topic);
    if (!topic) throw new Error("Topic not found.");
    begin("rating", event, "Review session", "Complete review", `
        <strong>${escapeHTML(topic.title)}</strong><p>Estimated duration: ${topic.minutes} min.</p><p>Try recalling or solving the topic without notes. Check your answer, then select a rating.</p>
        <fieldset class="rating-list"><legend>How did the review go?</legend>
            ${reviewOptions(topic).map(option => `<label class="rating-option">
                <input type="radio" name="rating" value="${option.key}" required>
                <span class="rating-copy"><strong>${option.label}</strong><small>${option.description}</small></span>
                <span class="rating-next"><strong>${option.interval}d</strong><small>${formatStudyDate(option.due)}</small></span>
            </label>`).join("")}
        </fieldset>`);
}

function limitFields(limits) {
    const enabled = limits.minutes !== null;
    return `<div class="field"><label for="calendar-blocks">Maximum study blocks</label>
        <input id="calendar-blocks" name="blocks" type="number" min="1" max="10" step="1" value="${limits.blocks}" required></div>
        <label class="calendar-budget-toggle">
            <input id="calendar-time-budget" name="timeBudget" type="checkbox" value="yes" ${enabled ? "checked" : ""} aria-controls="calendar-minute-field">
            <span>Set a daily time budget <small>(optional)</small></span>
        </label>
        <div id="calendar-minute-field" class="field" ${enabled ? "" : "hidden"}><label for="calendar-minutes">Time budget (minutes)</label>
        <input id="calendar-minutes" name="minutes" type="number" min="5" max="600" step="1" value="${limits.minutes ?? DEFAULT_TIME_BUDGET_MINUTES}" required ${enabled ? "" : "disabled"}></div>`;
}

function openLimit(date) {
    const workspace = readWorkspace();
    const override = workspace.dayLimits.some(d => d.date === date);
    begin("limit", date, "Study limits", "Save limit", `
        <p>${formatStudyDate(date)}. Reviews, exam preparation and extra sessions share these limits.</p>
        ${limitFields(dayLimits(workspace, date))}
        <p>Only this date changes. Required preparation takes priority; existing completed work is kept.</p>
        ${override ? '<button class="btn" type="button" data-editor="reset-limit">Use default limits</button>' : ""}`);
}

function openDefaults() {
    begin("defaults", null, "Default study limits", "Save defaults", `
        <p>These limits apply to all days without a custom limit.</p>
        ${limitFields(defaultStudyLimits(readWorkspace()))}
        <p>Changing the defaults may create conflicts, but never removes completed work or manual dates.</p>`);
}

function done(message, date = null) {
    editor.close();
    if (date) start = weekStart(date);
    renderCalendar(message);
}

view.addEventListener("click", event => {
    const nav = event.target.closest("[data-nav]");
    const cardButton = event.target.closest("button[data-event]");
    const limit = event.target.closest("[data-limit]");
    try {
        if (nav) {
            switch (nav.dataset.nav) {
                case "prev": start = addDays(start, -7); renderCalendar(); break;
                case "next": if (addDays(start,7) <= todayMax()) { start = addDays(start,7); renderCalendar(); } break;
                case "today": start = weekStart(dateKey()); renderCalendar(); break;
                case "add": openExtra(readWorkspace()); break;
                case "defaults": openDefaults(); break;
            }
        } else if (limit) openLimit(limit.dataset.limit);
        else if (cardButton) openEvent(events.get(cardButton.dataset.event));
    } catch (error) { alert(error.message); }
});

view.addEventListener("change", event => {
    if (event.target.id === "calendar-jump" && event.target.value && event.target.value <= todayMax()) {
        start = weekStart(event.target.value);
        renderCalendar();
        view.querySelector("#calendar-jump")?.focus();
    }
});
view.addEventListener("dragstart", event => {
    const button = event.target.closest("button[data-event]");
    if (!button || !canMove(events.get(button.dataset.event))) return;
    dragId = button.dataset.event;
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", dragId);
    button.classList.add("dragging");
});
view.addEventListener("dragover", event => {
    const day = event.target.closest("[data-date]");
    if (dragId == null || !day || day.dataset.date < dateKey() || day.dataset.date > todayMax()) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    view.querySelectorAll(".drop-target").forEach(el => { if (el !== day) el.classList.remove("drop-target"); });
    day.classList.add("drop-target");
});
function clearDrag() {
    dragId = null;
    view.querySelectorAll(".dragging,.drop-target").forEach(el => el.classList.remove("dragging","drop-target"));
}
view.addEventListener("dragend", clearDrag);
view.addEventListener("drop", event => {
    const day = event.target.closest("[data-date]");
    if (dragId == null || !day || day.dataset.date < dateKey() || day.dataset.date > todayMax()) return;
    event.preventDefault();
    const item = events.get(dragId);
    clearDrag();
    if (item && item.date !== day.dataset.date) openEvent(item, day.dataset.date);
});

form.addEventListener("change", event => {
    if (event.target.id !== "calendar-time-budget") return;
    const enabled = event.target.checked;
    document.getElementById("calendar-minute-field").hidden = !enabled;
    document.getElementById("calendar-minutes").disabled = !enabled;
});

form.addEventListener("submit", event => {
    event.preventDefault();
    if (!selected) return;
    const data = new FormData(form);
    const date = data.get("date");
    try {
        const { mode, value } = selected;
        if (mode === "extra") {
            saveExtraSession({id:value?.id, course:data.get("course"), title:data.get("title"), date, minutes:Number(data.get("minutes"))});
            done("Extra study session saved.", date);
        } else if (mode === "limit") {
            setDayLimit(value, Number(data.get("blocks")), data.get("timeBudget") === "yes" ? Number(data.get("minutes")) : null);
            done("Study limits updated for this date.", value);
        } else if (mode === "defaults") {
            setDefaultLimits(Number(data.get("blocks")), data.get("timeBudget") === "yes" ? Number(data.get("minutes")) : null);
            done("Default study limits updated.");
        } else if (mode === "rating") {
            const topic = recordReview(value.topic, data.get("rating"));
            done("Review completed. Next ideal review: " + formatStudyDate(topic.due) + ".", dateKey());
        } else if (mode === "move") {
            if (value.type === "review") {
                const workspace = readWorkspace();
                const topic = workspace.topics.find(t => t.id === value.topic);
                if (!topic) throw new Error("Topic not found.");
                const warning = reviewMoveWarning(workspace, topic, date);
                if (warning && !confirm(warning + " Move anyway?")) return;
                moveReview(value.id, date);
            } else movePreparation(value.id, date);
            done("Session rescheduled. Original review interval preserved.", date);
        }
    } catch (error) { errorText.textContent = error.message; }
});

form.addEventListener("click", event => {
    const button = event.target.closest("[data-editor]");
    if (!button || !selected) return;
    const value = selected.value;
    try {
        switch (button.dataset.editor) {
            case "rate": openRating(value); break;
            case "complete-prep":
                if (confirm(value.stage==="distributed" ? "Confirm you studied all listed topics. New topics will be marked learned." : "Confirm that you completed the mapped exam preparation.")) {
                    if (value.stage==="distributed") recordExamPreparation(value.id);
                    else recordPreparation(value.assessment, value.stage);
                    done("Exam preparation completed.", dateKey());
                }
                break;
            case "complete-extra":
                if (confirm("Mark this extra study session complete?")) {
                    recordExtraSession(value.id);
                    done("Extra session completed. Review intervals are unchanged.", dateKey());
                }
                break;
            case "delete-extra":
                if (confirm("Delete this extra study session?")) {
                    deleteExtraSession(value.id);
                    done("Extra session deleted.");
                }
                break;
            case "reset-limit":
                resetDayLimit(value);
                done("Default limits restored for this date.", value);
                break;
            case "reset":
                if (value.type === "review") resetReview(value.id);
                else resetPreparation(value.id);
                done("Automatic scheduling restored.");
                break;
        }
    } catch (error) { errorText.textContent = error.message; }
});
document.getElementById("cancel-calendar").addEventListener("click", () => editor.close());
editor.addEventListener("close", () => { selected = null; });
