import test from "node:test";
import assert from "node:assert/strict";

import {
    addDays, emptyStudyState, gapFor,
    startLearning, completeReview, topicStatus, reviewOptions
} from "../public/js/scheduler.js";

import {
    readWorkspace, saveCourse, saveTopic, markTopicLearned,
    recordReview, deleteTopic, deleteCourse
} from "../public/js/storage.js";

test("local calendar dates handle month and leap-year boundaries", () => {
    assert.equal(addDays("2027-01-31", 1), "2027-02-01");
    assert.equal(addDays("2028-02-28", 1), "2028-02-29");
    assert.equal(addDays("2027-12-31", 1), "2028-01-01");
    assert.throws(() => addDays("2027-02-30", 1), /valid date/);
});

test("four ratings and interval cap", () => {
    assert.deepEqual(["again", "hard", "good", "easy"].map(r => gapFor(4, r)),
        [1, 5, 8, 11]);
    assert.deepEqual(["again", "hard", "good", "easy"].map(r => gapFor(1, r)),
        [1, 1, 2, 3]);
    assert.equal(gapFor(365, "easy"), 365);
    assert.throws(() => gapFor(4, "unknown"), /valid review rating/);
});

test("first learning preserves identity and schedules H+1", () => {
    const original = { id: "topic-a", course: "course-a", title: "Recursion" };
    const learned = startLearning(original, "2027-01-01", "2027-01-01");

    assert.equal(learned.id, original.id);
    assert.equal(learned.course, original.course);
    assert.equal(learned.learned, "2027-01-01");
    assert.equal(learned.due, "2027-01-02");
    assert.equal(learned.reviews, 0);
    assert.equal(topicStatus(learned, "2027-01-01"), "upcoming");
    assert.equal(topicStatus(learned, "2027-01-02"), "due");
    assert.equal(topicStatus(learned, "2027-01-03"), "overdue");
    assert.throws(() => startLearning(original, "2027-01-02", "2027-01-01"),
        /future/);
    assert.throws(() => startLearning(learned, "2027-01-01", "2027-01-01"),
        /already marked/);
    assert.throws(() => completeReview(learned, "good", "2027-01-01"),
        /not due/);
});

test("actual completion date anchors each review; rating preview matches saved result", () => {
    const topic = startLearning({ title: "Recursion" }, "2027-01-01", "2027-01-01");
    const first = completeReview(topic, "good", "2027-01-03"); // one day late
    assert.equal(first.interval, 2);
    assert.equal(first.due, "2027-01-05");
    assert.equal(first.mastery, 2);
    assert.equal(first.reviews, 1);
    assert.equal(topicStatus(first, "2027-01-03"), "reviewed");
    assert.throws(() => completeReview(first, "easy", "2027-01-03"),
        /already been reviewed/);

    const preview = reviewOptions(first, "2027-01-05").find(r => r.key === "easy");
    const next = completeReview(first, "easy", "2027-01-05");
    assert.equal(next.due, preview.due);
    assert.equal(next.interval, preview.interval);
    assert.equal(next.interval, 5);
    const again = completeReview(next, "again", next.due);
    assert.equal(again.interval, 1);
    assert.equal(again.mastery, 0);
    assert.throws(() => completeReview(emptyStudyState(), "good", "2027-01-01"),
        /Mark this topic/);
});

test("Phase 4 data migration, CRUD, history, duplicate review protection and deletion", () => {
    const key = "bloom-study-space.workspace.v1";
    const files = new Map([[key, JSON.stringify({
        courses: [{id:"old-course", code:"DDP2", name:"Programming 2",
            colorKey:"purple", color:"#8B66CA", pale:"#eee7fa"}],
        topics: [{id:"old-topic", course:"old-course", title:"Recursion"}]
    })]]);
    Object.defineProperty(globalThis, "localStorage", {
        value: {
            getItem: k => files.get(k) ?? null,
            setItem: (k, v) => files.set(k, v)
        },
        configurable: true
    });

    const phase4 = readWorkspace();
    assert.equal(phase4.topics[0].title, "Recursion");
    assert.equal(phase4.topics[0].learned, null);
    assert.deepEqual(phase4.history, []);

    markTopicLearned("old-topic", "2027-01-01", "2027-01-01");
    recordReview("old-topic", "good", "2027-01-02");

    const saved = readWorkspace();
    assert.equal(saved.topics[0].due, "2027-01-04");
    assert.equal(saved.history.length, 1);
    assert.equal(saved.history[0].rating, "good");
    assert.equal(saved.history[0].topic, "old-topic");
    assert.throws(() => recordReview("old-topic", "easy", "2027-01-02"),
        /already been reviewed/);

    // Renaming the topic must not reset its study history.
    saveTopic({id:"old-topic", course:"old-course", title:"Recursive Functions"});
    assert.equal(readWorkspace().topics[0].due, "2027-01-04");

    const newCourse = saveCourse({code:"MD2", name:"Discrete Math", colorKey:"pink"});
    const newTopic = saveTopic({course:newCourse.id, title:"Graph Theory"});
    assert.equal(newTopic.reviews, 0);
    markTopicLearned(newTopic.id, "2027-01-01", "2027-01-01");
    recordReview(newTopic.id, "again", "2027-01-02");

    deleteTopic("old-topic");
    assert.equal(readWorkspace().history.length, 1);

    deleteCourse(newCourse.id);
    assert.equal(readWorkspace().history.length, 0);
    assert.equal(readWorkspace().topics.length, 0);
    assert.equal(readWorkspace().courses[0].id, "old-course");
});
