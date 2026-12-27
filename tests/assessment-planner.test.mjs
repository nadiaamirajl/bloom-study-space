import test from "node:test";
import assert from "node:assert/strict";
import { dayPlan, idealBeforeExam, nextGoal, reviewPaused, prepItems, prepStatus } from "../public/js/assessment-planner.js";
import { readWorkspace, saveCourse, saveTopic, saveAssessment, recordReview, recordPreparation, setDeadlineCompleted, deleteTopic, deleteCourse, deleteAssessment } from "../public/js/storage.js";

const c = (id, strategy="spaced") => ({id, code:id, strategy});
const t = (id, course, due="2027-01-01") => ({
    id, course, title:id, learned:"2026-12-30", due, interval:4, reviews:1, mastery:2
});
const a = (id, course, date, kind="quiz", topicIds=[]) => ({id, course, date, kind, name:id, topicIds});
const w = (courses, topics, assessments, extra={}) => ({courses, topics, assessments, history:[], prepHistory:[], ...extra});

test("manual mapping applies H-2/H-1 only to exams; assessment scopes are disjoint when selected", () => {
    const ws=w([c("DDP")],[t("oop","DDP"),t("gui","DDP")],[
        a("uts","DDP","2027-01-12","midterm",["oop"]),
        a("uas","DDP","2027-02-12","final",["gui"]),
        a("deadline","DDP","2027-01-12","assignment",[]),
        a("preclass","DDP","2027-01-12","preclass",[])
    ]);
    assert.equal(nextGoal(ws,ws.topics[0],"2027-01-01").id,"uts");
    assert.equal(nextGoal(ws,ws.topics[1],"2027-01-01").id,"uas");
    assert.deepEqual(prepItems(ws.assessments[0]).map(i=>i.date),["2027-01-10","2027-01-11"]);
    assert.equal(prepItems(ws.assessments[2]).length,0);
    assert.equal(prepItems(ws.assessments[3]).length,0);
});

test("required H-1/H-2 reservations precede regular reviews, conflict remains visible", () => {
    const ws=w([c("A"),c("B"),c("C"),c("D")],[t("ta","A"),t("tb","B"),t("tc","C"),t("td","D")],[
        a("examA","A","2027-01-02","quiz",["ta"]),
        a("examB","B","2027-01-03","quiz",["tb"]),
        a("examC","C","2027-01-03","final",["tc"])
    ]);
    const plan=dayPlan(ws,"2027-01-01");
    assert.deepEqual(plan.used,{blocks:2,minutes:75});
    assert.deepEqual(plan.prep.map(g=>[g.course,g.status]),[["A","reserved"],["B","reserved"],["C","conflict"]]);
    assert.deepEqual(plan.reviews,[]);
    assert.deepEqual(plan.deferred.map(r=>r.topic.course).sort(),["A","B","C","D"]);
    assert.equal(prepStatus(ws,prepItems(ws.assessments[2])[0],"2027-01-01"),"conflict");
});

test("same-course exam prep shares one block but sums minutes; unknown scope still reserves prep", () => {
    const ws=w([c("A"),c("B"),c("C")],[t("a","A"),t("b","B")],[
        a("a1","A","2027-01-02","quiz",[]),
        a("a2","A","2027-01-03","quiz",["a"]),
        a("b1","B","2027-01-03","final",["b"])
    ],{studyLimits:{blocks:2,minutes:90}});
    const plan=dayPlan(ws,"2027-01-01");
    assert.equal(plan.prep.length,2);
    assert.equal(plan.prep[0].items.length,2);
    assert.equal(plan.prep[0].items[0].mapped,false);
    assert.equal(plan.prep[0].minutes,75);
    assert.equal(plan.prep[0].status,"reserved");
    assert.equal(plan.prep[1].status,"conflict");
    assert.deepEqual(plan.used,{blocks:1,minutes:75});
    assert.equal(plan.reviews.length,0);
});

