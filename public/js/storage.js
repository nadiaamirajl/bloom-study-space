// Bloom | local workspace and CRUD operations.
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
        return { courses: [], topics: [] };
    }

    const workspace = JSON.parse(raw);
    if (!workspace || !Array.isArray(workspace.courses) ||
        !Array.isArray(workspace.topics)) {
        throw new Error("The saved workspace could not be read.");
    }

    return workspace;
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

    workspace.courses = workspace.courses.filter(course => course.id !== id);
    workspace.topics = workspace.topics.filter(topic => topic.course !== id);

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
    writeWorkspace(workspace);
}
