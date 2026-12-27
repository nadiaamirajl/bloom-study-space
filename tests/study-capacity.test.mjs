import test from "node:test";
import assert from "node:assert/strict";
import { dayPlan, idealBeforeExam, reviewKey } from "../public/js/assessment-planner.js";
import { forecastRange, calendarDay, moveReviewPlan, setDayLimitsPlan, resetDayLimitsPlan } from "../public/js/calendar-planner.js";
import { dayLimits, completedUsage, defaultStudyLimits, formatBudgetMinutes } from "../public/js/study-capacity.js";
import { readWorkspace, saveTopic, saveExtraSession, recordReview, recordPreparation,
    setDefaultLimits, setDayLimit, resetDayLimit } from "../public/js/storage.js";

const today = "2027-01-01";
const c = id => ({ id, code:id, name:id, colorKey:"green", strategy:"longterm" });
const t = (id, course="A", minutes=25, due=today) => ({
    id, course, title:id, minutes, due, learned:"2026-12-25",
    interval:4, mastery:2, reviews:1, lastReview:"2026-12-28", lastRating:"good"
});
const a = (id, date, topicIds=["a"], course="A") => ({id, course, name:id, date, kind:"quiz", topicIds});
const w = (extra={}) => ({
    courses:[c("A"),c("B")], topics:[t("a"),t("b"),t("c")], assessments:[],
    history:[], prepHistory:[], extraSessions:[], dayLimits:[], reviewMoves:[], prepMoves:[], ...extra
});
function mockStorage(workspace) {
    let raw = JSON.stringify(workspace);
    Object.defineProperty(globalThis,"localStorage",{configurable:true,value:{
        getItem:()=>raw, setItem:(_key,value)=>{raw=value;}
    }});
    return ()=>JSON.parse(raw);
}

test("three topics of the same course are three separate blocks; default is two blocks without a time budget",()=>{
    const ws=w();
    const plan=dayPlan(ws,today);
    assert.deepEqual(plan.limits,{blocks:2,minutes:null});
    assert.deepEqual(plan.used,{blocks:2,minutes:50});
    assert.deepEqual(plan.deferred.map(r=>r.topic.id),["c"]);
    const next=forecastRange(ws,today,"2027-01-02",today);
    assert.deepEqual(next.get("2027-01-02").reviews.map(r=>r.topic.id),["c"]);
});

test("minutes can limit reviews even when a block remains; smaller eligible sessions can fit",()=>{
    const ws=w({topics:[t("a","A",60),t("b","A",45),t("c","B",25)],studyLimits:{blocks:2,minutes:90}});
    const plan=dayPlan(ws,today);
    assert.deepEqual(plan.reviews.map(r=>r.topic.id),["a","c"]);
    assert.deepEqual(plan.used,{blocks:2,minutes:85});
    assert.deepEqual(plan.deferred.map(r=>r.topic.id),["b"]);
    const capped=setDayLimitsPlan(ws,today,3,60,today);
    assert.deepEqual(dayPlan(capped,today).used,{blocks:1,minutes:60});
    assert.equal(dayPlan(capped,today).deferred.length,2);
});

test("H-2 requires a 45-minute reservation and H-1 requires 30; deadlines do not consume budget",()=>{
    const ws=w({assessments:[a("quiz","2027-01-03"),{...a("assignment",today),kind:"assignment"}]});
    const first=dayPlan(ws,today);
    assert.equal(first.prep[0].items[0].minutes,45);
    assert.deepEqual(first.used,{blocks:2,minutes:70});
    assert.equal(first.reviews.length,1);
    const next=dayPlan(ws,"2027-01-02");
    assert.equal(next.prep[0].items[0].minutes,30);
    assert.equal(calendarDay(ws,first,today).events.filter(e=>e.type==="assessment").length,1);
});

test("required prep conflict is visible and blocks ordinary allocation even with unused minutes",()=>{
    const ws=w({assessments:[a("quiz","2027-01-03")], studyLimits:{blocks:2,minutes:30}});
    const plan=dayPlan(ws,today);
    assert.equal(plan.prep[0].status,"conflict");
    assert.deepEqual(plan.used,{blocks:0,minutes:0});
    assert.deepEqual(plan.reviews,[]);
    assert.equal(plan.deferred.length,3);
});

test("same-course prep group sums minutes, and individually completing members never double-counts a block",()=>{
    const ws=w({topics:[t("a","A",15),t("b","B",15)],
        assessments:[a("quiz1","2027-01-02"),a("quiz2","2027-01-03")]});
    mockStorage(ws);
    assert.deepEqual(dayPlan(readWorkspace(),today).used,{blocks:2,minutes:90});
    recordPreparation("quiz1","review",today);
    const half=dayPlan(readWorkspace(),today);
    assert.deepEqual(half.completed,{blocks:1,minutes:30});
    assert.deepEqual(half.used,{blocks:2,minutes:90});
    assert.equal(half.prep[0].pendingMinutes,45);
    recordPreparation("quiz2","study",today);
    const all=dayPlan(readWorkspace(),today);
    assert.deepEqual(all.completed,{blocks:1,minutes:75});
    assert.deepEqual(all.used,{blocks:2,minutes:90});
    assert.equal(all.prep[0].status,"completed");
    assert.equal(readWorkspace().prepHistory.length,2);
});

