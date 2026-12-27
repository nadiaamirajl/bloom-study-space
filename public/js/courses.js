// Bloom | course and topic interface.
import {
    COURSE_COLORS, courseColor, readWorkspace,
    saveCourse, deleteCourse, saveTopic, deleteTopic,
    markTopicLearned, recordReview
} from "./storage.js";

import { uiIcon } from "./icons.js";
import { DEFAULT_REVIEW_MINUTES } from "./study-capacity.js";
import {
    dateKey, formatStudyDate, topicStatus, reviewOptions
} from "./scheduler.js";
import {
    STRATEGIES, nextGoal, idealBeforeExam, reviewPaused, dayPlan, reviewMove
} from "./assessment-planner.js";

const courseView = document.getElementById("course-view");
const sidebarCourses = document.getElementById("sidebar-courses");
const editor = document.getElementById("course-editor");
const form = document.getElementById("course-editor-form");
const fields = document.getElementById("editor-fields");
const formError = document.getElementById("editor-error");

let editing = null;

// User-entered text must be escaped before using it in HTML.
function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

function topicRow(topic, today, workspace, plan) {
    const baseStatus = topicStatus(topic, today);
    const planned = plan.reviews.some(item => item.topic.id === topic.id);
    const examPlanned = plan.distributed.some(item=>item.status==="reserved" && item.topicIds.includes(topic.id));
    const deferred = plan.deferred.some(item => item.topic.id === topic.id);
    const paused = reviewPaused(workspace, topic, today);
    const goal = nextGoal(workspace, topic, today);
    const target = idealBeforeExam(workspace, topic, today);
    const move = reviewMove(workspace, topic);
    const status = examPlanned ? "exam-prep" : baseStatus === "unlearned" || baseStatus === "reviewed" ? baseStatus :
        paused ? "paused" : deferred ? "deferred" :
        move && move.date > today ? "scheduled" :
        planned && move ? "manual" : planned && baseStatus === "upcoming" ? "planned" : baseStatus;
    const labels = {
        unlearned: "Not learned", due: "Due today", overdue: "Overdue",
        upcoming: "Upcoming", reviewed: "Reviewed today",
        paused: "Regular review paused", deferred: "Waiting for study capacity",
        planned: "Exam-priority review", scheduled: "Rescheduled", manual: "Manual review",
        "exam-prep": "Exam preparation today"
    };
    const id = escapeHTML(topic.id);
    const title = escapeHTML(topic.title);
    const dates = topic.learned && topic.due
        ? `<span>Ideal review: ${formatStudyDate(topic.due)}</span>
           ${target && target !== topic.due ? `<span>Exam target: ${formatStudyDate(target)}</span>` : ""}
           ${move ? `<span>Selected date: ${formatStudyDate(move.date)}</span>` : ""}
           <span>${topic.interval} day${topic.interval === 1 ? "" : "s"} · ${topic.reviews} review${topic.reviews === 1 ? "" : "s"}</span>`
        : "";

    return `
        <li class="topic-row">
            <div class="topic-details">
                <strong>${title}</strong>
                <span class="topic-meta">${topic.minutes} min / review</span>
                <div class="topic-meta">
                    <span class="tag study-status ${status}">${labels[status]}</span>
                    ${dates}
                </div>
                ${goal ? `<p class="topic-goal">Goal: ${escapeHTML(goal.name)} · ${formatStudyDate(goal.date)}</p>`
                    : '<p class="topic-goal muted">No upcoming mapped exam</p>'}
                ${move || examPlanned ? '<a class="topic-goal" href="#calendar">Manage in calendar</a>' : ""}
            </div>
            <div class="course-actions">
                ${baseStatus === "unlearned" && !examPlanned
                    ? `<button class="btn small primary" type="button"
                        data-action="mark-learned" data-id="${id}"
                        aria-label="Mark ${title} as learned">Mark learned</button>`
                    : planned
                    ? `<button class="btn small primary" type="button"
                        data-action="review-topic" data-id="${id}"
                        aria-label="Review ${title}">Review</button>`
                    : ""}
                <button class="btn small" type="button"
                    data-action="edit-topic" data-id="${id}"
                    aria-label="Edit ${title}">Edit</button>
                <button class="btn small danger" type="button"
                    data-action="delete-topic" data-id="${id}"
                    aria-label="Delete ${title}">Delete</button>
            </div>
        </li>
    `;
}

