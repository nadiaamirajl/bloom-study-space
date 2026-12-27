import test from "node:test";
import assert from "node:assert/strict";
import { addDays } from "../public/js/scheduler.js";
import { dayPlan, examPreparationSchedule, scheduledPrepItems, reviewKey } from "../public/js/assessment-planner.js";
import { examTaskDefinitions, coveredExamTopics, pendingExamTasks } from "../public/js/exam-preparation.js";
import { forecastRange, calendarDay, movePrepPlan, moveReviewPlan, setDayLimitsPlan } from "../public/js/calendar-planner.js";
import { readWorkspace, saveAssessment, recordExamPreparation, recordReview, saveExtraSession, resetPreparation } from "../public/js/storage.js";

const today="2027-01-01";
const course=(id,strategy="exam-focused")=>({id,code:id,name:id,colorKey:"green",strategy});
const topic=(id,course="A",minutes=25,learned=false)=>({id,course,title:id,minutes,
    learned:learned?"2026-12-20":null,due:learned?"2027-01-01":null,interval:4,mastery:0,reviews:0,lastReview:null,lastRating:null});
const exam=(id,course,date,topicIds,kind="midterm",settings={})=>({id,course,name:id,date,kind,topicIds,...settings});
const ws=(extra={})=>({courses:[course("A"),course("B"),course("C","spaced")],topics:Array.from({length:12},(_,i)=>topic("a"+(i+1))),
    assessments:[],history:[],prepHistory:[],extraSessions:[],dayLimits:[],reviewMoves:[],prepMoves:[],...extra});
const allA=Array.from({length:12},(_,i)=>"a"+(i+1));
const done=(plan,assessment)=>plan.summaries.get(assessment);
function mockStorage(workspace) {
    let raw=JSON.stringify(workspace);
    Object.defineProperty(globalThis,"localStorage",{configurable:true,value:{
        getItem:()=>raw,setItem:(_key,value)=>{raw=value;}
    }});
    return ()=>JSON.parse(raw);
}

test("H-14 distributes six two-topic sessions before the H-1 final review; quiz remains H-2/H-1 only",()=>{
    const w=ws({assessments:[exam("mid","A","2027-01-15",allA),exam("quiz","B","2027-01-04",[],"quiz")]});
    const schedule=examPreparationSchedule(w,today);
    const result=done(schedule,"mid");
    assert.equal(result.start,today);
    assert.equal(result.needed,6);
    assert.equal(result.scheduled.length,6);
    assert.equal(result.unscheduled.length,0);
    assert.equal(result.scheduled[0].date,today);
    assert.ok(result.scheduled.every(s=>s.date<"2027-01-14" && s.minutes===50));
    assert.equal(new Set(result.scheduled.map(s=>s.date)).size,6);
    assert.deepEqual(result.scheduled.flatMap(s=>s.topicIds).sort(),allA.sort());
    assert.equal(schedule.summaries.has("quiz"),false);
    const plans=forecastRange(w,today,"2027-01-15",today);
    assert.equal(plans.get("2027-01-02").prep[0].items[0].stage,"study");
    assert.equal(plans.get("2027-01-03").prep[0].items[0].stage,"review");
    assert.equal(plans.get("2027-01-13").prep.some(g=>g.items.some(i=>i.assessmentId==="mid"&&i.stage==="study")),true);
    assert.ok([...plans.values()].every(p=>p.used.blocks<=2));
    assert.ok([...plans.values()].some(p=>p.prep.some(g=>g.course==="B")&&p.distributed.length));
    assert.equal(w.prepHistory.length,0);
});

test("overlapping major assessments share capacity, deadlines and unmapped exam does not pretend to have coverage",()=>{
    const b=Array.from({length:8},(_,i)=>topic("b"+i,"B"));
    const w=ws({topics:[...ws().topics,...b],
        assessments:[exam("mid","A","2027-01-10",allA),exam("final","B","2027-01-12",b.map(t=>t.id),"final"),
            exam("empty","C","2027-01-09",[],"midterm")]});
    const result=examPreparationSchedule(w,today);
    assert.equal(done(result,"mid").scheduled.length,6);
    assert.equal(done(result,"final").scheduled.length,4);
    assert.equal(done(result,"empty").totalTopics,0);
    const plans=forecastRange(w,today,"2027-01-12",today);
    const keys=[...plans.values()].flatMap(p=>p.distributed.filter(d=>d.status==="reserved").map(d=>d.key));
    assert.equal(keys.length,10);
    assert.equal(new Set(keys).size,10);
    assert.ok([...plans.values()].every(p=>p.used.blocks<=2));
    assert.ok(done(result,"mid").scheduled.every(t=>t.date<"2027-01-09"));
    assert.ok(done(result,"final").scheduled.every(t=>t.date<"2027-01-11"));
});

