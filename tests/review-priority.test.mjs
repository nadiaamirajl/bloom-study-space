import test from "node:test";
import assert from "node:assert/strict";
import { dayPlan, reviewPriority, reviewKey } from "../public/js/assessment-planner.js";
import { forecastRange } from "../public/js/calendar-planner.js";

const TODAY = "2026-12-27";
const course = id => ({ id, code: id, strategy: "spaced" });
const topic = (id, course, due, mastery = 2) => ({
    id, course, title: id, learned: "2026-12-01",
    due, interval: 3, mastery, reviews: 1, lastReview: "2026-12-23"
});
const exam = (id, course, date, topicIds) => ({
    id, course, date, topicIds, kind: "quiz", name: id
});
const fixture = () => ({
    courses: ["MD2", "PPSI", "DDP2", "ALIN"].map(course),
    topics: [
        topic("modular", "MD2", TODAY),
        topic("systems", "PPSI", "2026-12-26"),
        topic("oop", "DDP2", TODAY)
    ],
    assessments: [
        exam("md-quiz", "MD2", "2027-01-03", ["modular"]),
        exam("ppsi-quiz", "PPSI", "2027-01-06", ["systems"]),
        exam("ddp-quiz", "DDP2", "2027-01-13", ["oop"])
    ],
    history: [], prepHistory: [], extraSessions: [], reviewMoves: [], prepMoves: [], dayLimits: []
});

test("approved demo: MD2 (H-7) gets 61 points before PPSI (H-10, one day overdue) with 54", () => {
    const ws = fixture();
    assert.equal(reviewPriority(ws, ws.topics[0], TODAY), 61);
    assert.equal(reviewPriority(ws, ws.topics[1], TODAY), 54);
    assert.deepEqual(dayPlan(ws, TODAY).reviews.map(r => r.topic.id), ["modular", "systems"]);
    assert.deepEqual(dayPlan(ws, TODAY).deferred.map(r => r.topic.id), ["oop"]);
});

test("review priority uses mapped topic goals, not every exam in the same course", () => {
    const ws = fixture();
    const unrelated = topic("unrelated", "MD2", TODAY);
    ws.topics.push(unrelated);
    assert.equal(reviewPriority(ws, unrelated, TODAY), 6);
});

test("an overdue topic without an assessment can eventually outrank approaching exams", () => {
    const ws = fixture();
    const overdue = { ...topic("algebra", "ALIN", "2026-12-10"), lastReview: "2026-12-07" };
    ws.topics.push(overdue);
    assert.ok(reviewPriority(ws, overdue, TODAY) > 61);
    assert.equal(dayPlan(ws, TODAY).reviews[0].topic.id, "algebra");
});

test("a weaker mastery adds priority without changing SRS date or interval", () => {
    const ws = fixture();
    const original = structuredClone(ws);
    const weaker = { ...ws.topics[0], mastery: 0 };
    assert.equal(reviewPriority(ws, weaker, TODAY) - reviewPriority(ws, ws.topics[0], TODAY), 6);
    dayPlan(ws, TODAY);
    assert.deepEqual(ws, original);
});

test("manual reservations and exam preparation still take precedence over automatic reviews", () => {
    const ws = fixture();
    ws.reviewMoves.push({ key: reviewKey(ws.topics[2]), topic: "oop", date: TODAY });
    const plan = dayPlan(ws, TODAY);
    assert.deepEqual(plan.reviews.map(r => r.topic.id), ["oop", "modular"]);
    ws.assessments.push(exam("alin-quiz", "ALIN", "2026-12-29", []));
    const withPrep = dayPlan(ws, TODAY);
    assert.equal(withPrep.prep[0].course, "ALIN");
    assert.equal(withPrep.prep[0].status, "reserved");
    assert.deepEqual(withPrep.reviews.map(r => r.topic.id), ["oop"]);
});

test("future review is not pulled forward just because it has a high priority; forecast does not duplicate topics", () => {
    const ws = fixture();
    ws.topics[0].due = "2026-12-28";
    assert.ok(!dayPlan(ws, TODAY).reviews.some(r => r.topic.id === "modular"));
    const days = forecastRange(ws, TODAY, "2027-01-02", TODAY);
    const ids = [...days.values()].flatMap(d => d.reviews.map(r => r.topic.id));
    assert.equal(ids.filter(id => id === "modular").length, 1);
});
