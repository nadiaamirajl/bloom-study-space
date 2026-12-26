// Bloom | course and topic interface.
import {
    COURSE_COLORS, courseColor, readWorkspace,
    saveCourse, deleteCourse, saveTopic, deleteTopic
} from "./storage.js";

import { uiIcon } from "./icons.js";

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

function topicRow(topic) {
    return `
        <li class="topic-row">
            <span>${escapeHTML(topic.title)}</span>
            <div class="course-actions">
                <button class="btn small" type="button"
                    data-action="edit-topic" data-id="${escapeHTML(topic.id)}"
                    aria-label="Edit ${escapeHTML(topic.title)}">
                    Edit
                </button>
                <button class="btn small danger" type="button"
                    data-action="delete-topic" data-id="${escapeHTML(topic.id)}"
                    aria-label="Delete ${escapeHTML(topic.title)}">
                    Delete
                </button>
            </div>
        </li>
    `;
}

function courseCard(course, topics) {
    const palette = courseColor(course.colorKey);
    const relatedTopics = topics.filter(topic => topic.course === course.id);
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
                        <p>${relatedTopics.length} topic${relatedTopics.length === 1 ? "" : "s"}</p>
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
                ? `<ul class="topic-list">${relatedTopics.map(topicRow).join("")}</ul>`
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

        courseView.innerHTML = `
            ${courses.length ? `<div class="course-toolbar">
                <p>${courses.length} course${courses.length === 1 ? "" : "s"}</p>
                <button class="btn primary" type="button" data-action="add-course">
                    + Course
                </button>
            </div>` : ""}
            <p class="course-status" role="status">${escapeHTML(message)}</p>

            ${courses.length
                ? `<div class="course-grid">${courses.map(course =>
                    courseCard(course, topics)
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
    formError.textContent = "";
    editor.showModal();
    form.querySelector("input").focus();
}

function openTopicEditor(course, topic) {
    editing = { type: "topic", id: topic?.id, course: course.id };
    document.getElementById("editor-title").textContent =
        topic ? "Edit topic" : "Add topic";

    fields.innerHTML = topicFields(topic);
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
                    if (confirm(`Delete ${course.code} and its ${count} topic(s)?`)) {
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

            case "delete-topic":
                if (topic && confirm(`Delete "${topic.title}"?`)) {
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