test("shortfall reports exact unscheduled groups and responds to increased capacity",()=>{
    const w=ws({studyLimits:{blocks:1,minutes:null},
        assessments:[exam("mid","A","2027-01-04",allA,"midterm",{prepDays:3})]});
    const short=done(examPreparationSchedule(w,today),"mid");
    assert.equal(short.scheduled.length,1);
    assert.equal(short.unscheduled.length,5);
    const more=setDayLimitsPlan(w,today,6,null,today);
    const improved=done(examPreparationSchedule(more,today),"mid");
    assert.equal(improved.scheduled.length,6);
    assert.equal(improved.unscheduled.length,0);
    const capped={...w,studyLimits:{blocks:6,minutes:30}};
    assert.equal(done(examPreparationSchedule(capped,today),"mid").scheduled.length,0);
});

test("changing start period and topics per session changes schedule; dates are validated and saved",()=>{
    mockStorage(ws());
    const a=saveAssessment({course:"A",name:"UTS",kind:"midterm",date:"2027-01-20",topicIds:allA,prepDays:7,prepTopicsPerBlock:3});
    assert.equal(a.prepDays,7);
    assert.equal(a.prepTopicsPerBlock,3);
    const result=examPreparationSchedule(readWorkspace(),today).summaries.get(a.id);
    assert.equal(result.start,"2027-01-13");
    assert.equal(result.needed,4);
    assert.ok(result.scheduled.every(s=>s.date>="2027-01-13"));
    assert.throws(()=>saveAssessment({course:"A",name:"Invalid",kind:"final",date:"2027-01-20",prepDays:2}),/3 and 60/);
    assert.throws(()=>saveAssessment({course:"A",name:"Invalid",kind:"final",date:"2027-01-20",prepTopicsPerBlock:4}),/1 to 3/);
});

test("recent actual Good/Easy credit removes only covered topics; Hard and forecast do not count",()=>{
    const a=exam("mid","A","2027-01-15",["a","b","c","d"]);
    const w=ws({topics:[topic("a"),topic("b"),topic("c"),topic("d")],
        assessments:[a],history:[{topic:"a",date:today,rating:"good"},
            {topic:"b",date:today,rating:"hard"},{topic:"c",date:"2026-12-31",rating:"easy"}]});
    assert.deepEqual([...coveredExamTopics(w,a,today)],["a"]);
    const remaining=pendingExamTasks(w,a,today);
    assert.equal(remaining.length,2);
    assert.equal(remaining[0].minutes,25);
    assert.deepEqual(remaining.flatMap(t=>t.topicIds),["b","c","d"]);
    const before=structuredClone(w);
    forecastRange(w,today,"2027-01-15",today);
    assert.deepEqual(w,before);
});

test("recording distributed prep counts each block, starts first learning, preserves existing intervals and removes only that pending group",()=>{
    const w=ws({topics:[topic("a"),topic("b","A",25,true),topic("c")],
        assessments:[exam("mid","A","2027-01-15",["a","b","c"])]});
    mockStorage(w);
    const first=dayPlan(readWorkspace(),today).distributed[0];
    assert.deepEqual(first.topicIds,["a","b"]);
    const old=readWorkspace().topics[1].due;
    recordExamPreparation(first.key,today);
    const updated=readWorkspace();
    assert.equal(updated.topics[0].learned,today);
    assert.equal(updated.topics[0].due,"2027-01-02");
    assert.equal(updated.topics[1].due,old);
    assert.equal(updated.history.length,0);
    assert.equal(updated.prepHistory[0].minutes,50);
    assert.equal(done(examPreparationSchedule(updated,today),"mid").covered,2);
    assert.equal(dayPlan(updated,today).completed.blocks,1);
    assert.equal(dayPlan(updated,today).completed.minutes,50);
    assert.throws(()=>recordExamPreparation(first.key,today),/not available/);
    const events=calendarDay(updated,dayPlan(updated,today),today).events;
    assert.equal(events.filter(e=>e.status==="completed").length,1);
    assert.deepEqual(events.find(e=>e.status==="completed").topics,["a","b"]);
});

