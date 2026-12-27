import test from "node:test";
import assert from "node:assert/strict";
import { addDays, dateKey } from "../public/js/scheduler.js";
import { examPreparationSchedule } from "../public/js/assessment-planner.js";

test("assessment form exposes major-exam settings and renders scope progress and capacity warnings", async () => {
    const today=dateKey(), examDate=addDays(today,14);
    let raw=JSON.stringify({
        courses:[{id:"A",code:"A",name:"Math",colorKey:"green",strategy:"exam-focused"}],
        topics:["a","b","c","d","e","f"].map(id=>({id,course:"A",title:id+" topic",learned:null,due:null,minutes:25})),
        assessments:[],history:[],prepHistory:[],studyLimits:{blocks:1,minutes:null}
    });
    const stub=()=>({
        listeners:{},innerHTML:"",textContent:"",open:false,hidden:false,disabled:false,
        addEventListener(name,fn){this.listeners[name]=fn;},
        querySelector(){return {focus(){}};},
        querySelectorAll(){return [];},
        showModal(){this.open=true;},
        close(){this.open=false;this.listeners.close?.();}
    });
    const ids=["assessment-view","assessment-editor","assessment-editor-form",
        "assessment-fields","assessment-error","assessment-editor-title","assessment-scope",
        "major-exam-preferences","prep-days","prep-topics","cancel-assessment"];
    const nodes=new Map(ids.map(id=>[id,stub()]));
    const view=nodes.get("assessment-view"), form=nodes.get("assessment-editor-form");
    form.elements={kind:{value:"quiz"},course:{value:"A"}};
    let formValues={topicIds:[]};
    for(const [name,value] of Object.entries({
        document:{getElementById:id=>nodes.get(id)},
        localStorage:{getItem:()=>raw,setItem:(_key,value)=>{raw=value;}},
        FormData:class{get(name){return formValues[name]??null;}getAll(name){return formValues[name]??[];}},
        confirm:()=>true,alert:message=>{throw new Error(message);}
    })) Object.defineProperty(globalThis,name,{value,configurable:true});
    const {renderAssessments}=await import("../public/js/assessments.js");
    const click=(action,extra={})=>view.listeners.click({target:{closest:()=>({dataset:{action,...extra}})}});
    const submit=values=>{formValues=values;form.listeners.submit({preventDefault(){}});};
    renderAssessments();
    click("add");
    const fields=nodes.get("assessment-fields");
    assert.match(fields.innerHTML,/id="major-exam-preferences" hidden/);
    assert.match(fields.innerHTML,/name="prepDays"[^>]*value="14" required disabled/);
    form.elements.kind.value="midterm";
    form.listeners.change({target:{name:"kind"}});
    assert.equal(nodes.get("major-exam-preferences").hidden,false);
    assert.equal(nodes.get("prep-days").disabled,false);
    form.elements.kind.value="quiz";
    form.listeners.change({target:{name:"kind"}});
    assert.equal(nodes.get("major-exam-preferences").hidden,true);
    assert.equal(nodes.get("prep-days").disabled,true);
    form.elements.kind.value="midterm";
    form.listeners.change({target:{name:"kind"}});
    const topicIds=["a","b","c","d","e","f"];
    submit({course:"A",name:"UTS",kind:"midterm",date:examDate,topicIds,prepDays:"14",prepTopicsPerBlock:"2"});
    assert.match(view.innerHTML,/Plan fits/);
    assert.match(view.innerHTML,/0\/6 topics covered/);
    assert.match(view.innerHTML,/3 of 3 remaining topic-preparation sessions scheduled/);
    const first=examPreparationSchedule(JSON.parse(raw),today).byDate.get(today)[0];
    click("complete-distributed",{key:first.key});
    assert.match(view.innerHTML,/2\/6 topics covered/);
    assert.match(view.innerHTML,/2 of 2 remaining topic-preparation sessions scheduled/);
    const assessment=JSON.parse(raw).assessments[0];
    click("edit",{id:assessment.id});
    assert.match(fields.innerHTML,/name="prepDays"[^>]*value="14"/);
    submit({course:"A",name:"UTS",kind:"midterm",date:addDays(today,3),topicIds,prepDays:"3",prepTopicsPerBlock:"1"});
    assert.match(view.innerHTML,/Needs attention/);
    assert.match(view.innerHTML,/topic-preparation session\(s\) still need a slot/);
    assert.equal(JSON.parse(raw).prepHistory.length,1);
});
