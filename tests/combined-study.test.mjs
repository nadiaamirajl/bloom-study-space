import test from "node:test";
import assert from "node:assert/strict";
import { addDays, dateKey } from "../public/js/scheduler.js";
import { dayPlan, examPreparationSchedule, reviewPaused } from "../public/js/assessment-planner.js";
import { calendarDay, forecastRange } from "../public/js/calendar-planner.js";
import { readWorkspace, saveCourse, saveTopic, saveAssessment, markTopicLearned,
    recordReview, recordExamPreparation, setDefaultLimits } from "../public/js/storage.js";

test("one course schedules both regular review and UTS prep on the same date; actual Good credit avoids repeat exam prep",()=>{
    const today=dateKey(), examDate=addDays(today,14);
    let raw=JSON.stringify({courses:[],topics:[],history:[],assessments:[],prepHistory:[]});
    Object.defineProperty(globalThis,"localStorage",{configurable:true,value:{
        getItem:()=>raw,setItem:(_key,value)=>{raw=value;}
    }});
    const course=saveCourse({code:"MD2",name:"Discrete Math",colorKey:"green",strategy:"spaced"});
    const [a,b,c,d]=["Relations","Functions","Modular Arithmetic","Recursion"].map(title=>
        saveTopic({course:course.id,title,minutes:25}));
    markTopicLearned(c.id,addDays(today,-1),today);
    setDefaultLimits(2,null);
    const uts=saveAssessment({course:course.id,name:"UTS MD2",kind:"midterm",date:examDate,
        prepDays:14,prepTopicsPerBlock:2,topicIds:[a.id,b.id,c.id,d.id]});
    const initial=readWorkspace();
    const plan=dayPlan(initial,today);
    const summary=examPreparationSchedule(initial,today).summaries.get(uts.id);
    assert.equal(summary.covered,0);
    assert.equal(summary.scheduled.length,2);
    assert.equal(plan.distributed.length,1);
    assert.deepEqual(plan.distributed[0].topicIds,[a.id,b.id]);
    assert.deepEqual(plan.reviews.map(r=>r.topic.id),[c.id]);
    assert.deepEqual(plan.used,{blocks:2,minutes:75});
    const calendar=calendarDay(initial,plan,today);
    assert.equal(calendar.events.filter(e=>e.label==="Spaced review").length,1);
    assert.equal(calendar.events.filter(e=>e.label==="Exam preparation").length,1);
    // Actual review earns exam coverage plus a new SRS date.
    const updated=recordReview(c.id,"good",today);
    assert.equal(updated.interval,2);
    assert.equal(updated.due,addDays(today,2));
    const afterReview=readWorkspace();
    assert.equal(examPreparationSchedule(afterReview,today).summaries.get(uts.id).covered,1);
    const prep=dayPlan(afterReview,today).distributed[0];
    assert.deepEqual(prep.topicIds,[a.id,b.id]);
    recordExamPreparation(prep.key,today);
    const afterPrep=readWorkspace();
    const remaining=examPreparationSchedule(afterPrep,today).summaries.get(uts.id);
    assert.equal(remaining.covered,3);
    assert.equal(remaining.needed,1);
    assert.deepEqual(remaining.scheduled.flatMap(p=>p.topicIds),[d.id]);
    assert.ok(remaining.scheduled[0].date>today);
    assert.equal(afterPrep.topics.find(t=>t.id===c.id).due,addDays(today,2));
    assert.equal(afterPrep.topics.find(t=>t.id===a.id).due,addDays(today,1));
    assert.equal(dayPlan(afterPrep,today).completed.blocks,2);
    assert.equal(dayPlan(afterPrep,today).reviews.length,0);
    const forecast=forecastRange(afterPrep,addDays(today,1),examDate,today);
    assert.ok(forecast.get(addDays(today,1)).reviews.some(r=>[a.id,b.id].includes(r.topic.id)));
    assert.ok(forecast.get(addDays(examDate,-2)).prep.some(p=>p.status==="reserved"));
    assert.ok(forecast.get(addDays(examDate,-1)).prep.some(p=>p.status==="reserved"));
    assert.ok([...forecast.values()].every(p=>p.used.blocks<=2));
    // Changing strategy is a review policy change, not an exam scope change.
    saveCourse({...course,strategy:"exam-focused"});
    const focused=readWorkspace();
    assert.equal(dayPlan(focused,addDays(today,1)).reviews.length,0);
    assert.equal(examPreparationSchedule(focused,today).summaries.get(uts.id).covered,3);
    assert.deepEqual(focused.assessments[0].topicIds,[a.id,b.id,c.id,d.id]);
    saveCourse({...course,strategy:"longterm"});
    const longterm=readWorkspace();
    assert.equal(reviewPaused(longterm,longterm.topics[0],addDays(examDate,1)),false);
    saveCourse({...course,strategy:"spaced"});
    const spaced=readWorkspace();
    assert.equal(reviewPaused(spaced,spaced.topics[0],addDays(examDate,1)),true);
    assert.equal(spaced.history.length,1);
    assert.equal(spaced.prepHistory.length,1);
});
