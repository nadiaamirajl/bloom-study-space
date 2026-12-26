// Bloom | course and topic interface.
import {
    COURSE_COLORS, courseColor, readWorkspace,
    saveCourse, deleteCourse, saveTopic, deleteTopic,
    markTopicLearned, recordReview
} from "./storage.js";

import { uiIcon } from "./icons.js";
import {
    dateKey, formatStudyDate, topicStatus, reviewOptions
} from "./scheduler.js";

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

function isDue(topic, today) {
    return ["due", "overdue"].includes(topicStatus(topic, today));
}

function topicRow(topic, today) {
    const status = topicStatus(topic, today);
    const statusLabels = {
        unlearned: "Not learned",
        due: "Due today",
        overdue: "Overdue",
        upcoming: "Upcoming",
        reviewed: "Reviewed today"
    };
    const id = escapeHTML(topic.id);
    const title = escapeHTML(topic.title);
    const dates = topic.learned && topic.due
        ? `<span>Next review: ${formatStudyDate(topic.due)}</span>
           <span>${topic.interval} day${topic.interval === 1 ? "" : "s"} · ${topic.reviews} review${topic.reviews === 1 ? "" : "s"}</span>`
        : "";

    return `
        <li class="topic-row">
            <div class="topic-details">
                <strong>${title}</strong>
                <div class="topic-meta">
                    <span class="tag study-status ${status}">${statusLabels[status]}</span>
                    ${dates}
                </div>
            </div>
            <div class="course-actions">
                ${status === "unlearned"
                    ? `<button class="btn small primary" type="button"
                        data-action="mark-learned" data-id="${id}"
                        aria-label="Mark ${title} as learned">Mark learned</button>`
                    : isDue(topic, today)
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

function courseCard(course, topics, today) {
    const palette = courseColor(course.colorKey);
    const relatedTopics = topics.filter(topic => topic.course === course.id);
    const dueCount = relatedTopics.filter(topic => isDue(topic, today)).length;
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
                        <p>${relatedTopics.length} topic${relatedTopics.length === 1 ? "" : "s"} · ${dueCount} due</p>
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

            <div class="course-topic-heading">
                <h3>Topics</h3>
                <button class="btn small" type="button"
                        data-action="add-topic" data-id="${id}">
                    + Topic
                </button>
            </div>

            ${relatedTopics.length
                ? `<ul class="topic-list">${relatedTopics.map(topic => topicRow(topic, today)).join("")}</ul>`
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
        const { courses, topics } = readWorkspace();
        const today = dateKey();
        const dueCount = topics.filter(topic => isDue(topic, today)).length;

        courseView.innerHTML = `
            ${courses.length ? `<div class="course-toolbar">
                <p>${courses.length} course${courses.length === 1 ? "" : "s"} · ${dueCount} topic${dueCount === 1 ? "" : "s"} due</p>
                <button class="btn primary" type="button" data-action="add-course">
                    + Course
                </button>
            </div>` : ""}
            <p class="course-status" role="status">${escapeHTML(message)}</p>

            ${courses.length
                ? `<div class="course-grid">${courses.map(course =>
                    courseCard(course, topics, today)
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
    if (!isDue(topic, today)) throw new Error("This topic is not due yet.");

    editing = { type: "review", id: topic.id };
    document.getElementById("editor-title").textContent = "Review session";

    fields.innerHTML = `
        <p><strong>${escapeHTML(topic.title)}</strong></p>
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
                    if (confirm(`Delete ${course.code}, its ${count} topic(s), and their review history?`)) {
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
                colorKey: data.get("colorKey")
            });
        } else {
            saveTopic({
                id: editing.id,
                course: editing.course,
                title: data.get("title")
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
