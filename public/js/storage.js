// Bloom | local workspace, CRUD operations and review persistence.
import { dateKey, emptyStudyState, startLearning, completeReview } from "./scheduler.js";
// One key, two related collections, no database connection yet.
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
        return { courses: [], topics: [], history: [] };
    }

    const workspace = JSON.parse(raw);
    if (!workspace || !Array.isArray(workspace.courses) ||
        !Array.isArray(workspace.topics)) {
        throw new Error("The saved workspace could not be read.");
    }

    if (workspace.history != null && !Array.isArray(workspace.history)) {
        throw new Error("The saved review history could not be read.");
    }

    // Phase 4 topics did not have scheduling fields. Add defaults without
    // removing course names, topic titles, IDs or other saved information.
    return {
        ...workspace,
        topics: workspace.topics.map(topic => ({
            ...emptyStudyState(),
            ...topic
        })),
        history: workspace.history || []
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

export function saveCourse({ id, name, code, colorKey }) {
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

    writeWorkspace(workspace);
}

export function saveTopic({ id, course, title }) {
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
        title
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

    const updated = completeReview(topic, rating, reviewDate);

    workspace.topics = workspace.topics.map(item => item.id === id ? updated : item);
    workspace.history.push({
        topic: id,
        date: reviewDate,
        rating,
        intervalBefore: topic.interval,
        intervalAfter: updated.interval,
        dueBefore: topic.due,
        dueAfter: updated.due
    });

    writeWorkspace(workspace);
    return updated;
}
