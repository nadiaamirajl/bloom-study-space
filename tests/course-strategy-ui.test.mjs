import test from "node:test";
import assert from "node:assert/strict";
import { addDays, dateKey } from "../public/js/scheduler.js";

test("course dialog explains all strategies, defaults to Spaced repetition, and preserves the saved choice and history", async () => {
    let raw=JSON.stringify({courses:[],topics:[],history:[],assessments:[],prepHistory:[]});
    const stub=()=>({
        listeners:{},innerHTML:"",textContent:"",open:false,
        addEventListener(name,fn){this.listeners[name]=fn;},
        querySelector(){return {focus(){},textContent:""};},
        showModal(){this.open=true;},
        close(){this.open=false;this.listeners.close?.();}
    });
    const nodes=new Map(["course-view","sidebar-courses","course-editor","course-editor-form",
        "editor-fields","editor-error","editor-title","cancel-editor"].map(id=>[id,stub()]));
    let formValues={};
    for(const [name,value] of Object.entries({
        document:{getElementById:id=>nodes.get(id)},
        localStorage:{getItem:()=>raw,setItem:(_key,value)=>{raw=value;}},
        FormData:class {get(name){return formValues[name]??null;}},
        alert:message=>{throw new Error(message);}
    })) Object.defineProperty(globalThis,name,{value,configurable:true});
    const {renderCourses}=await import("../public/js/courses.js");
    const view=nodes.get("course-view"), form=nodes.get("course-editor-form"), fields=nodes.get("editor-fields");
    const click=(action,id)=>view.listeners.click({target:{closest:()=>({dataset:{action,id}})}});
    const submit=values=>{formValues=values;form.listeners.submit({preventDefault(){}});};
    const checked=key=>new RegExp('name="strategy" value="'+key+'"[^>]*checked');
    renderCourses();
    click("add-course");
    assert.match(fields.innerHTML,/Exam preparation is included in every strategy/);
    assert.match(fields.innerHTML,/Pause topics after a midterm or final/);
    assert.match(fields.innerHTML,/Review regularly, even after exams/);
    assert.match(fields.innerHTML,/Skip regular reviews/);
    assert.equal([...fields.innerHTML.matchAll(/name="strategy"/g)].length,3);
    assert.match(fields.innerHTML,checked("spaced"));
    assert.doesNotMatch(fields.innerHTML,checked("longterm"));
    assert.doesNotMatch(fields.innerHTML,checked("exam-focused"));
    const values={name:"Discrete Math",code:"MD2",colorKey:"green"};
    submit({...values,strategy:"spaced"});
    const initial=JSON.parse(raw);
    const id=initial.courses[0].id;
    assert.equal(initial.courses[0].strategy,"spaced");
    const yesterday=addDays(dateKey(),-1);
    initial.topics.push({id:"a",course:id,title:"Topic A",learned:yesterday,due:dateKey(),
        interval:1,mastery:0,reviews:1,lastReview:yesterday,lastRating:"hard",minutes:25});
    initial.history.push({topic:"a",course:id,date:yesterday,rating:"hard",minutes:25});
    raw=JSON.stringify(initial);
    for (const [strategy,label] of [["longterm","Long-term learning"],["exam-focused","Exam-focused"],["spaced","Spaced repetition"]]) {
        click("edit-course",id);
        submit({...values,strategy});
        const saved=JSON.parse(raw);
        assert.equal(saved.courses[0].strategy,strategy);
        assert.equal(saved.topics[0].due,initial.topics[0].due);
        assert.equal(saved.history.length,1);
        assert.match(view.innerHTML,new RegExp(label));
        click("edit-course",id);
        assert.match(fields.innerHTML,checked(strategy));
    }
});
