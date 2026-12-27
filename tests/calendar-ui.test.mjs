import test from "node:test";
import assert from "node:assert/strict";
import { addDays, dateKey } from "../public/js/scheduler.js";
import { weekStart } from "../public/js/calendar-planner.js";

test("calendar wiring renders cards and saves a simulated drag/drop, extra session, day limit and review", async () => {
    const today = dateKey();
    const week = weekStart(addDays(today,7));
    const source = addDays(week,1);
    const target = addDays(week,2);
    let raw = JSON.stringify({
        courses:[{id:"A",code:"A",name:"Test course",colorKey:"green",strategy:"longterm"}],
        topics:[{id:"a",course:"A",title:"Test topic",learned:addDays(today,-4),
            due:source,lastReview:addDays(today,-2),reviews:1,interval:4,mastery:2}],
        assessments:[],history:[],prepHistory:[]
    });

    const stub = () => ({
        listeners:{}, innerHTML:"", textContent:"", open:false,
        addEventListener(name, fn) { this.listeners[name]=fn; },
        querySelector() { return {focus(){}}; },
        querySelectorAll() { return []; },
        showModal() { this.open=true; },
        close() { this.open=false; this.listeners.close?.(); }
    });
    const ids = ["calendar-view","calendar-editor","calendar-editor-form","calendar-fields",
        "calendar-error","calendar-editor-title","calendar-submit","cancel-calendar",
        "calendar-minute-field","calendar-minutes"];
    const nodes = new Map(ids.map(id=>[id,stub()]));
    let formValues = {};
    const globals = {
        document:{getElementById:id=>nodes.get(id)},
        localStorage:{getItem:()=>raw,setItem:(_key,value)=>{raw=value;}},
        FormData:class {get(name){return formValues[name]??null;}},
        confirm:()=>true,
        alert:message=>{throw new Error(message);}
    };
    for (const [name,value] of Object.entries(globals)) Object.defineProperty(globalThis,name,{value,configurable:true});
    const {renderCalendar} = await import("../public/js/calendar.js");
    const view=nodes.get("calendar-view"), form=nodes.get("calendar-editor-form"), fields=nodes.get("calendar-fields");
    const editor=nodes.get("calendar-editor");
    const trigger = (node,name,selector,dataset,extra={})=>node.listeners[name]({
        target:{closest:s=>s===selector?{dataset,classList:{add(){},remove(){}}}:null},
        preventDefault(){}, ...extra
    });
    const submit = values => { formValues=values; form.listeners.submit({preventDefault(){}}); };
    const cardId = title => {
        const button = [...view.innerHTML.matchAll(/<button class="calendar-event[\s\S]*?<\/button>/g)]
            .find(match => match[0].includes(title));
        assert.ok(button,"Rendered calendar card: "+title);
        return button[0].match(/data-event="(\d+)"/)[1];
    };
    const state = ()=>JSON.parse(raw);

    renderCalendar();
    assert.match(view.innerHTML,/Weekly study plan/);
    view.listeners.change({target:{id:"calendar-jump",value:source}});
    const id=cardId("Test topic");
    const transfer={setData(){},effectAllowed:"",dropEffect:""};
    trigger(view,"dragstart","button[data-event]",{event:id},{dataTransfer:transfer});
    trigger(view,"drop","[data-date]",{date:target},{dataTransfer:transfer});
    assert.equal(editor.open,true);
    assert.ok(fields.innerHTML.includes('value="'+target+'"'));
    submit({date:target});
    assert.equal(editor.open,false);
    assert.equal(state().reviewMoves[0].date,target);
    assert.equal(state().topics[0].due,source);
    assert.match(view.innerHTML,/Session rescheduled/);

    trigger(view,"click","[data-limit]",{limit:target});
    assert.match(fields.innerHTML,/Maximum study blocks/);
    assert.match(fields.innerHTML,/Set a daily time budget/);
    assert.match(fields.innerHTML,/calendar-minute-field" class="field" hidden/);
    form.listeners.change({target:{id:"calendar-time-budget",checked:true}});
    assert.equal(nodes.get("calendar-minute-field").hidden,false);
    assert.equal(nodes.get("calendar-minutes").disabled,false);
    submit({blocks:"3",minutes:"120",timeBudget:"yes"});
    assert.equal(state().dayLimits[0].blocks,3);
    assert.equal(state().dayLimits[0].minutes,120);
    assert.match(view.innerHTML,/120 min/);
    trigger(view,"click","[data-limit]",{limit:target});
    trigger(form,"click","[data-editor]",{editor:"reset-limit"});
    assert.equal(state().dayLimits.length,0);
    trigger(view,"click","[data-nav]",{nav:"defaults"});
    assert.match(fields.innerHTML,/Time budget/);
    submit({blocks:"2",minutes:"100",timeBudget:"yes"});
    assert.deepEqual(state().studyLimits,{blocks:2,minutes:100});
    assert.match(view.innerHTML,/100 min/);
    trigger(view,"click","[data-nav]",{nav:"defaults"});
    form.listeners.change({target:{id:"calendar-time-budget",checked:false}});
    assert.equal(nodes.get("calendar-minute-field").hidden,true);
    assert.equal(nodes.get("calendar-minutes").disabled,true);
    submit({blocks:"2"});
    assert.deepEqual(state().studyLimits,{blocks:2,minutes:null});
    assert.match(view.innerHTML,/min planned/);
    assert.doesNotMatch(view.innerHTML,/\/null min/);
    trigger(view,"click","[data-nav]",{nav:"add"});
    assert.match(fields.innerHTML,/Duration \(minutes\)/);
    submit({title:"Extra practice",course:"A",date:today,minutes:"35"});
    assert.equal(state().extraSessions[0].date,today);
    assert.equal(state().extraSessions[0].minutes,35);
    trigger(view,"click","button[data-event]",{event:cardId("Extra practice")});
    trigger(form,"click","[data-editor]",{editor:"complete-extra"});
    assert.equal(state().extraSessions[0].completed,true);
    assert.equal(state().history.length,0);

    view.listeners.change({target:{id:"calendar-jump",value:target}});
    trigger(view,"click","button[data-event]",{event:cardId("Test topic")});
    submit({date:today});
    trigger(view,"click","button[data-event]",{event:cardId("Test topic")});
    trigger(form,"click","[data-editor]",{editor:"rate"});
    assert.match(fields.innerHTML,/How did the review go/);
    submit({rating:"good"});
    assert.equal(state().history.length,1);
    assert.equal(state().history[0].minutes,25);
    assert.equal(state().topics[0].due,addDays(today,8));
    assert.equal(state().reviewMoves.length,0);
    const beforeExam=state();
    beforeExam.topics.push({
        id:"b",course:"A",title:"New exam topic",learned:null,due:null,
        lastReview:null,reviews:0,interval:1,mastery:0
    });
    beforeExam.assessments.push({id:"mid",course:"A",name:"Midterm scope",
        kind:"midterm",date:addDays(today,14),topicIds:["b"]});
    beforeExam.studyLimits={blocks:3,minutes:null};
    beforeExam.dayLimits=[];
    raw=JSON.stringify(beforeExam);
    renderCalendar();
    const prepId=cardId("Midterm scope");
    assert.match(view.innerHTML,/New exam topic/);
    trigger(view,"click","button[data-event]",{event:prepId});
    assert.match(fields.innerHTML,/New exam topic/);
    trigger(form,"click","[data-editor]",{editor:"complete-prep"});
    assert.equal(state().prepHistory.at(-1).stage,"distributed");
    assert.equal(state().topics.find(t=>t.id==="b").learned,today);
    assert.equal(state().history.length,1);

});