function courseCard(course, topics, today, workspace, plan) {
    const palette = courseColor(course.colorKey);
    const relatedTopics = topics.filter(topic => topic.course === course.id);
    const dueCount = plan.reviews.filter(item => item.topic.course === course.id).length;
    const strategy = STRATEGIES.find(option => option.key === course.strategy) || STRATEGIES[0];
    const id = escapeHTML(course.id);
    const name = escapeHTML(course.name);

    return `
        <article class="panel course-card stack">
            <div class="course-head">
                <div class="course-identity">
                    <div class="course-icon"
                         style="background: ${palette.pale}; color: var(--accent)">
                        ${uiIcon("courses", 22)}
                    </div>
                    <div>
                        <span class="tag" style="background: ${palette.pale}">
                            ${escapeHTML(course.code)}
                        </span>
                        <h2>${name}</h2>
                        <p>${relatedTopics.length} topic${relatedTopics.length === 1 ? "" : "s"} · ${dueCount} planned</p>
                        <p>${escapeHTML(strategy.label)}</p>
                    </div>
                </div>

                <div class="course-actions">
                    <button class="btn small" type="button"
                            data-action="edit-course" data-id="${id}"
                            aria-label="Edit ${name}">
                        Edit
                    </button>
                    <button class="btn small danger" type="button"
                            data-action="delete-course" data-id="${id}"
                            aria-label="Delete ${name}">
                        Delete
                    </button>
                </div>
            </div>

            <a class="topic-goal" href="#assessments">Assessment goals →</a>

            <div class="course-topic-heading">
                <h3>Topics</h3>
                <button class="btn small" type="button"
                        data-action="add-topic" data-id="${id}">
                    + Topic
                </button>
            </div>

            ${relatedTopics.length
                ? `<ul class="topic-list">${relatedTopics.map(topic => topicRow(topic, today, workspace, plan)).join("")}</ul>`
                : '<p>No topics yet. Add your first learning topic.</p>'}
        </article>
    `;
}

export function renderCourseSidebar() {
    try {
        const { courses } = readWorkspace();

        sidebarCourses.innerHTML = courses.length
            ? courses.map(course => {
                const palette = courseColor(course.colorKey);
                return `<li><span class="course-dot"
                    style="background: ${palette.color}"></span>
                    <span>${escapeHTML(course.code)}</span></li>`;
            }).join("")
            : '<li class="course-empty">No courses yet</li>';
    } catch {
        sidebarCourses.textContent = "Workspace unavailable";
    }
}

