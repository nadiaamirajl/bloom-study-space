import test from "node:test";
import assert from "node:assert/strict";
import { addDays } from "../public/js/scheduler.js";
import { dayPlan, reviewKey, scheduledPrepItems, prepStatus } from "../public/js/assessment-planner.js";
import { weekStart, forecastRange, calendarDay, moveReviewPlan, movePrepPlan, resetReviewPlan, setDayLimitsPlan } from "../public/js/calendar-planner.js";
import { readWorkspace, saveExtraSession, recordExtraSession, deleteExtraSession, moveReview, recordReview, movePreparation, recordPreparation, saveAssessment, setDayLimit } from "../public/js/storage.js";

const today = "2027-01-01";
const c = (id,strategy="spaced") => ({id,code:id,name:id,colorKey:"green",strategy});
const t = (id,course,due="2027-01-01") => ({id,course,title:id,learned:"2026-12-29",due,interval:2,reviews:1,lastReview:"2026-12-30",mastery:2});
const a = (id,course,date="2027-01-04",scope=[]) => ({id,course,date,kind:"quiz",name:id,topicIds:scope});
const w = (extra={}) => ({courses:[c("A"),c("B"),c("C")],topics:[t("a","A"),t("b","B"),t("c","C")],
    assessments:[],history:[],prepHistory:[],reviewMoves:[],prepMoves:[],extraSessions:[],dayLimits:[],...extra});

function mockStorage(workspace) {
    let raw = JSON.stringify(workspace);
    Object.defineProperty(globalThis,"localStorage",{configurable:true,value:{
        getItem:()=>raw,setItem:(_key,value)=>{raw=value;}
    }});
}

test("weekly projection allocates each pending review once and defers overflow to the next day",()=>{
    assert.equal(weekStart(today),"2026-12-28");
    const ws=w();
    const plans=forecastRange(ws,today,addDays(today,6),today);
    const all=[...plans.values()].flatMap(p=>p.reviews.map(r=>r.topic.id));
    assert.equal(plans.get(today).reviews.length,2);
    assert.equal(plans.get(today).deferred.length,1);
    assert.equal(plans.get("2027-01-02").reviews.length,1);
    assert.deepEqual(all.sort(),["a","b","c"]);
    assert.equal(ws.topics[0].due,today);
    assert.equal(ws.history.length,0);
});

test("manual review move preserves ideal due, does not appear before selected date, and can reset",()=>{
    const ws=w();
    const key=reviewKey(ws.topics[0]);
    const moved=moveReviewPlan(ws,key,"2027-01-03",today);
    assert.equal(moved.topics[0].due,today);
    assert.equal(dayPlan(moved,today).reviews.some(r=>r.topic.id==="a"),false);
    const plans=forecastRange(moved,today,"2027-01-04",today);
    assert.equal(plans.get("2027-01-03").reviews[0].topic.id,"a");
    assert.equal(plans.get("2027-01-04").reviews.some(r=>r.topic.id==="a"),false);
    assert.deepEqual(resetReviewPlan(moved,key).reviewMoves,[]);
    assert.throws(()=>moveReviewPlan(ws,key,"2026-12-31",today),/Choose today/);
    assert.throws(()=>moveReviewPlan(w({courses:[c("A","exam-focused"),c("B"),c("C")]}),key,"2027-01-03",today),/paused/);
});

test("mandatory prep conflict may be moved earlier without moving exam; impossible date rejected",()=>{
    const ws=w({assessments:[a("a1","A","2027-01-04",["a"]),a("b1","B","2027-01-04",["b"]),a("c1","C","2027-01-04",["c"])]});
    const target=scheduledPrepItems(ws,ws.assessments[2])[0];
    assert.equal(prepStatus(ws,target,today),"conflict");
    const next=movePrepPlan(ws,target.key,today,today);
    assert.equal(next.assessments[2].date,"2027-01-04");
    const moved=scheduledPrepItems(next,next.assessments[2])[0];
    assert.equal(moved.date,today);
    assert.equal(moved.idealDate,"2027-01-02");
    assert.equal(moved.key,target.key);
    assert.equal(prepStatus(next,moved,today),"reserved");
    assert.equal(dayPlan(next,"2027-01-02").prep.length,2);
    assert.throws(()=>movePrepPlan(ws,target.key,"2027-01-04",today),/before the exam/);
    assert.throws(()=>movePrepPlan(ws,target.key,"2027-01-03",today),/before exam review/);
});