test("completed history consumes snapshot minutes, not edited duration; completed work remains visible above a new default",()=>{
    const ws=w({topics:[t("a","A",35),t("b","A",60)]});
    mockStorage(ws);
    const updated=recordReview("a","good",today);
    assert.equal(updated.due,"2027-01-09");
    saveTopic({id:"a",course:"A",title:"Rename",minutes:10});
    const snapshot=readWorkspace().history[0];
    assert.equal(snapshot.minutes,35);
    assert.deepEqual(dayPlan(readWorkspace(),today).completed,{blocks:1,minutes:35});
    setDefaultLimits(1,25);
    const plan=dayPlan(readWorkspace(),today);
    assert.equal(plan.overLimit,true);
    assert.equal(plan.reviews.length,0);
    assert.deepEqual(plan.used,{blocks:1,minutes:35});
    assert.throws(()=>setDayLimit(today,1,30,today),/already exceed/);
    assert.throws(()=>resetDayLimit(today,today),/already exceeds/);
});

test("default and dated limits persist independently; reset falls back to defaults",()=>{
    const ws=w();
    mockStorage(ws);
    setDefaultLimits(3,100);
    setDayLimit(today,1,45,today);
    assert.deepEqual(dayLimits(readWorkspace(),today),{blocks:1,minutes:45});
    assert.deepEqual(dayLimits(readWorkspace(),"2027-01-02"),{blocks:3,minutes:100});
    resetDayLimit(today,today);
    assert.deepEqual(dayLimits(readWorkspace(),today),{blocks:3,minutes:100});
    assert.throws(()=>setDefaultLimits(0,90),/1 and 10/);
    assert.throws(()=>setDayLimit(today,2,601,today),/5 and 600/);
});

test("legacy workspace migration keeps IDs, review dates, intervals and history; estimates missing minutes",()=>{
    const original=w({topics:[{...t("a"),minutes:undefined}], history:[{topic:"a",date:"2026-12-30",rating:"good"}],
        prepHistory:[{key:"old",course:"B",date:"2026-12-31",stage:"study"}],
        extraSessions:[{id:"extra",course:"B",title:"Old session",date:"2026-12-31",completed:true}],
        dayLimits:[{date:today,limit:4}]});
    const raw=mockStorage(original);
    const migrated=readWorkspace();
    assert.equal(migrated.topics[0].id,"a");
    assert.equal(migrated.topics[0].due,today);
    assert.equal(migrated.topics[0].interval,4);
    assert.equal(migrated.topics[0].minutes,25);
    assert.equal(migrated.history[0].minutes,25);
    assert.equal(migrated.prepHistory[0].minutes,45);
    assert.equal(migrated.extraSessions[0].minutes,25);
    assert.deepEqual(migrated.dayLimits,[{date:today,blocks:4,minutes:null}]);
    assert.equal(raw().topics[0].minutes,undefined); // reading never overwrites the stored workspace
    const usage=completedUsage(migrated,"2026-12-31");
    assert.equal(usage.blocks,2);
    assert.equal(usage.minutes,70);
});

test("manual reallocation respects both budgets and a new extra cannot displace a manual reservation",()=>{
    const ws=w({topics:[t("a","A",60),t("b","B",45)],studyLimits:{blocks:2,minutes:90}});
    const moved=moveReviewPlan(ws,reviewKey(ws.topics[0]),today,today);
    assert.throws(()=>moveReviewPlan(moved,reviewKey(ws.topics[1]),today,today),/day is full/);
    mockStorage(moved);
    assert.throws(()=>saveExtraSession({course:"A",title:"Too long",date:today,minutes:35},today),/day is full/);
    const extra=saveExtraSession({course:"A",title:"Fits",date:today,minutes:30},today);
    const plan=dayPlan(readWorkspace(),today);
    assert.equal(extra.minutes,30);
    assert.deepEqual(plan.used,{blocks:2,minutes:90});
    assert.equal(plan.reviews[0].topic.id,"a");
    assert.equal(plan.extras[0].status,"reserved");
});

test("a deferred H-3 exam target stays eligible until the exam; recent Good or Easy keeps the ordinary due date",()=>{
    const ws=w({topics:[t("a","A",25,"2027-01-20")],assessments:[a("quiz","2027-01-04")]});
    assert.equal(idealBeforeExam(ws,ws.topics[0],today),today);
    assert.equal(idealBeforeExam(ws,ws.topics[0],"2027-01-02"),today);
    const limited=setDayLimitsPlan(ws,today,1,20,today);
    const forecast=forecastRange(limited,today,"2027-01-03",today);
    assert.equal(forecast.get(today).reviews.length,0);
    assert.equal(forecast.get("2027-01-02").reviews[0].topic.id,"a");
    assert.equal(ws.topics[0].due,"2027-01-20");
    const recent={...ws.topics[0],lastReview:today,lastRating:"easy"};
    assert.equal(idealBeforeExam(ws,recent,"2027-01-02"),"2027-01-20");
});

