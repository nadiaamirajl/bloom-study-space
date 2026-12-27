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
        "calendar-error","calendar-editor-title","calendar-submit","cancel-calendar"];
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
    submit({limit:"3"});
    assert.equal(state().dayLimits[0].limit,3);
    trigger(view,"click","[data-nav]",{nav:"add"});
    submit({title:"Extra practice",course:"A",date:today});
    assert.equal(state().extraSessions[0].date,today);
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
    assert.equal(state().topics[0].due,addDays(today,8));
    assert.equal(state().reviewMoves.length,0);
});