test("manual reservations cannot push another explicit reservation out of a full day",()=>{
    const ws=w({assessments:[a("a1","A","2027-01-04",["a"]),a("b1","B","2027-01-04",["b"])]});
    assert.throws(()=>moveReviewPlan(ws,reviewKey(ws.topics[2]),"2027-01-02",today),/day is full/);
    const raised=setDayLimitsPlan(ws,"2027-01-02",3,120,today);
    const moved=moveReviewPlan(raised,reviewKey(ws.topics[2]),"2027-01-02",today);
    assert.equal(dayPlan(moved,"2027-01-02").limits.blocks,3);
    assert.equal(dayPlan(moved,"2027-01-03").limits.blocks,2);
    assert.equal(dayPlan(moved,"2027-01-02").reviews.some(r=>r.topic.id==="c"),true);
});

test("future reservation validation does not double-count an earlier projected manual review",()=>{
    let ws=w({topics:[t("a","A"),t("b","B")]});
    ws=setDayLimitsPlan(ws,today,1,90,today);
    ws=setDayLimitsPlan(ws,"2027-01-02",1,90,today);
    ws=moveReviewPlan(ws,reviewKey(ws.topics[0]),today,today);
    ws=moveReviewPlan(ws,reviewKey(ws.topics[1]),"2027-01-02",today);
    const days=forecastRange(ws,today,"2027-01-02",today);
    assert.deepEqual(days.get(today).reviews.map(r=>r.topic.id),["a"]);
    assert.deepEqual(days.get("2027-01-02").reviews.map(r=>r.topic.id),["b"]);
});

test("historical review and completed prep appear without fictional repeats",()=>{
    const ws=w({history:[{topic:"a",course:"A",date:"2026-12-30",rating:"good"}],
        prepHistory:[{key:"old",course:"B",date:"2026-12-30",assessmentName:"Old quiz"}]});
    const plan=forecastRange(ws,"2026-12-30","2026-12-30",today).get("2026-12-30");
    const day=calendarDay(ws,plan,today);
    assert.equal(day.events.length,2);
    assert.ok(day.events.every(e=>e.status==="completed"));
    assert.equal(day.reviews.length,0);
});

test("persisted manual early review advances from actual completion, then clears override",()=>{
    mockStorage(w({topics:[t("a","A","2027-01-10")]}));
    const topic=readWorkspace().topics[0];
    moveReview(reviewKey(topic),today,today);
    assert.equal(readWorkspace().topics[0].due,"2027-01-10");
    const updated=recordReview("a","good",today);
    assert.equal(updated.due,"2027-01-05");
    assert.equal(readWorkspace().reviewMoves.length,0);
    assert.equal(readWorkspace().history.length,1);
    assert.throws(()=>recordReview("a","good",today),/already been reviewed/);
});

test("extra session consumes study capacity, persists, and cannot modify review history or interval",()=>{
    mockStorage(w({history:[{topic:"a",course:"A",date:today,rating:"good"}]}));
    const s=saveExtraSession({course:"B",title:"Practice",date:today},today);
    assert.equal(dayPlan(readWorkspace(),today).extras[0].status,"reserved");
    assert.throws(()=>saveExtraSession({course:"C",title:"Practice",date:today},today),/day is full/);
    recordExtraSession(s.id,today);
    assert.equal(readWorkspace().extraSessions[0].completed,true);
    assert.equal(readWorkspace().topics[1].due,today);
    assert.equal(readWorkspace().history.length,1);
    assert.throws(()=>recordExtraSession(s.id,today),/not available/);
    assert.throws(()=>deleteExtraSession(s.id),/cannot be deleted/);
    setDayLimit(today,3,90,today);
    const extra=saveExtraSession({course:"C",title:"Other",date:today},today);
    deleteExtraSession(extra.id);
    assert.equal(readWorkspace().extraSessions.length,1);
    assert.throws(()=>setDayLimit(today,1,90,today),/already exceed/);
});

test("moved exam prep completion records actual date; changes to scope/date remove stale overrides",()=>{
    mockStorage(w({assessments:[a("a1","A","2027-01-04",["a"])]}));
    const key=scheduledPrepItems(readWorkspace(),readWorkspace().assessments[0])[0].key;
    movePreparation(key,today,today);
    recordPreparation("a1","study",today);
    assert.equal(readWorkspace().prepHistory[0].date,today);
    assert.equal(readWorkspace().topics[0].due,today);
    assert.throws(()=>movePreparation(key,"2027-01-02",today),/Completed/);
    saveAssessment({id:"a1",course:"A",name:"Changed",kind:"quiz",date:"2027-01-05",topicIds:["a"]});
    assert.deepEqual(readWorkspace().prepMoves,[]);
    assert.equal(readWorkspace().prepHistory.length,1);
    assert.equal(scheduledPrepItems(readWorkspace(),readWorkspace().assessments[0])[0].date,"2027-01-03");
});