test("past calendars show only completed capacity, not unfinished prep or reviews as booked",()=>{
    const ws=w({assessments:[a("quiz","2027-01-01")], history:[{topic:"b",course:"A",date:"2026-12-30",minutes:40}]});
    const historical=forecastRange(ws,"2026-12-30","2026-12-30",today).get("2026-12-30");
    assert.equal(historical.prep[0].status,"missed");
    assert.deepEqual(historical.used,{blocks:1,minutes:40});
    assert.equal(historical.reviews.length,0);
});

test("legacy history prevents scheduling a second review for a topic already reviewed today",()=>{
    const ws=w({topics:[t("a")],history:[{topic:"a",course:"A",date:today,minutes:25}]});
    const plan=dayPlan(ws,today);
    assert.deepEqual(plan.reviews,[]);
    assert.deepEqual(plan.used,{blocks:1,minutes:25});
});

test("optional minutes allow long reviews but still enforce block limits and display an estimate",()=>{
    const ws=w({topics:[t("a","A",60),t("b","A",45),t("c","B",25)]});
    const flexible=dayPlan(ws,today);
    assert.deepEqual(flexible.used,{blocks:2,minutes:105});
    assert.equal(flexible.deferred.length,1);
    assert.equal(flexible.overLimit,false);
    assert.equal(formatBudgetMinutes(flexible.used,flexible.limits),"105 min planned");
    const capped=dayPlan(setDayLimitsPlan(ws,today,2,90,today),today);
    assert.deepEqual(capped.used,{blocks:2,minutes:85});
    assert.equal(formatBudgetMinutes(capped.used,capped.limits),"85/90 min");
});

test("existing numeric budgets stay enabled; explicit null overrides and default resets persist",()=>{
    mockStorage(w({studyLimits:{blocks:2,minutes:90},dayLimits:[{date:today,blocks:3,minutes:60}]}));
    assert.deepEqual(defaultStudyLimits(readWorkspace()),{blocks:2,minutes:90});
    assert.deepEqual(dayLimits(readWorkspace(),today),{blocks:3,minutes:60});
    setDayLimit(today,3,null,today);
    assert.deepEqual(dayLimits(readWorkspace(),today),{blocks:3,minutes:null});
    assert.equal(dayLimits(readWorkspace(),"2027-01-02").minutes,90);
    resetDayLimit(today,today);
    assert.equal(dayLimits(readWorkspace(),today).minutes,90);
    setDefaultLimits(2,null);
    assert.equal(dayLimits(readWorkspace(),today).minutes,null);
    setDayLimit(today,3,60,today);
    assert.equal(dayLimits(readWorkspace(),today).minutes,60);
    assert.equal(dayLimits(readWorkspace(),"2027-01-02").minutes,null);
    resetDayLimit(today,today);
    assert.equal(dayLimits(readWorkspace(),today).minutes,null);
    assert.throws(()=>setDefaultLimits(2,0),/5 and 600/);
});

test("completed minutes do not prevent flexible daily limits or resetting to flexible defaults",()=>{
    mockStorage(w({topics:[t("a","A",120),t("b","B",60)]}));
    recordReview("a","good",today);
    setDayLimit(today,2,null,today);
    assert.deepEqual(dayPlan(readWorkspace(),today).used,{blocks:2,minutes:180});
    assert.throws(()=>setDayLimit(today,2,90,today),/already exceed/);
    resetDayLimit(today,today);
    assert.equal(dayPlan(readWorkspace(),today).overLimit,false);
    assert.equal(readWorkspace().history[0].minutes,120);
});

test("flexible budgets still reserve exam preparation and protect manual reservations and extra sessions",()=>{
    const ws=w({topics:[t("a","A",100),t("b","B",60)],
        assessments:[a("quiz","2027-01-03")]});
    const plan=dayPlan(ws,today);
    assert.equal(plan.prep[0].status,"reserved");
    assert.deepEqual(plan.used,{blocks:2,minutes:145});
    const manual=moveReviewPlan(ws,reviewKey(ws.topics[0]),today,today);
    mockStorage(manual);
    assert.throws(()=>saveExtraSession({course:"B",title:"No third block",date:today,minutes:5},today),/day is full/);
    assert.equal(dayPlan(readWorkspace(),today).reviews[0].topic.id,"a");
    mockStorage(w({topics:[]}));
    saveExtraSession({course:"A",title:"Long study",date:today,minutes:100},today);
    assert.deepEqual(dayPlan(readWorkspace(),today).used,{blocks:1,minutes:100});
    assert.equal(dayPlan(readWorkspace(),today).overLimit,false);
});