export function renderCourses(message = "") {
    renderCourseSidebar();

    try {
        const workspace = readWorkspace();
        const { courses, topics } = workspace;
        const today = dateKey();
        const plan = dayPlan(workspace, today);
        const dueCount = plan.reviews.length;

        courseView.innerHTML = `
            ${courses.length ? `<div class="course-toolbar">
                <p>${courses.length} course${courses.length === 1 ? "" : "s"} · ${dueCount} topic${dueCount === 1 ? "" : "s"} planned today</p>
                <button class="btn primary" type="button" data-action="add-course">
                    + Course
                </button>
            </div>` : ""}
            <p class="course-status" role="status">${escapeHTML(message)}</p>
            ${plan.deferred.length ? `<p class="plan-warning">${plan.deferred.length} regular review(s) waiting for study capacity. Exam preparation takes priority. <a href="#assessments">See today's plan</a>.</p>` : ""}

            ${courses.length
                ? `<div class="course-grid">${courses.map(course =>
                    courseCard(course, topics, today, workspace, plan)
                ).join("")}</div>`
                : `<section class="panel stack">
                    <h2>Add your first course</h2>
                    <p>Start with one subject. You can add the rest later.</p>
                    <div><button class="btn primary" type="button"
                                 data-action="add-course">+ Course</button></div>
                </section>`}
        `;
    } catch {
        courseView.innerHTML = `
            <section class="panel stack">
                <h2>Unable to load your workspace</h2>
                <p>Check browser storage access. Your saved data has not been replaced.</p>
            </section>`;
    }
}

// Keep the stored strategy keys unchanged; this is a clearer way to choose one.
const strategyDescriptions = {
    spaced: "Review regularly. Pause topics after a midterm or final if no upcoming exam needs them.",
    longterm: "Review regularly, even after exams. Ideal for knowledge you will use in future courses.",
    "exam-focused": "Skip regular reviews and study when an assessment approaches."
};

function strategyFields(course) {
    const selected = STRATEGIES.some(option => option.key === course?.strategy)
        ? course.strategy : "spaced";
    const order = ["spaced", "longterm", "exam-focused"];
    return `
        <fieldset class="strategy-list" aria-describedby="strategy-guide">
            <legend>Study strategy</legend>
            <p class="strategy-guide" id="strategy-guide"><strong>Exam preparation is included in every strategy.</strong>
                Add an exam and map its topics to get a preparation plan. Choose how often you want regular reviews.</p>
            ${order.map(key => {
                const option = STRATEGIES.find(item => item.key === key);
                return `<label class="strategy-option">
                    <input type="radio" name="strategy" value="${option.key}"
                        aria-labelledby="strategy-${option.key}-label"
                        aria-describedby="strategy-${option.key}-description"
                        ${selected === option.key ? "checked" : ""} required>
                    <span class="strategy-copy">
                        <strong id="strategy-${option.key}-label">${escapeHTML(option.label)}</strong>
                        <span id="strategy-${option.key}-description">${escapeHTML(strategyDescriptions[option.key])}</span>
                    </span>
                </label>`;
            }).join("")}
            <p class="strategy-note">You can change this anytime. Your completed study history stays saved.</p>
        </fieldset>`;
}

function courseFields(course) {
    return `
        <div class="field">
            <label for="course-name">Course name</label>
            <input id="course-name" name="name" maxlength="100"
                   value="${escapeHTML(course?.name)}" required
                   placeholder="e.g. Dasar-Dasar Pemrograman 2">
        </div>
        <div class="field">
            <label for="course-code">Course code</label>
            <input id="course-code" name="code" maxlength="16"
                   value="${escapeHTML(course?.code)}" required
                   placeholder="e.g. DDP2">
        </div>
        <div class="field">
            <label for="course-color">Course color</label>
            <select id="course-color" name="colorKey">
                ${COURSE_COLORS.map(color =>
                    `<option value="${color.key}"
                        ${course?.colorKey === color.key ? "selected" : ""}>
                        ${color.label}
                    </option>`
                ).join("")}
            </select>
        </div>
        ${strategyFields(course)}
    `;
}

function topicFields(topic) {
    return `
        <div class="field">
            <label for="topic-title">Topic name</label>
            <input id="topic-title" name="title" maxlength="120"
                   value="${escapeHTML(topic?.title)}" required
                   placeholder="e.g. Recursion">
        </div>
        <div class="field">
            <label for="topic-minutes">Review duration (minutes)</label>
            <input id="topic-minutes" name="minutes" type="number" min="5" max="180" step="1"
                   value="${topic?.minutes ?? DEFAULT_REVIEW_MINUTES}" required>
        </div>
    `;
}

function openCourseEditor(course) {
    editing = { type: "course", id: course?.id };
    document.getElementById("editor-title").textContent =
        course ? "Edit course" : "Add course";

    fields.innerHTML = courseFields(course);
    form.querySelector('button[type="submit"]').textContent = "Save";
    formError.textContent = "";
    editor.showModal();
    form.querySelector("input").focus();
}

function openTopicEditor(course, topic) {
    editing = { type: "topic", id: topic?.id, course: course.id };
    document.getElementById("editor-title").textContent =
        topic ? "Edit topic" : "Add topic";

    fields.innerHTML = topicFields(topic);
    form.querySelector('button[type="submit"]').textContent = "Save";
    formError.textContent = "";
    editor.showModal();
    form.querySelector("input").focus();
}

function openLearningEditor(topic) {
    editing = { type: "learn", id: topic.id };
    const today = dateKey();
    document.getElementById("editor-title").textContent = "Mark topic as learned";
    fields.innerHTML = `
        <p><strong>${escapeHTML(topic.title)}</strong></p>
        <p>Record when you first learned this material. The first review is due one day later.</p>
        <div class="field">
            <label for="learn-date">First learning date</label>
            <input id="learn-date" type="date" name="learnedDate"
                   value="${today}" max="${today}" required>
        </div>
    `;
    form.querySelector('button[type="submit"]').textContent = "Start review schedule";
    formError.textContent = "";
    editor.showModal();
    form.querySelector("input").focus();
}

function openReviewEditor(topic) {
    const today = dateKey();
    if (!dayPlan(readWorkspace(), today).reviews.some(item => item.topic.id === topic.id)) {
        throw new Error("This topic is not planned for available study capacity today.");
    }

    editing = { type: "review", id: topic.id };
    document.getElementById("editor-title").textContent = "Review session";

    fields.innerHTML = `
        <p><strong>${escapeHTML(topic.title)}</strong> · ${topic.minutes} min</p>
        <div class="review-instructions">
            Close your notes. Explain the topic in your own words or solve a new problem.
            Then check your answer and rate how independently you did it.
        </div>
        <fieldset class="rating-list">
            <legend>How did the review go?</legend>
            ${reviewOptions(topic, today).map(option => `
                <label class="rating-option">
                    <input type="radio" name="rating"
                           value="${option.key}" required>
                    <span class="rating-copy">
                        <strong>${option.label}</strong>
                        <small>${option.description}</small>
                    </span>
                    <span class="rating-next">
                        <strong>${option.interval} day${option.interval === 1 ? "" : "s"}</strong>
                        <small>${formatStudyDate(option.due)}</small>
                    </span>
                </label>
            `).join("")}
        </fieldset>
        <p>These are ideal review dates, based on completing the review today.</p>
    `;

    form.querySelector('button[type="submit"]').textContent = "Complete review";
    formError.textContent = "";
    editor.showModal();
    form.querySelector("input").focus();
}

// One delegated click listener handles every dynamically created card.
courseView.addEventListener("click", event => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;

    try {
        const { courses, topics } = readWorkspace();
        const id = button.dataset.id;
        const course = courses.find(item => item.id === id);
        const topic = topics.find(item => item.id === id);

        switch (button.dataset.action) {
            case "add-course":
                openCourseEditor();
                break;

            case "edit-course":
                if (course) openCourseEditor(course);
                break;

            case "delete-course":
                if (course) {
                    const count = topics.filter(item => item.course === id).length;
                    if (confirm(`Delete ${course.code}, its ${count} topic(s), and its assessments and study history?`)) {
                        deleteCourse(id);
                        renderCourses("Course deleted.");
                    }
                }
                break;

            case "add-topic":
                if (course) openTopicEditor(course);
                break;

            case "edit-topic":
                if (topic) {
                    const parent = courses.find(item => item.id === topic.course);
                    if (parent) openTopicEditor(parent, topic);
                }
                break;

            case "mark-learned":
                if (topic) openLearningEditor(topic);
                break;

            case "review-topic":
                if (topic) openReviewEditor(topic);
                break;

            case "delete-topic":
                if (topic && confirm(`Delete "${topic.title}" and its review history?`)) {
                    deleteTopic(id);
                    renderCourses("Topic deleted.");
                }
                break;
        }
    } catch (error) {
        alert(error.message || "Unable to update the workspace.");
    }
});

form.addEventListener("submit", event => {
    event.preventDefault();

    if (!editing) return;

    const data = new FormData(form);

    try {
        if (editing.type === "learn") {
            const updated = markTopicLearned(editing.id, data.get("learnedDate"));
            editor.close();
            renderCourses("First learning saved. Review due " + formatStudyDate(updated.due) + ".");
            return;
        }

        if (editing.type === "review") {
            const updated = recordReview(editing.id, data.get("rating"));
            editor.close();
            renderCourses("Review completed. Next review: " + formatStudyDate(updated.due) + ".");
            return;
        }

        const wasEditing = Boolean(editing.id);

        if (editing.type === "course") {
            saveCourse({
                id: editing.id,
                name: data.get("name"),
                code: data.get("code"),
                colorKey: data.get("colorKey"),
                strategy: data.get("strategy")
            });
        } else {
            saveTopic({
                id: editing.id,
                course: editing.course,
                title: data.get("title"),
                minutes: Number(data.get("minutes"))
            });
        }

        const label = editing.type === "course" ? "Course" : "Topic";
        editor.close();
        renderCourses(label + (wasEditing ? " updated." : " added."));
    } catch (error) {
        formError.textContent = error.message || "Could not save changes.";
    }
});

document.getElementById("cancel-editor").addEventListener("click", () => {
    editor.close();
});

editor.addEventListener("close", () => {
    editing = null;
});