test("exam target is distinct from ideal SRS date; strategies and unknown scope preserve progress", () => {
    const topic=t("ta","A","2027-01-20");
    const ws=w([c("A")],[topic],[a("exam","A","2027-01-06","midterm",["ta"])]);
    assert.equal(idealBeforeExam(ws,topic,"2027-01-03"),"2027-01-03");
    assert.equal(topic.due,"2027-01-20");
    assert.equal(dayPlan(ws,"2027-01-03").distributed.length,1);
    assert.equal(dayPlan(ws,"2027-01-03").reviews.length,0);
    assert.equal(idealBeforeExam(ws,topic,"2027-01-04"),"2027-01-03");
    assert.equal(reviewPaused(ws,topic,"2027-01-07"),true);
    ws.assessments.push(a("later","A","2027-02-01","final",[]));
    assert.equal(reviewPaused(ws,topic,"2027-01-07"),false);
    ws.courses[0].strategy="exam-focused";
    assert.equal(reviewPaused(ws,topic,"2027-01-03"),true);
    assert.equal(dayPlan(ws,"2027-01-04").prep.length,1);
    ws.courses[0].strategy="longterm";
    assert.equal(reviewPaused(ws,topic,"2027-01-07"),false);
});

test("completed work counts toward today's blocks and time budget", () => {
    const ws=w([c("A"),c("B"),c("C")],[t("a","A")],[
        a("examB","B","2027-01-03","quiz",[]),
        a("examC","C","2027-01-03","quiz",[])
    ],{history:[{topic:"a",date:"2027-01-01",course:"A"}]});
    const plan=dayPlan(ws,"2027-01-01");
    assert.deepEqual(plan.used,{blocks:2,minutes:70});
    assert.deepEqual(plan.completed,{blocks:1,minutes:25});
    assert.equal(plan.prep[1].status,"conflict");
});

test("storage migration, CRUD, scope validation, early review, prep completion, deadlines and cleanup", () => {
    const key="bloom-study-space.workspace.v1";
    const initial={courses:[{id:"A",code:"A",name:"A",colorKey:"purple"}],
        topics:[t("ta","A","2027-01-20")],history:[]};
    const stored=new Map([[key,JSON.stringify(initial)]]);
    Object.defineProperty(globalThis,"localStorage",{value:{
        getItem:k=>stored.get(k)??null,
        setItem:(k,v)=>stored.set(k,v)
    },configurable:true});

    assert.equal(readWorkspace().courses[0].strategy,"spaced");
    assert.deepEqual(readWorkspace().assessments,[]);
    assert.deepEqual(readWorkspace().prepHistory,[]);
    const extra=saveCourse({name:"Course B",code:"B",colorKey:"blue"});
    const other=saveTopic({course:extra.id,title:"B topic"});
    assert.throws(()=>saveAssessment({course:"A",name:"Midterm",kind:"midterm",date:"2027-01-06",topicIds:[other.id]}),/chosen course/);
    const exam=saveAssessment({course:"A",name:"Quiz",kind:"quiz",date:"2027-01-06",topicIds:["ta"]});
    const deadline=saveAssessment({course:"A",name:"Project",kind:"assignment",date:"2027-01-05"});
    setDeadlineCompleted(deadline.id,true);
    assert.equal(readWorkspace().assessments.find(a=>a.id===deadline.id).completed,true);
    const review=recordReview("ta","good","2027-01-03");
    assert.equal(review.due,"2027-01-11");
    assert.equal(review.interval,8);
    recordPreparation(exam.id,"study","2027-01-04");
    assert.throws(()=>recordPreparation(exam.id,"study","2027-01-04"),/already completed/);
    assert.equal(readWorkspace().topics.find(t=>t.id==="ta").due,"2027-01-11");
    const unmapped=saveAssessment({course:extra.id,name:"Other quiz",kind:"quiz",date:"2027-01-06",topicIds:[]});
    assert.throws(()=>recordPreparation(unmapped.id,"study","2027-01-04"),/Map the tested topics/);
    deleteTopic("ta");
    assert.deepEqual(readWorkspace().assessments.find(a=>a.id===exam.id).topicIds,[]);
    deleteAssessment(exam.id);
    assert.equal(readWorkspace().prepHistory.length,1);
    deleteCourse("A");
    assert.equal(readWorkspace().prepHistory.length,0);
    assert.equal(readWorkspace().assessments.some(a=>a.course==="A"),false);
});