test("same-day distributed preparation suppresses automatic duplicate SRS; manual review can instead fulfil coverage",()=>{
    const w=ws({courses:[course("A","spaced"),course("B")],
        topics:[topic("a","A",25,true),topic("b","A",25,true)],
        assessments:[exam("mid","A","2027-01-15",["a","b"])]});
    assert.equal(dayPlan(w,today).distributed.length,1);
    assert.equal(dayPlan(w,today).reviews.length,0);
    const pinned=moveReviewPlan(w,reviewKey(w.topics[0]),today,today);
    mockStorage(pinned);
    assert.ok(dayPlan(readWorkspace(),today).reviews.some(r=>r.topic.id==="a"));
    recordReview("a","good",today);
    const sum=done(examPreparationSchedule(readWorkspace(),today),"mid");
    assert.equal(sum.covered,1);
    assert.deepEqual(sum.scheduled.flatMap(t=>t.topicIds),["b"]);
});

test("manual preparation move persists, cannot be displaced by extra study, and resets to automatic date",()=>{
    const w=ws({topics:[topic("a"),topic("b"),topic("c"),topic("d")],studyLimits:{blocks:1,minutes:null},
        assessments:[exam("mid","A","2027-01-15",["a","b","c","d"])]});
    const first=done(examPreparationSchedule(w,today),"mid").scheduled[0];
    const target="2027-01-05";
    const moved=movePrepPlan(w,first.key,target,today);
    assert.equal(moved.prepMoves[0].date,target);
    assert.equal(done(examPreparationSchedule(moved,today),"mid").scheduled.find(s=>s.key===first.key).date,target);
    assert.throws(()=>movePrepPlan(moved,first.key,"2027-01-14",today),/before final review/);
    mockStorage(moved);
    assert.throws(()=>saveExtraSession({course:"B",title:"Clash",date:target,minutes:10},today),/day is full/);
    resetPreparation(first.key,today);
    assert.equal(readWorkspace().prepMoves.length,0);
    assert.equal(done(examPreparationSchedule(readWorkspace(),today),"mid").scheduled[0].date,today);
});

test("missing a planned session automatically reschedules if possible without writing fake history",()=>{
    const w=ws({assessments:[exam("mid","A","2027-01-15",allA)]});
    const tomorrow=addDays(today,1);
    const first=done(examPreparationSchedule(w,today),"mid");
    assert.ok(first.scheduled.some(s=>s.date===today));
    const next=done(examPreparationSchedule(w,tomorrow),"mid");
    assert.equal(next.needed,first.needed);
    assert.ok(next.scheduled.every(s=>s.date>=tomorrow));
    assert.equal(w.prepHistory.length,0);
});

test("group duration never exceeds 180 minutes and individual user topic estimates are summed",()=>{
    const a=exam("mid","A","2027-01-15",["a","b","c"],"midterm",{prepTopicsPerBlock:3});
    const w=ws({topics:[topic("a","A",120),topic("b","A",90),topic("c","A",50)],assessments:[a]});
    assert.equal(examTaskDefinitions(w,a).length,2);
    assert.deepEqual(pendingExamTasks(w,a,today).map(t=>t.minutes),[120,140]);
});

test("older completed preparation history is retained across exam scope edits while deleted topics stop generating jobs",()=>{
    const a=exam("mid","A","2027-01-15",["a","b"]);
    mockStorage(ws({topics:[topic("a"),topic("b"),topic("c")],assessments:[a]}));
    const task=dayPlan(readWorkspace(),today).distributed[0];
    recordExamPreparation(task.key,today);
    saveAssessment({...a,topicIds:["a","c"]});
    const w=readWorkspace();
    assert.equal(w.prepHistory.length,1);
    const summary=done(examPreparationSchedule(w,today),"mid");
    assert.equal(summary.covered,1);
    assert.deepEqual(summary.scheduled.flatMap(t=>t.topicIds),["c"]);
});
